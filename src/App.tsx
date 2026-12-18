import { useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { Header } from './components/Header';
import { ClassUploadPanel } from './components/ClassUploadPanel';
import { AudioStudioPanel } from './components/AudioStudioPanel';
import { VerticalStagePreview } from './components/VerticalStagePreview';
import { ShortSegmentCard } from './components/ShortSegmentCard';
import { BrandSettingsModal } from './components/BrandSettingsModal';
import {
  STELLAR_ASSETS,
  STELLAR_BRAND_NAME,
  STELLAR_BRAND_TAGLINE,
} from './constants/brandAssets';
import {
  REEL_DESIGNS,
  type BrandSettings,
  type ExamCategory,
  type ReelDesignId,
  type RenderJobState,
  type ThemeMode,
  type VideoMetadata,
  type ViralShortSegment,
} from './types/studio';
import {
  clearBgMusicFile,
  clearLogoImageFile,
  clearOutroVideoFile,
  loadBgMusicBlob,
  loadBrandSettings,
  loadLogoImageBlob,
  loadOutroVideoBlob,
  loadThemeMode,
  saveBgMusicFile,
  saveBrandSettings,
  saveLogoImageFile,
  saveOutroVideoFile,
  saveThemeMode,
} from './utils/brandStorage';
import {
  extractClipAudioForCaptions,
  extractCompactAudioForAI,
  renderProShort,
} from './utils/ffmpegEngine';
import {
  generateSampleClassVideo,
  SAMPLE_SSC_TRANSCRIPT,
} from './utils/sampleLectureGenerator';
import {
  importVideoFromDrive,
  type DriveImportProgress,
} from './utils/driveImport';
import {
  parseTimecodeToSeconds,
  formatSecondsToMMSS,
  getClipDurationSeconds,
} from './utils/timecode';

const WORKSPACE_STORAGE_KEY = 'class2shorts_workspace_v1';

interface SavedWorkspaceState {
  segments: ViralShortSegment[];
  lectureSummary: string | null;
  examCategory: ExamCategory;
  selectedSegmentId: string | null;
}

function loadSavedWorkspace(): SavedWorkspaceState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedWorkspaceState>;
    if (!parsed || !Array.isArray(parsed.segments)) return null;
    return {
      segments: parsed.segments,
      lectureSummary:
        typeof parsed.lectureSummary === 'string' ? parsed.lectureSummary : null,
      examCategory: parsed.examCategory || 'SSC',
      selectedSegmentId:
        typeof parsed.selectedSegmentId === 'string'
          ? parsed.selectedSegmentId
          : parsed.segments[0]?.id || null,
    };
  } catch {
    return null;
  }
}

async function fileToBase64(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

async function readJsonResponse<T>(res: Response, fallbackMsg: string): Promise<T> {
  const raw = await res.text();
  let parsed: (T & { error?: string }) | null = null;
  if (raw) {
    try {
      parsed = JSON.parse(raw) as T & { error?: string };
    } catch {
      if (!res.ok) {
        if (res.status === 413) {
          throw new Error(
            'Uploaded clip was too large for the serverless limit. Retrying with compressed audio is recommended.'
          );
        }
        if (res.status === 504) {
          throw new Error(
            'Request timed out on the server. Please try a shorter clip or paste a lecture transcript.'
          );
        }
        throw new Error(`${fallbackMsg} (HTTP ${res.status})`);
      }
      throw new Error('Server returned an unexpected non-JSON response.');
    }
  }
  if (!res.ok) {
    throw new Error(parsed?.error || `${fallbackMsg} (HTTP ${res.status})`);
  }
  return (parsed || {}) as T;
}

async function uploadMediaViaGeminiResumable(
  file: File,
  onStatus: (msg: string) => void
): Promise<{ fileUri: string; mimeType: string; name?: string }> {
  onStatus('Starting secure Gemini media upload...');
  const startRes = await fetch('/api/gemini-upload/start', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mimeType: file.type || 'audio/mp3',
      sizeBytes: file.size,
      displayName: file.name,
    }),
  });
  const startData = await readJsonResponse<{ uploadToken?: string; mimeType?: string }>(
    startRes,
    'Could not initialize Gemini upload'
  );
  if (!startData.uploadToken) {
    throw new Error('Server did not provide a Gemini upload session.');
  }

  // Exact 3.0 MiB (multiple of 256 KB required by Google UploadServer, safely under Vercel's 4.5MB body cap)
  const CHUNK_BYTES = 12 * 256 * 1024;
  let offset = 0;
  let uploadedFile: { uri?: string; mimeType?: string; name?: string } | null = null;

  while (offset < file.size) {
    const end = Math.min(file.size, offset + CHUNK_BYTES);
    const isFinal = end >= file.size;
    const pct = Math.min(99, Math.round((end / file.size) * 100));
    onStatus(`Uploading audio to Gemini (${pct}%)...`);

    const chunkForm = new FormData();
    chunkForm.append('uploadToken', startData.uploadToken);
    chunkForm.append('offset', String(offset));
    chunkForm.append('isFinal', String(isFinal));
    chunkForm.append('mimeType', startData.mimeType || file.type || 'audio/mp3');
    chunkForm.append('chunk', file.slice(offset, end), 'chunk.bin');

    const chunkRes = await fetch('/api/gemini-upload/chunk', {
      method: 'POST',
      body: chunkForm,
    });
    const chunkJson = await readJsonResponse<{
      done?: boolean;
      file?: { uri?: string; mimeType?: string; name?: string } | null;
    }>(chunkRes, 'Gemini media chunk upload failed');

    if (isFinal) {
      uploadedFile = chunkJson.file || null;
    }
    offset = end;
  }

  if (!uploadedFile?.uri) {
    throw new Error('Gemini upload completed without returning a file URI.');
  }
  return {
    fileUri: uploadedFile.uri,
    mimeType: uploadedFile.mimeType || startData.mimeType || file.type || 'audio/mp3',
    name: uploadedFile.name,
  };
}

function readVideoMetadata(file: File): Promise<VideoMetadata> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const probe = document.createElement('video');
    probe.preload = 'metadata';
    probe.src = url;

    let settled = false;
    const finalize = () => {
      if (settled) return;
      settled = true;
      resolve({
        name: file.name,
        sizeBytes: file.size,
        durationSec: Number.isFinite(probe.duration) ? probe.duration : 0,
        width: probe.videoWidth || 0,
        height: probe.videoHeight || 0,
        url,
      });
    };

    probe.onloadedmetadata = () => {
      // Chrome MediaRecorder WebM files report duration = Infinity until seeked once
      if (probe.duration === Infinity || Number.isNaN(probe.duration) || probe.duration <= 0) {
        const timeoutId = setTimeout(finalize, 1200);
        const onDurationResolved = () => {
          if (Number.isFinite(probe.duration) && probe.duration > 0) {
            clearTimeout(timeoutId);
            probe.removeEventListener('durationchange', onDurationResolved);
            probe.removeEventListener('seeked', onDurationResolved);
            probe.currentTime = 0;
            finalize();
          }
        };
        probe.addEventListener('durationchange', onDurationResolved);
        probe.addEventListener('seeked', onDurationResolved);
        try {
          probe.currentTime = 1e9;
        } catch {
          clearTimeout(timeoutId);
          finalize();
        }
      } else {
        finalize();
      }
    };

    probe.onerror = () => {
      if (settled) return;
      settled = true;
      resolve({
        name: file.name,
        sizeBytes: file.size,
        durationSec: 0,
        width: 0,
        height: 0,
        url,
      });
    };
  });
}

export default function App() {
  const sourceVideoRef = useRef<HTMLVideoElement | null>(null);
  const initialWorkspaceRef = useRef<SavedWorkspaceState | null | undefined>(
    undefined
  );
  if (initialWorkspaceRef.current === undefined) {
    initialWorkspaceRef.current = loadSavedWorkspace();
  }
  const initialWorkspace = initialWorkspaceRef.current;

  // Source Lecture State
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoMeta, setVideoMeta] = useState<VideoMetadata | null>(null);
  const [examCategory, setExamCategory] = useState<ExamCategory>(
    () => initialWorkspace?.examCategory || 'SSC'
  );
  const [transcript, setTranscript] = useState('');
  const [driveUrl, setDriveUrl] = useState('');
  const [driveSessionId, setDriveSessionId] = useState<string | null>(null);
  const [isImportingDrive, setIsImportingDrive] = useState(false);
  const [driveProgress, setDriveProgress] = useState<DriveImportProgress | null>(null);
  const [driveError, setDriveError] = useState<string | null>(null);

  // Gemini AI Analysis State
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisStatus, setAnalysisStatus] = useState('');
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [lectureSummary, setLectureSummary] = useState<string | null>(
    () => initialWorkspace?.lectureSummary || null
  );
  const [isGeneratingSample, setIsGeneratingSample] = useState(false);

  // Generated Viral Shorts & Multi-Design Render Variants
  const [segments, setSegments] = useState<ViralShortSegment[]>(
    () => initialWorkspace?.segments || []
  );
  const [selectedSegmentId, setSelectedSegmentId] = useState<string | null>(
    () => initialWorkspace?.selectedSegmentId || null
  );
  const [renderVariants, setRenderVariants] = useState<
    Record<string, Partial<Record<ReelDesignId, RenderJobState>>>
  >({});
  const [batchStatusBySeg, setBatchStatusBySeg] = useState<Record<string, string | null>>({});
  const [captionSyncJobs, setCaptionSyncJobs] = useState<
    Record<string, { loading: boolean; status: string; error: string | null }>
  >({});
  const [hookJobs, setHookJobs] = useState<
    Record<string, { loading: boolean; hooks?: string[]; error?: string | null }>
  >({});

  // Theme (Day / Night) & Brand Settings
  const [theme, setTheme] = useState<ThemeMode>(() => loadThemeMode());
  const [brandSettings, setBrandSettings] = useState<BrandSettings>(() =>
    loadBrandSettings()
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [outroBlob, setOutroBlob] = useState<Blob | null>(null);
  const [outroPreviewUrl, setOutroPreviewUrl] = useState<string | null>(null);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | null>(null);
  const [bgMusicBlob, setBgMusicBlob] = useState<Blob | null>(null);
  const [bgMusicPreviewUrl, setBgMusicPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveThemeMode(theme);
  }, [theme]);

  // Persist edited Shorts & workspace metadata across reloads
  useEffect(() => {
    try {
      if (segments.length === 0 && !lectureSummary) {
        window.localStorage.removeItem(WORKSPACE_STORAGE_KEY);
        return;
      }
      const payload: SavedWorkspaceState = {
        segments,
        lectureSummary,
        examCategory,
        selectedSegmentId,
      };
      window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [segments, lectureSummary, examCategory, selectedSegmentId]);

  // Hydrate stored Brand Outro MP4, Logo, and Background Music from IndexedDB on load
  useEffect(() => {
    let active = true;
    let createdOutroUrl: string | null = null;
    let createdLogoUrl: string | null = null;
    let createdBgMusicUrl: string | null = null;

    (async () => {
      const [storedOutro, storedLogo, storedBgMusic] = await Promise.all([
        loadOutroVideoBlob(),
        loadLogoImageBlob(),
        loadBgMusicBlob(),
      ]);
      if (!active) return;

      if (storedOutro) {
        createdOutroUrl = URL.createObjectURL(storedOutro);
        setOutroBlob(storedOutro);
        setOutroPreviewUrl(createdOutroUrl);
      }
      if (storedLogo) {
        createdLogoUrl = URL.createObjectURL(storedLogo);
        setLogoPreviewUrl(createdLogoUrl);
      }
      if (storedBgMusic) {
        createdBgMusicUrl = URL.createObjectURL(storedBgMusic);
        setBgMusicBlob(storedBgMusic);
        setBgMusicPreviewUrl(createdBgMusicUrl);
      }
    })();

    return () => {
      active = false;
      if (createdOutroUrl) URL.revokeObjectURL(createdOutroUrl);
      if (createdLogoUrl) URL.revokeObjectURL(createdLogoUrl);
      if (createdBgMusicUrl) URL.revokeObjectURL(createdBgMusicUrl);
    };
  }, []);

  // Cleanup source video URL on unmount or replace
  useEffect(() => {
    return () => {
      if (videoMeta?.url) {
        URL.revokeObjectURL(videoMeta.url);
      }
    };
  }, [videoMeta?.url]);

  const selectedSegment =
    segments.find((s) => s.id === selectedSegmentId) || segments[0] || null;

  const isAnyRendering = segments.some((seg) => {
    const variantMap = renderVariants[seg.id];
    if (!variantMap) return false;
    return Object.values(variantMap).some(
      (job) =>
        job &&
        job.stage !== 'idle' &&
        job.stage !== 'completed' &&
        job.stage !== 'error'
    );
  });

  const resetAllRenderStates = () => {
    Object.values(renderVariants).forEach((variantMap) => {
      Object.values(variantMap).forEach((job) => {
        if (job?.outputUrl) {
          URL.revokeObjectURL(job.outputUrl);
        }
      });
    });
    setRenderVariants({});
    setBatchStatusBySeg({});
    setCaptionSyncJobs({});
  };

  const handleSelectVideoFile = async (file: File) => {
    setAnalysisError(null);
    setDriveError(null);
    setDriveSessionId(null);
    resetAllRenderStates();
    const meta = await readVideoMetadata(file);
    setVideoFile(file);
    setVideoMeta(meta);
  };

  const handleClearVideo = () => {
    resetAllRenderStates();
    setVideoFile(null);
    setVideoMeta(null);
    setDriveSessionId(null);
    setDriveProgress(null);
  };

  const handleImportFromDrive = async (): Promise<{
    file: File;
    meta: VideoMetadata;
    sessionId: string;
  } | null> => {
    if (!driveUrl.trim()) {
      setDriveError('Please paste a Google Drive video share link first.');
      return null;
    }

    setIsImportingDrive(true);
    setDriveError(null);
    setAnalysisError(null);
    setDriveProgress({
      loadedBytes: 0,
      totalBytes: null,
      percent: 4,
      message: 'Connecting to Google Drive...',
    });

    try {
      const { file: importedFile, sessionId } = await importVideoFromDrive(
        driveUrl,
        (prog) => {
          setDriveProgress(prog);
        }
      );
      const meta = await readVideoMetadata(importedFile);
      setVideoFile(importedFile);
      setVideoMeta(meta);
      setDriveSessionId(sessionId);
      return { file: importedFile, meta, sessionId };
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Could not download video from Google Drive.';
      setDriveError(message);
      return null;
    } finally {
      setIsImportingDrive(false);
    }
  };

  const handleGenerateSampleClass = async () => {
    setIsGeneratingSample(true);
    setAnalysisError(null);
    setDriveError(null);
    setDriveSessionId(null);
    try {
      const sampleFile = await generateSampleClassVideo();
      const meta = await readVideoMetadata(sampleFile);
      setVideoFile(sampleFile);
      setVideoMeta(meta);
      setExamCategory('SSC');
      setTranscript(SAMPLE_SSC_TRANSCRIPT);
    } catch (err) {
      setAnalysisError(
        err instanceof Error
          ? err.message
          : 'Could not generate sample class recording.'
      );
    } finally {
      setIsGeneratingSample(false);
    }
  };

  const handleAnalyzeClass = async () => {
    let activeVideoFile = videoFile;
    let activeVideoMeta = videoMeta;
    let activeDriveSessionId = driveSessionId;

    // If user pasted a Google Drive link and hasn't imported it yet, fetch it first automatically
    if (!activeVideoFile && driveUrl.trim()) {
      const imported = await handleImportFromDrive();
      if (!imported) {
        return;
      }
      activeVideoFile = imported.file;
      activeVideoMeta = imported.meta;
      activeDriveSessionId = imported.sessionId;
    }

    if (!activeVideoFile && !transcript.trim()) {
      setAnalysisError(
        'Please upload a class video, paste a Google Drive link, or paste a lecture transcript first.'
      );
      return;
    }

    setIsAnalyzing(true);
    setAnalysisError(null);
    setAnalysisStatus('Preparing lecture for Gemini 2.5 Flash...');

    try {
      const formData = new FormData();
      formData.append('examCategory', examCategory);
      if (transcript.trim()) {
        formData.append('transcript', transcript.trim());
      }
      if (activeVideoMeta?.durationSec && activeVideoMeta.durationSec > 0) {
        formData.append('videoDurationSec', String(activeVideoMeta.durationSec));
      }

      // If no transcript was pasted, send media within Vercel's 4.5MB limit (or via Gemini Resumable Upload)
      if (activeVideoFile && !transcript.trim()) {
        const isStatefulServerDrive =
          Boolean(activeDriveSessionId) && !activeDriveSessionId!.startsWith('sl.');

        if (isStatefulServerDrive) {
          setAnalysisStatus('Analyzing Google Drive class directly with Gemini 2.5 Flash...');
          formData.append('driveSessionId', activeDriveSessionId!);
        } else {
          // Stay safely below Vercel's 4.5MB Serverless Function request limit
          const VERCEL_SAFE_DIRECT_BYTES = 3.2 * 1024 * 1024;
          let mediaToSend: File = activeVideoFile;

          if (mediaToSend.size > VERCEL_SAFE_DIRECT_BYTES) {
            setAnalysisStatus('Extracting compact lecture audio track in browser...');
            mediaToSend = await extractCompactAudioForAI(activeVideoFile, (msg) =>
              setAnalysisStatus(msg)
            );
          }

          if (mediaToSend.size <= VERCEL_SAFE_DIRECT_BYTES) {
            setAnalysisStatus('Uploading class lecture to Gemini 2.5 Flash...');
            formData.append('media', mediaToSend);
          } else {
            // Long class audio (>3.2MB) uploads straight to Gemini Files API so Vercel limit is never hit
            const uploadedRef = await uploadMediaViaGeminiResumable(
              mediaToSend,
              setAnalysisStatus
            );
            setAnalysisStatus('Analyzing class audio with Gemini 2.5 Flash...');
            formData.append('geminiFileUri', uploadedRef.fileUri);
            formData.append('geminiFileMimeType', uploadedRef.mimeType);
            if (uploadedRef.name) {
              formData.append('geminiFileName', uploadedRef.name);
            }
          }
        }
      } else {
        setAnalysisStatus(`Finding viral ${examCategory} Shorts moments with Gemini 2.5 Flash...`);
      }

      const response = await fetch('/api/analyze-class', {
        method: 'POST',
        body: formData,
      });

      const data = await readJsonResponse<{
        lectureSummary?: string;
        segments?: ViralShortSegment[];
      }>(response, 'Failed to analyze class lecture');

      const foundSegments = data.segments || [];
      if (foundSegments.length === 0) {
        throw new Error('Gemini did not return any Shorts moments. Try adding more lecture content.');
      }

      setLectureSummary(data.lectureSummary || null);
      setSegments(foundSegments);
      setSelectedSegmentId(foundSegments[0].id);
      setRenderVariants({});
      setBatchStatusBySeg({});
    } catch (err) {
      setAnalysisError(
        err instanceof Error
          ? err.message
          : 'An error occurred while analyzing the lecture.'
      );
    } finally {
      setIsAnalyzing(false);
      setAnalysisStatus('');
    }
  };

  const handleSeekSourceVideo = (seconds: number, playbackSpeed = 1) => {
    const el = sourceVideoRef.current;
    if (!el) return;
    el.currentTime = Math.max(0, seconds);
    el.playbackRate = playbackSpeed > 0 ? playbackSpeed : 1;
    el.play().catch(() => {
      // autoplay may be blocked until interaction; seeking still works
    });
  };

  const handleRestructureCaptions = async (segment: ViralShortSegment) => {
    const { startSec, durationSec } = getClipDurationSeconds(
      segment.startTime,
      segment.endTime,
      videoMeta?.durationSec
    );

    const existingCaptionsText =
      segment.captions.length > 0
        ? segment.captions
            .map((c) => `[${c.startOffsetSec}s-${c.endOffsetSec}s] ${c.text}`)
            .join('\n')
        : '';

    const useStatefulServerDrive =
      Boolean(driveSessionId) && !driveSessionId!.startsWith('sl.');

    setCaptionSyncJobs((prev) => ({
      ...prev,
      [segment.id]: {
        loading: true,
        status: useStatefulServerDrive
          ? 'Slicing Drive audio on server...'
          : videoFile
          ? 'Preparing clip audio...'
          : 'Syncing captions...',
        error: null,
      },
    }));

    try {
      let base64Audio: string | undefined;
      let audioMimeType: string | undefined;

      // Slice clip audio in browser for local files & Vercel stateless Drive files
      if (videoFile && !useStatefulServerDrive) {
        if (isAnyRendering) {
          if (!transcript.trim() && !existingCaptionsText) {
            throw new Error(
              'A Short is currently rendering in FFmpeg. Wait a moment for it to finish, then click Re-Sync New Range.'
            );
          }
        } else {
          try {
            const clipAudio = await extractClipAudioForCaptions(
              videoFile,
              startSec,
              durationSec,
              (msg) =>
                setCaptionSyncJobs((prev) => ({
                  ...prev,
                  [segment.id]: { loading: true, status: msg, error: null },
                }))
            );
            if (clipAudio.size >= 128 && clipAudio.size <= 2.5 * 1024 * 1024) {
              base64Audio = await fileToBase64(clipAudio);
              audioMimeType = clipAudio.type || 'audio/mp3';
            }
          } catch (audioErr) {
            // Non-fatal fallback if we still have transcript or draft captions
            if (!transcript.trim() && !existingCaptionsText) {
              throw audioErr;
            }
          }
        }
      }

      setCaptionSyncJobs((prev) => ({
        ...prev,
        [segment.id]: {
          loading: true,
          status: 'Re-timing captions with Gemini 2.5 Flash...',
          error: null,
        },
      }));

      const buildPayload = (includeAudio: boolean) => ({
        examCategory,
        startTime: segment.startTime,
        endTime: segment.endTime,
        startSec,
        durationSec,
        title: segment.title,
        transcript: transcript.trim() || undefined,
        existingCaptions: existingCaptionsText || undefined,
        driveSessionId: includeAudio ? driveSessionId || undefined : undefined,
        base64Audio: includeAudio ? base64Audio : undefined,
        audioMimeType: includeAudio ? audioMimeType : undefined,
      });

      const postSyncRequest = async (payload: Record<string, unknown>) => {
        const res = await fetch('/api/restructure-captions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const rawText = await res.text();
        let data: { captions?: ViralShortSegment['captions']; error?: string } = {};
        try {
          data = rawText ? JSON.parse(rawText) : {};
        } catch {
          throw new Error(
            res.ok
              ? 'Server returned an invalid caption response.'
              : `Server error (${res.status}). Please try syncing again.`
          );
        }
        if (!res.ok) {
          throw new Error(data.error || 'Could not restructure captions for this time range.');
        }
        return data;
      };

      let data: { captions?: ViralShortSegment['captions']; error?: string };
      try {
        data = await postSyncRequest(buildPayload(true));
      } catch (firstErr) {
        const isNetworkError =
          firstErr instanceof TypeError ||
          (firstErr instanceof Error && /failed to fetch|network/i.test(firstErr.message));
        if (!isNetworkError) {
          throw firstErr;
        }
        // Retry once after short delay; fall back to metadata-only if audio payload triggered proxy timeout
        await new Promise((r) => setTimeout(r, 700));
        try {
          data = await postSyncRequest(buildPayload(true));
        } catch {
          if (!transcript.trim() && !existingCaptionsText) {
            throw new Error(
              'Network request to caption sync server failed. Please verify the app server is running and try again.'
            );
          }
          data = await postSyncRequest(buildPayload(false));
        }
      }

      if (!data.captions || data.captions.length === 0) {
        throw new Error('No spoken captions detected in this time range.');
      }

      setSegments((prev) =>
        prev.map((seg) =>
          seg.id === segment.id
            ? { ...seg, captions: data.captions!, captionOffsetSec: 0 }
            : seg
        )
      );

      setCaptionSyncJobs((prev) => ({
        ...prev,
        [segment.id]: { loading: false, status: '', error: null },
      }));
    } catch (err) {
      setCaptionSyncJobs((prev) => ({
        ...prev,
        [segment.id]: {
          loading: false,
          status: '',
          error:
            err instanceof Error
              ? err.message
              : 'Failed to restructure captions.',
        },
      }));
    }
  };

  const handleUpdateSegment = (updated: ViralShortSegment) => {
    setSegments((prev) =>
      prev.map((seg) => (seg.id === updated.id ? updated : seg))
    );
  };

  const handleDeleteSegment = (id: string) => {
    setSegments((prev) => {
      const next = prev.filter((s) => s.id !== id);
      if (selectedSegmentId === id) {
        setSelectedSegmentId(next[0]?.id || null);
      }
      return next;
    });
    setRenderVariants((prev) => {
      const removed = prev[id];
      if (removed) {
        Object.values(removed).forEach((job) => {
          if (job?.outputUrl) URL.revokeObjectURL(job.outputUrl);
        });
      }
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setBatchStatusBySeg((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setCaptionSyncJobs((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setHookJobs((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const handleAddManualSegment = (atPlayheadSec?: number) => {
    const maxDur = videoMeta?.durationSec || 60;
    const rawStart =
      typeof atPlayheadSec === 'number' && Number.isFinite(atPlayheadSec)
        ? Math.max(0, Math.floor(atPlayheadSec))
        : 0;
    const startSec = Math.min(rawStart, Math.max(0, maxDur - 5));
    const endSec = Math.min(maxDur, startSec + 30);
    const manualSeg: ViralShortSegment = {
      id: `short-manual-${Date.now()}`,
      title: `${examCategory} High-Yield Short Trick (Must Watch)`,
      categoryTag: 'Custom Clip',
      startTime: formatSecondsToMMSS(startSec),
      endTime: formatSecondsToMMSS(Math.max(startSec + 5, endSec)),
      hookRationale: 'Custom editor-selected highlight clip from this lecture.',
      playbackSpeed: 1,
      frameMode: 'fit-16-9',
      designId: selectedSegment?.designId || 'stellar-classic',
      captions: [
        {
          id: `cap-m-1-${Date.now()}`,
          startOffsetSec: 0,
          endOffsetSec: 3.5,
          text: `${examCategory} aspirants, ye trick save kar lo!`,
        },
        {
          id: `cap-m-2-${Date.now()}`,
          startOffsetSec: 3.5,
          endOffsetSec: 7.5,
          text: 'Sirf 5 second mein accurate answer niklega.',
        },
      ],
      youtubeDescription: `Master this high-scoring ${examCategory} trick with ${STELLAR_BRAND_NAME}. Save this Short for quick revision before your exam!`,
      telegramPost: `🔥 ${examCategory} High-Yield Short Trick\n\nSirf 5 second mein accurate answer nikalne ka smart method is clip mein samjha hai.\n\n📺 Full class link below 👇`,
      hashtags: [
        `#${examCategory.replace(/[^A-Za-z0-9]/g, '')}`,
        '#StellarExamPrep',
        '#Class2Shorts',
        '#Shorts',
      ],
    };
    setSegments((prev) => [...prev, manualSeg]);
    setSelectedSegmentId(manualSeg.id);
  };

  const handleCreateClipAtPlayhead = () => {
    const playhead = sourceVideoRef.current?.currentTime || 0;
    handleAddManualSegment(playhead);
  };

  const handleMarkFromVideo = (
    segment: ViralShortSegment,
    field: 'startTime' | 'endTime'
  ) => {
    const el = sourceVideoRef.current;
    if (!el) return;
    const playhead = Math.max(0, Math.round(el.currentTime || 0));
    const maxDur =
      videoMeta?.durationSec && videoMeta.durationSec > 1
        ? videoMeta.durationSec
        : playhead + 60;
    const currentStart = parseTimecodeToSeconds(segment.startTime);
    const currentEnd = parseTimecodeToSeconds(segment.endTime);

    if (field === 'startTime') {
      const nextStart = Math.min(playhead, Math.max(0, maxDur - 2));
      const nextEnd =
        currentEnd <= nextStart + 1
          ? Math.min(maxDur, nextStart + 30)
          : currentEnd;
      handleUpdateSegment({
        ...segment,
        startTime: formatSecondsToMMSS(nextStart),
        endTime: formatSecondsToMMSS(nextEnd),
      });
    } else {
      const nextEnd = Math.max(currentStart + 2, Math.min(maxDur, playhead));
      handleUpdateSegment({
        ...segment,
        endTime: formatSecondsToMMSS(nextEnd),
      });
    }
  };

  const handlePolishHook = async (segment: ViralShortSegment) => {
    setHookJobs((prev) => ({
      ...prev,
      [segment.id]: {
        loading: true,
        hooks: prev[segment.id]?.hooks,
        error: null,
      },
    }));

    try {
      const captionSnippet = segment.captions
        .map((c) => c.text)
        .join(' ')
        .slice(0, 500);

      const res = await fetch('/api/polish-hook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          examCategory,
          title: segment.title,
          categoryTag: segment.categoryTag,
          captionSnippet,
        }),
      });

      const data = await readJsonResponse<{
        hooks?: string[];
        youtubeDescription?: string;
        telegramPost?: string;
        hashtags?: string[];
      }>(res, 'Could not generate AI hook alternatives');

      const hooks = Array.isArray(data.hooks) ? data.hooks.filter(Boolean) : [];
      if (hooks.length === 0) {
        throw new Error('No hook suggestions returned. Try again.');
      }

      setHookJobs((prev) => ({
        ...prev,
        [segment.id]: {
          loading: false,
          hooks,
          error: null,
        },
      }));

      if (
        data.youtubeDescription ||
        data.telegramPost ||
        (data.hashtags && data.hashtags.length > 0)
      ) {
        setSegments((prev) =>
          prev.map((s) =>
            s.id === segment.id
              ? {
                  ...s,
                  youtubeDescription:
                    data.youtubeDescription || s.youtubeDescription,
                  telegramPost: data.telegramPost || s.telegramPost,
                  hashtags:
                    data.hashtags && data.hashtags.length > 0
                      ? data.hashtags
                      : s.hashtags,
                }
              : s
          )
        );
      }
    } catch (err) {
      setHookJobs((prev) => ({
        ...prev,
        [segment.id]: {
          loading: false,
          hooks: prev[segment.id]?.hooks,
          error:
            err instanceof Error
              ? err.message
              : 'Failed to polish hooks.',
        },
      }));
    }
  };

  const handleClearSession = () => {
    Object.values(renderVariants).forEach((variantMap) => {
      Object.values(variantMap).forEach((job) => {
        if (job?.outputUrl) {
          URL.revokeObjectURL(job.outputUrl);
        }
      });
    });
    setSegments([]);
    setLectureSummary(null);
    setSelectedSegmentId(null);
    setRenderVariants({});
    setBatchStatusBySeg({});
    setHookJobs({});
    setCaptionSyncJobs({});
    try {
      window.localStorage.removeItem(WORKSPACE_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const handleRenderShort = async (
    segment: ViralShortSegment,
    explicitDesignId?: ReelDesignId
  ) => {
    if (!videoFile || !videoMeta) return;

    const designId: ReelDesignId =
      explicitDesignId || segment.designId || 'stellar-classic';

    setSelectedSegmentId(segment.id);
    setSegments((prev) =>
      prev.map((s) => (s.id === segment.id ? { ...s, designId } : s))
    );

    const prevUrl = renderVariants[segment.id]?.[designId]?.outputUrl;
    if (prevUrl) {
      URL.revokeObjectURL(prevUrl);
    }

    setRenderVariants((prev) => ({
      ...prev,
      [segment.id]: {
        ...prev[segment.id],
        [designId]: {
          stage: 'loading-engine',
          progress: 4,
          designId,
          message: 'Starting 2-stage FFmpeg.wasm render pipeline...',
        },
      },
    }));

    try {
      const result = await renderProShort({
        sourceVideoFile: videoFile,
        videoDurationSec: videoMeta.durationSec,
        segment: { ...segment, designId },
        designId,
        examCategory,
        brandSettings,
        outroVideoBlob: outroBlob,
        bgMusicBlob,
        logoUrl: logoPreviewUrl,
        onProgress: (update) => {
          setRenderVariants((prev) => ({
            ...prev,
            [segment.id]: {
              ...prev[segment.id],
              [designId]: {
                ...prev[segment.id]?.[designId],
                designId,
                stage: update.stage,
                progress: update.progress,
                message: update.message,
              },
            },
          }));
        },
      });

      setRenderVariants((prev) => ({
        ...prev,
        [segment.id]: {
          ...prev[segment.id],
          [designId]: {
            stage: 'completed',
            progress: 100,
            designId,
            message: 'Final 9:16 Pro Short rendered and ready!',
            outputUrl: result.blobUrl,
            outputSizeBytes: result.sizeBytes,
            renderedAt: Date.now(),
          },
        },
      }));
    } catch (err) {
      setRenderVariants((prev) => ({
        ...prev,
        [segment.id]: {
          ...prev[segment.id],
          [designId]: {
            stage: 'error',
            progress: 0,
            designId,
            message: 'Render failed',
            error:
              err instanceof Error
                ? err.message
                : 'FFmpeg encountered an error rendering this clip.',
          },
        },
      }));
    }
  };

  const handleRenderAllDesigns = async (segment: ViralShortSegment) => {
    if (!videoFile || !videoMeta) return;
    setSelectedSegmentId(segment.id);

    for (let i = 0; i < REEL_DESIGNS.length; i++) {
      const preset = REEL_DESIGNS[i];
      setBatchStatusBySeg((prev) => ({
        ...prev,
        [segment.id]: `Style ${i + 1}/${REEL_DESIGNS.length}: ${preset.name}`,
      }));
      await handleRenderShort(segment, preset.id);
    }

    setBatchStatusBySeg((prev) => ({
      ...prev,
      [segment.id]: null,
    }));
  };

  const handleDownloadRendered = (
    segment: ViralShortSegment,
    outputUrl: string,
    designId: ReelDesignId = segment.designId || 'stellar-classic'
  ) => {
    const slug = segment.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 40);
    const a = document.createElement('a');
    a.href = outputUrl;
    a.download = `class2shorts_${slug || 'pro_short'}_${designId}_9x16.mp4`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // Brand Settings Handlers
  const handleUpdateBrandSettings = (patch: Partial<BrandSettings>) => {
    setBrandSettings((prev) => {
      const next = { ...prev, ...patch };
      saveBrandSettings(next);
      return next;
    });
  };

  const handleUploadOutroVideo = async (file: File) => {
    await saveOutroVideoFile(file);
    if (outroPreviewUrl) URL.revokeObjectURL(outroPreviewUrl);
    const url = URL.createObjectURL(file);
    setOutroBlob(file);
    setOutroPreviewUrl(url);
    handleUpdateBrandSettings({
      hasOutroVideo: true,
      outroVideoName: file.name,
    });
  };

  const handleClearOutroVideo = async () => {
    await clearOutroVideoFile();
    if (outroPreviewUrl) URL.revokeObjectURL(outroPreviewUrl);
    setOutroBlob(null);
    setOutroPreviewUrl(null);
    handleUpdateBrandSettings({
      hasOutroVideo: false,
      outroVideoName: null,
    });
  };

  const handleUploadLogoImage = async (file: File) => {
    await saveLogoImageFile(file);
    if (logoPreviewUrl) URL.revokeObjectURL(logoPreviewUrl);
    const url = URL.createObjectURL(file);
    setLogoPreviewUrl(url);
    handleUpdateBrandSettings({
      hasLogoImage: true,
      logoImageName: file.name,
    });
  };

  const handleClearLogoImage = async () => {
    await clearLogoImageFile();
    if (logoPreviewUrl) URL.revokeObjectURL(logoPreviewUrl);
    setLogoPreviewUrl(null);
    handleUpdateBrandSettings({
      hasLogoImage: false,
      logoImageName: null,
    });
  };

  const handleUploadBgMusic = async (file: File) => {
    await saveBgMusicFile(file);
    if (bgMusicPreviewUrl) URL.revokeObjectURL(bgMusicPreviewUrl);
    const url = URL.createObjectURL(file);
    setBgMusicBlob(file);
    setBgMusicPreviewUrl(url);
    handleUpdateBrandSettings({
      hasBgMusic: true,
      bgMusicName: file.name,
    });
  };

  const handleClearBgMusic = async () => {
    await clearBgMusicFile();
    if (bgMusicPreviewUrl) URL.revokeObjectURL(bgMusicPreviewUrl);
    setBgMusicBlob(null);
    setBgMusicPreviewUrl(null);
    handleUpdateBrandSettings({
      hasBgMusic: false,
      bgMusicName: null,
    });
  };

  const horizontalLogoSrc =
    theme === 'dark'
      ? STELLAR_ASSETS.horizontalDark
      : STELLAR_ASSETS.horizontalLight;
  const badgeLogoSrc =
    theme === 'dark' ? STELLAR_ASSETS.badgeDark : STELLAR_ASSETS.badgeLight;

  return (
    <div
      id="top"
      className="relative flex min-h-screen flex-col overflow-x-clip bg-[#E9EEF5] text-slate-900 dark:bg-[#090D16] dark:text-slate-100"
    >
      {/* Centered Background Brand Seal Watermark (clear in Day & Night modes) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 flex items-center justify-center overflow-hidden select-none"
      >
        <img
          src={badgeLogoSrc}
          alt=""
          className="h-[340px] w-[340px] sm:h-[480px] sm:w-[480px] md:h-[540px] md:w-[540px] object-contain opacity-[0.16] dark:opacity-[0.11]"
        />
      </div>

      <div className="relative z-10 flex flex-1 flex-col">
        <Header
          theme={theme}
          onChangeTheme={setTheme}
          onOpenSettings={() => setSettingsOpen(true)}
        />

        {/* Adaptive Studio Workbench: 1-col Mobile, 2-col Laptop, 3-col Fullscreen */}
        <main className="mx-auto w-full max-w-[1720px] flex-1 px-5 py-6 sm:px-6 xl:px-8">
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[390px_minmax(0,1fr)] xl:grid-cols-[360px_minmax(0,1fr)_344px] 2xl:grid-cols-[400px_minmax(0,1fr)_368px]">
            {/* Left Rail: Source Lecture + Audio & Pacing */}
            <div className="order-1 space-y-6 lg:order-none lg:col-start-1 lg:row-start-1">
              <ClassUploadPanel
                videoMeta={videoMeta}
                videoRef={sourceVideoRef}
                examCategory={examCategory}
                transcript={transcript}
                driveUrl={driveUrl}
                isImportingDrive={isImportingDrive}
                driveProgress={driveProgress}
                driveError={driveError}
                isAnalyzing={isAnalyzing}
                analysisStatus={analysisStatus}
                analysisError={analysisError}
                isGeneratingSample={isGeneratingSample}
                onSelectVideoFile={handleSelectVideoFile}
                onClearVideo={handleClearVideo}
                onChangeDriveUrl={(val) => {
                  setDriveUrl(val);
                  if (driveError) setDriveError(null);
                }}
                onImportFromDrive={handleImportFromDrive}
                onChangeExamCategory={setExamCategory}
                onChangeTranscript={setTranscript}
                onAnalyzeClass={handleAnalyzeClass}
                onGenerateSampleClass={handleGenerateSampleClass}
                onCreateClipAtPlayhead={
                  videoMeta ? handleCreateClipAtPlayhead : undefined
                }
              />

              <AudioStudioPanel
                settings={brandSettings}
                bgMusicPreviewUrl={bgMusicPreviewUrl}
                onUpdateSettings={handleUpdateBrandSettings}
                onUploadBgMusic={handleUploadBgMusic}
                onClearBgMusic={handleClearBgMusic}
              />
            </div>

            {/* Center Workspace: Generated Viral Shorts Editor */}
            <section
              id="viral-moments"
              className="order-2 min-w-0 lg:order-none lg:col-start-2 lg:row-span-2 lg:row-start-1 xl:col-start-2 xl:row-span-1 xl:row-start-1"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-baseline gap-2.5">
                  <h1 className="text-lg font-semibold text-slate-900 dark:text-white">
                    Shorts
                  </h1>
                  {segments.length > 0 && (
                    <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                      {segments.length}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {segments.length > 0 && (
                    <button
                      type="button"
                      onClick={handleClearSession}
                      disabled={isAnyRendering}
                      className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-rose-400 transition-colors cursor-pointer disabled:opacity-45"
                    >
                      Clear
                    </button>
                  )}

                  {videoMeta && (
                    <button
                      type="button"
                      onClick={() => handleAddManualSegment()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs hover:border-slate-400 hover:bg-slate-50 dark:border-slate-700 dark:bg-[#111827] dark:text-slate-200 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Custom Clip</span>
                    </button>
                  )}
                </div>
              </div>

              {lectureSummary && segments.length > 0 && (
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {lectureSummary}
                </p>
              )}

              {segments.length === 0 ? (
                <div className="mt-4 flex flex-col items-center justify-center rounded-xl border border-slate-300/95 bg-white/95 px-8 py-20 text-center shadow-[0_2px_10px_rgba(15,23,42,0.06)] backdrop-blur-[2px] dark:border-slate-800 dark:bg-[#111827]/88">
                  <div
                    className={`rounded-xl border px-5 py-3 ${
                      theme === 'dark'
                        ? 'border-slate-700/70 bg-[#0C1A33]'
                        : 'border-slate-200 bg-[#F4F7FB]'
                    }`}
                  >
                    <img
                      src={horizontalLogoSrc}
                      alt={`${STELLAR_BRAND_NAME} — ${STELLAR_BRAND_TAGLINE}`}
                      className="h-24 w-auto object-contain"
                    />
                  </div>
                  <p className="mt-6 max-w-sm text-sm text-slate-600 dark:text-slate-400">
                    Upload a lecture or paste a Google Drive link to automatically detect viral Shorts moments with synced captions.
                  </p>
                </div>
              ) : (
                <div className="mt-4 space-y-4">
                  {segments.map((seg, idx) => {
                    const syncJob = captionSyncJobs[seg.id];
                    const hookJob = hookJobs[seg.id];
                    return (
                      <ShortSegmentCard
                        key={seg.id}
                        index={idx}
                        segment={seg}
                        isSelected={selectedSegment?.id === seg.id}
                        hasVideo={Boolean(videoFile)}
                        videoDurationSec={videoMeta?.durationSec}
                        variantJobs={renderVariants[seg.id]}
                        batchStatus={batchStatusBySeg[seg.id]}
                        isAnyRendering={isAnyRendering}
                        isRestructuringCaptions={Boolean(syncJob?.loading)}
                        restructureStatus={syncJob?.status}
                        restructureError={syncJob?.error}
                        isPolishingHook={Boolean(hookJob?.loading)}
                        hookAlternatives={hookJob?.hooks}
                        hookError={hookJob?.error}
                        hasBgMusicUploaded={Boolean(bgMusicBlob)}
                        globalShowCaptions={brandSettings.showCaptions}
                        onOpenAudioSettings={() => setSettingsOpen(true)}
                        onSelect={() => setSelectedSegmentId(seg.id)}
                        onSeekVideo={handleSeekSourceVideo}
                        onMarkFromVideo={(field) => handleMarkFromVideo(seg, field)}
                        onUpdateSegment={handleUpdateSegment}
                        onDeleteSegment={() => handleDeleteSegment(seg.id)}
                        onRestructureCaptions={() => handleRestructureCaptions(seg)}
                        onPolishHook={() => handlePolishHook(seg)}
                        onRenderShort={(designId) => handleRenderShort(seg, designId)}
                        onRenderAllDesigns={() => handleRenderAllDesigns(seg)}
                        onDownloadRendered={(url, designId) =>
                          handleDownloadRendered(seg, url, designId)
                        }
                      />
                    );
                  })}
                </div>
              )}
            </section>

            {/* Right Sticky Stage (xl+) / Left Col Row 2 (lg): 9:16 Live Preview & Variant Deck */}
            <div className="order-3 lg:order-none lg:col-start-1 lg:row-start-2 xl:col-start-3 xl:row-start-1 xl:sticky xl:top-[84px]">
              <VerticalStagePreview
                videoMeta={videoMeta}
                selectedSegment={selectedSegment}
                examCategory={examCategory}
                brandSettings={brandSettings}
                variantJobs={
                  selectedSegment ? renderVariants[selectedSegment.id] : undefined
                }
                isAnyRendering={isAnyRendering}
                logoPreviewUrl={logoPreviewUrl}
                outroPreviewUrl={outroPreviewUrl}
                bgMusicPreviewUrl={bgMusicPreviewUrl}
                onSelectDesign={(seg, designId) =>
                  handleUpdateSegment({ ...seg, designId })
                }
                onRenderDesign={(seg, designId) => handleRenderShort(seg, designId)}
                onRenderAllDesigns={handleRenderAllDesigns}
                onDownloadRendered={handleDownloadRendered}
              />
            </div>
          </div>
        </main>

        {/* Minimal Classic Corporate Footer */}
        <footer className="mt-auto border-t border-slate-300/90 bg-[#F4F7FB]/90 py-5 dark:border-slate-800/80 dark:bg-[#0B111E]/75">
          <div className="mx-auto flex max-w-[1720px] flex-wrap items-center justify-between gap-4 px-5 sm:px-6 xl:px-8">
            <div className="flex items-center gap-3">
              <img
                src={badgeLogoSrc}
                alt={STELLAR_BRAND_NAME}
                className="h-6 w-6 object-contain"
              />
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Class2Shorts
              </span>
              <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                ·
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Powered by Steller Exam Prep
              </span>
            </div>
            <span className="text-xs text-slate-400 dark:text-slate-500">
              SSC · Banking · Railway · UP State
            </span>
          </div>
        </footer>
      </div>

      <BrandSettingsModal
        isOpen={settingsOpen}
        theme={theme}
        settings={brandSettings}
        outroPreviewUrl={outroPreviewUrl}
        logoPreviewUrl={logoPreviewUrl}
        bgMusicPreviewUrl={bgMusicPreviewUrl}
        onClose={() => setSettingsOpen(false)}
        onUpdateSettings={handleUpdateBrandSettings}
        onUploadOutroVideo={handleUploadOutroVideo}
        onClearOutroVideo={handleClearOutroVideo}
        onUploadLogoImage={handleUploadLogoImage}
        onClearLogoImage={handleClearLogoImage}
        onUploadBgMusic={handleUploadBgMusic}
        onClearBgMusic={handleClearBgMusic}
      />
    </div>
  );
}
