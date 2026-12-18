import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile, toBlobURL } from '@ffmpeg/util';
import type {
  BrandSettings,
  ExamCategory,
  ReelDesignId,
  RenderStage,
  ViralShortSegment,
} from '../types/studio';
import { getClipDurationSeconds } from './timecode';
import {
  renderBrandOutroCardPng,
  renderCaptionLinePng,
  renderHeaderBannerPng,
  renderVideoWatermarkPng,
} from './overlayRenderer';

export interface RenderProgressCallback {
  (update: { stage: RenderStage; progress: number; message: string }): void;
}

interface MediaProbeInfo {
  durationSec: number;
  startSec: number;
  hasVideo: boolean;
  hasAudio: boolean;
}

const MIN_VALID_MP4_BYTES = 8192;

let ffmpegInstance: FFmpeg | null = null;
let ffmpegLoaded = false;
let ffmpegLoadingPromise: Promise<FFmpeg> | null = null;

const CORE_CDNS = [
  'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/esm',
  'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm',
];

async function getFFmpeg(onStatus?: (msg: string) => void): Promise<FFmpeg> {
  if (ffmpegInstance && ffmpegLoaded) {
    return ffmpegInstance;
  }
  if (ffmpegLoadingPromise) {
    return ffmpegLoadingPromise;
  }

  ffmpegLoadingPromise = (async () => {
    const ffmpeg = new FFmpeg();
    let lastErr: unknown = null;

    for (const baseURL of CORE_CDNS) {
      try {
        onStatus?.('Loading browser FFmpeg.wasm video engine...');
        const coreURL = await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript');
        const wasmURL = await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm');

        await ffmpeg.load({ coreURL, wasmURL });
        ffmpegInstance = ffmpeg;
        ffmpegLoaded = true;
        return ffmpeg;
      } catch (err) {
        lastErr = err;
      }
    }

    ffmpegLoadingPromise = null;
    throw new Error(
      `Could not load FFmpeg.wasm core in browser: ${
        lastErr instanceof Error ? lastErr.message : 'Network error'
      }`
    );
  })();

  return ffmpegLoadingPromise;
}

async function safeDeleteFile(ffmpeg: FFmpeg, name: string): Promise<void> {
  try {
    await ffmpeg.deleteFile(name);
  } catch {
    // ignore missing file
  }
}

async function safeReadBytes(ffmpeg: FFmpeg, name: string): Promise<Uint8Array | null> {
  try {
    const data = await ffmpeg.readFile(name);
    if (data instanceof Uint8Array) {
      return data;
    }
    return new TextEncoder().encode(String(data));
  } catch {
    return null;
  }
}

function parseMediaLogs(logs: string[]): MediaProbeInfo {
  let durationSec = 0;
  let startSec = 0;
  let hasVideo = false;
  let hasAudio = false;

  for (const line of logs) {
    const durMatch = line.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/i);
    if (durMatch) {
      durationSec =
        Number(durMatch[1]) * 3600 +
        Number(durMatch[2]) * 60 +
        Number(durMatch[3]);
    }
    const startMatch = line.match(/start:\s*(-?\d+(?:\.\d+)?)/i);
    if (startMatch) {
      const parsed = Number(startMatch[1]);
      if (Number.isFinite(parsed)) {
        startSec = parsed;
      }
    }
    if (/Stream\s+#\d+:\d+.*Video:/i.test(line)) {
      hasVideo = true;
    }
    if (/Stream\s+#\d+:\d+.*Audio:/i.test(line)) {
      hasAudio = true;
    }
  }

  return { durationSec, startSec, hasVideo, hasAudio };
}

/**
 * Probes a container's duration, start timestamp, and video/audio streams in ~15ms
 * by reading only its header via FFmpeg stderr log output.
 */
async function probeMediaHeader(
  ffmpeg: FFmpeg,
  filePath: string
): Promise<MediaProbeInfo> {
  const logs: string[] = [];
  const logHandler = ({ message }: { message: string }) => {
    logs.push(message);
  };
  ffmpeg.on('log', logHandler);
  try {
    await ffmpeg.exec(['-i', filePath]);
  } catch {
    // Expected: `ffmpeg -i <file>` with no output exits 1 after printing stream info
  } finally {
    ffmpeg.off('log', logHandler);
  }
  return parseMediaLogs(logs);
}

async function mountOrWriteInput(
  ffmpeg: FFmpeg,
  file: File
): Promise<{ inputPath: string; cleanup: () => Promise<void> }> {
  const extMatch = file.name.match(/\.[a-z0-9]+$/i);
  const ext = extMatch ? extMatch[0].toLowerCase() : '.mp4';

  // Try WORKERFS mount first so huge 500MB–2GB class lectures don't copy into RAM
  try {
    const mountDir = `/input_${Date.now()}`;
    await ffmpeg.createDir(mountDir);
    await ffmpeg.mount('WORKERFS' as never, { files: [file] }, mountDir);
    return {
      inputPath: `${mountDir}/${file.name}`,
      cleanup: async () => {
        try {
          await ffmpeg.unmount(mountDir);
          await ffmpeg.deleteDir(mountDir);
        } catch {
          // ignore cleanup failure
        }
      },
    };
  } catch {
    // Fallback to MEMFS writeFile
    const fallbackName = `source_input${ext}`;
    await ffmpeg.writeFile(fallbackName, await fetchFile(file));
    return {
      inputPath: fallbackName,
      cleanup: async () => {
        await safeDeleteFile(ffmpeg, fallbackName);
      },
    };
  }
}

/**
 * Extracts a compact mono audio track (24kbps MP3) from large lecture videos (>16MB)
 * so Gemini 2.5 Flash can analyze 1-hour classes quickly without huge uploads.
 */
export async function extractCompactAudioForAI(
  videoFile: File,
  onProgress?: (msg: string) => void
): Promise<File> {
  const ffmpeg = await getFFmpeg(onProgress);
  const { inputPath, cleanup } = await mountOrWriteInput(ffmpeg, videoFile);
  const outName = 'lecture_audio_ai.mp3';

  try {
    onProgress?.('Extracting timeline-synced lecture audio for Gemini 2.5 Flash...');
    const exitCode = await ffmpeg.exec([
      '-i',
      inputPath,
      '-vn',
      '-af',
      'aresample=async=1:first_pts=0',
      '-ac',
      '1',
      '-ar',
      '16000',
      '-b:a',
      '24k',
      '-y',
      outName,
    ]);

    if (exitCode !== 0) {
      throw new Error('Could not extract audio track from this lecture file.');
    }

    const data = await ffmpeg.readFile(outName);
    const bytes = data instanceof Uint8Array ? data : new TextEncoder().encode(String(data));
    const safeBuffer = new Uint8Array(bytes.byteLength);
    safeBuffer.set(bytes);
    return new File([safeBuffer], 'lecture_audio.mp3', { type: 'audio/mpeg' });
  } finally {
    await safeDeleteFile(ffmpeg, outName);
    await cleanup();
  }
}

/**
 * Extracts ONLY the edited [startSec, startSec + durationSec] clip audio as a tiny MP3 (~120KB)
 * so Gemini 2.5 Flash can transcribe & restructure captions with frame-accurate sync.
 */
export async function extractClipAudioForCaptions(
  videoFile: File,
  startSec: number,
  durationSec: number,
  onProgress?: (msg: string) => void
): Promise<File> {
  const ffmpeg = await getFFmpeg(onProgress);
  const { inputPath, cleanup } = await mountOrWriteInput(ffmpeg, videoFile);
  const outName = `clip_sync_${Date.now()}.mp3`;

  try {
    onProgress?.('Extracting frame-accurate audio for your time range...');
    const inputInfo = await probeMediaHeader(ffmpeg, inputPath);
    const maxDur = inputInfo.durationSec > 1 ? inputInfo.durationSec : undefined;
    const safeStart = maxDur
      ? Math.max(0, Math.min(startSec, Math.max(0, maxDur - 2)))
      : Math.max(0, startSec);
    const rawDur = maxDur
      ? Math.max(1.5, Math.min(durationSec, maxDur - safeStart))
      : Math.max(2, durationSec);
    const safeDur = Math.min(180, rawDur);

    const exitCode = await ffmpeg.exec([
      '-ss',
      safeStart.toFixed(2),
      '-i',
      inputPath,
      '-t',
      safeDur.toFixed(2),
      '-vn',
      '-af',
      'asetpts=PTS-STARTPTS',
      '-ac',
      '1',
      '-ar',
      '16000',
      '-b:a',
      '24k',
      '-y',
      outName,
    ]);

    if (exitCode !== 0) {
      throw new Error('Could not slice audio for this time range.');
    }

    const data = await ffmpeg.readFile(outName);
    const bytes = data instanceof Uint8Array ? data : new TextEncoder().encode(String(data));
    if (bytes.byteLength < 128) {
      throw new Error('No audio track detected in this video range.');
    }
    const safeBuffer = new Uint8Array(bytes.byteLength);
    safeBuffer.set(bytes);
    return new File([safeBuffer], 'clip_sync.mp3', { type: 'audio/mpeg' });
  } finally {
    await safeDeleteFile(ffmpeg, outName);
    await cleanup();
  }
}

export interface RenderShortParams {
  sourceVideoFile: File;
  videoDurationSec: number;
  segment: ViralShortSegment;
  designId?: ReelDesignId;
  examCategory: ExamCategory;
  brandSettings: BrandSettings;
  outroVideoBlob?: Blob | null;
  bgMusicBlob?: Blob | null;
  logoUrl?: string | null;
  onProgress: RenderProgressCallback;
}

export async function renderProShort(params: RenderShortParams): Promise<{
  blobUrl: string;
  sizeBytes: number;
}> {
  const {
    sourceVideoFile,
    videoDurationSec,
    segment,
    designId = segment.designId || 'stellar-classic',
    examCategory,
    brandSettings,
    outroVideoBlob,
    bgMusicBlob,
    logoUrl,
    onProgress,
  } = params;

  onProgress({
    stage: 'loading-engine',
    progress: 5,
    message: 'Initializing browser FFmpeg.wasm studio engine...',
  });

  const ffmpeg = await getFFmpeg((msg) =>
    onProgress({ stage: 'loading-engine', progress: 8, message: msg })
  );

  const outW = brandSettings.exportResolution === '720p' ? 720 : 1080;
  const outH = brandSettings.exportResolution === '720p' ? 1280 : 1920;

  const tempFiles: string[] = [];
  const { inputPath, cleanup: cleanupInput } = await mountOrWriteInput(
    ffmpeg,
    sourceVideoFile
  );

  let progressBase = 15;
  let progressSpan = 60;
  let activeStage: RenderStage = 'stage-b-encode';
  let activeLabel = 'Encoding 9:16 vertical Short...';

  const progressHandler = ({ progress }: { progress: number }) => {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
    const pct = Math.min(98, Math.round(progressBase + clamped * progressSpan));
    onProgress({
      stage: activeStage,
      progress: pct,
      message: activeLabel,
    });
  };

  ffmpeg.on('progress', progressHandler);

  try {
    // =========================================================================
    // STAGE A: Probe actual source header + Fast Stream-Copy Extraction (-c copy)
    // =========================================================================
    activeStage = 'stage-a-cut';
    progressBase = 10;
    progressSpan = 15;
    onProgress({
      stage: activeStage,
      progress: 11,
      message: 'Inspecting lecture stream timestamps...',
    });

    const sourceInfo = await probeMediaHeader(ffmpeg, inputPath);
    const detectedMaxDuration =
      sourceInfo.durationSec > 1.5
        ? sourceInfo.durationSec
        : videoDurationSec > 1.5
        ? videoDurationSec
        : undefined;

    const { startSec, durationSec } = getClipDurationSeconds(
      segment.startTime,
      segment.endTime,
      detectedMaxDuration
    );

    activeLabel = `Stage A: Fast extracting ${Math.round(durationSec)}s clip (${segment.startTime} – ${segment.endTime})...`;
    onProgress({ stage: activeStage, progress: 14, message: activeLabel });

    const stageAFile = 'stage_a_clip.mkv';
    tempFiles.push(stageAFile);

    const preRollSec = Math.min(startSec, 10);
    const coarseStartSec = Math.max(0, startSec - preRollSec);
    const coarseEndSec = sourceInfo.startSec + startSec + durationSec + 4;

    // Preserve original timestamps WITHOUT -start_at_zero so first_pts > 0 stays consistent,
    // then verify the actual resulting timestamps in stageAFile before trimming!
    let usedCopyTs = true;
    let trimStartSec = sourceInfo.startSec + startSec;
    let stageHasAudio = sourceInfo.hasAudio;

    const stageACode = await ffmpeg.exec([
      '-ss',
      coarseStartSec.toFixed(2),
      '-i',
      inputPath,
      '-to',
      coarseEndSec.toFixed(2),
      '-c',
      'copy',
      '-copyts',
      '-y',
      stageAFile,
    ]);

    const stageABytes = stageACode === 0 ? await safeReadBytes(ffmpeg, stageAFile) : null;
    const stageAInfo =
      stageABytes && stageABytes.byteLength >= MIN_VALID_MP4_BYTES
        ? await probeMediaHeader(ffmpeg, stageAFile)
        : null;

    // Verify trim window genuinely falls inside Stage A's preserved PTS window!
    // If Stage A container shifted PTS (common on VFR/MediaRecorder WebM without cues),
    // cleanly re-extract with frame-accurate `-ss` (no `-copyts`) so we NEVER emit 0 frames (262 B)!
    const stageAEndSec = stageAInfo
      ? stageAInfo.startSec + stageAInfo.durationSec
      : 0;
    const ptsWindowValid = Boolean(
      stageAInfo &&
        stageAInfo.hasVideo &&
        trimStartSec >= stageAInfo.startSec - 0.15 &&
        (stageAInfo.durationSec <= 0 || trimStartSec < stageAEndSec - 0.75)
    );

    if (!ptsWindowValid) {
      usedCopyTs = false;
      trimStartSec = 0;
      onProgress({
        stage: 'stage-a-cut',
        progress: 19,
        message: 'Stage A: Aligning frame-accurate clip window...',
      });
      const fallbackCode = await ffmpeg.exec([
        '-ss',
        startSec.toFixed(2),
        '-i',
        inputPath,
        '-t',
        durationSec.toFixed(2),
        '-c:v',
        'libx264',
        '-preset',
        'ultrafast',
        '-pix_fmt',
        'yuv420p',
        '-c:a',
        'aac',
        '-y',
        stageAFile,
      ]);
      if (fallbackCode !== 0) {
        throw new Error(
          'Stage A clip extraction failed. Please verify the source video plays normally.'
        );
      }
      const fallbackInfo = await probeMediaHeader(ffmpeg, stageAFile);
      stageHasAudio = fallbackInfo.hasAudio;
    } else if (stageAInfo) {
      stageHasAudio = stageAInfo.hasAudio;
    }

    // =========================================================================
    // STAGE B1: Render PNG Overlays (Banner, Watermark, Synced Captions)
    // =========================================================================
    const speed = Math.max(0.5, Math.min(2, Number(segment.playbackSpeed) || 1));
    const hasSpeedChange = Math.abs(speed - 1) > 0.01;
    const outputDurationSec = Math.max(1.5, durationSec / speed);
    const captionOffsetSec = Number(segment.captionOffsetSec) || 0;

    onProgress({
      stage: 'stage-b-overlays',
      progress: 28,
      message: hasSpeedChange
        ? `Stage B: Preparing overlays & ${speed}× frame-synced captions...`
        : 'Stage B: Preparing brand overlays & frame-synced captions...',
    });

    const overlayFiles: {
      watermark?: string;
      header?: string;
      captions: Array<{ file: string; startT: string; endT: string }>;
    } = { captions: [] };

    if (brandSettings.showWatermark) {
      const watermarkBytes = await renderVideoWatermarkPng({
        width: outW,
        height: outH,
        brandName: brandSettings.brandName,
        logoUrl,
        opacity: brandSettings.watermarkOpacity,
        designId,
      });
      const watermarkFile = 'overlay_watermark.png';
      await ffmpeg.writeFile(watermarkFile, watermarkBytes);
      tempFiles.push(watermarkFile);
      overlayFiles.watermark = watermarkFile;
    }

    if (brandSettings.showHeaderBanner && segment.title.trim()) {
      const headerBytes = await renderHeaderBannerPng({
        width: outW,
        title: segment.title,
        examCategory,
        brandName: brandSettings.brandName,
        logoUrl,
        designId,
      });
      const headerFile = 'overlay_header.png';
      await ffmpeg.writeFile(headerFile, headerBytes);
      tempFiles.push(headerFile);
      overlayFiles.header = headerFile;
    }

    const showCaptionsOnVideo =
      segment.showCaptions !== undefined
        ? segment.showCaptions
        : brandSettings.showCaptions;

    if (showCaptionsOnVideo && segment.captions.length > 0) {
      const activeCaptions = segment.captions
        .filter((c) => c.text.trim().length > 0 && c.endOffsetSec > c.startOffsetSec)
        .slice(0, 32);

      for (let i = 0; i < activeCaptions.length; i++) {
        const cap = activeCaptions[i];
        const capBytes = await renderCaptionLinePng({
          width: outW,
          text: cap.text,
          theme: brandSettings.captionTheme,
          designId,
        });
        const capFile = `overlay_cap_${i}.png`;
        await ffmpeg.writeFile(capFile, capBytes);
        tempFiles.push(capFile);

        const rawStart = Math.max(0, cap.startOffsetSec + captionOffsetSec);
        const rawEnd = Math.max(rawStart + 0.25, cap.endOffsetSec + captionOffsetSec);
        const startT = Math.max(0, rawStart / speed).toFixed(2);
        const endT = Math.min(outputDurationSec + 0.4, rawEnd / speed).toFixed(2);
        overlayFiles.captions.push({ file: capFile, startT, endT });
      }
    }

    let bgMusicFile: string | undefined;
    if (segment.includeBgMusic && bgMusicBlob && bgMusicBlob.size > 0) {
      const lowerName = (brandSettings.bgMusicName || '').toLowerCase();
      const ext = lowerName.endsWith('.wav')
        ? '.wav'
        : lowerName.endsWith('.m4a')
        ? '.m4a'
        : '.mp3';
      bgMusicFile = `bg_music_track${ext}`;
      await ffmpeg.writeFile(bgMusicFile, await fetchFile(bgMusicBlob));
      tempFiles.push(bgMusicFile);
    }

    // Helper to execute Stage B compose+encode from a given video source
    const runStageBEncode = async (opts: {
      sourcePath: string;
      preSeekSec?: number;
      preDurationSec?: number;
      applyCopyTs: boolean;
      trimStart?: number;
      hasAudio: boolean;
      outFile: string;
    }): Promise<number> => {
      const inputArgs: string[] = [];
      if (opts.applyCopyTs) {
        inputArgs.push('-copyts');
      }
      if (typeof opts.preSeekSec === 'number') {
        inputArgs.push('-ss', opts.preSeekSec.toFixed(2));
      }
      inputArgs.push('-i', opts.sourcePath);
      if (typeof opts.preDurationSec === 'number') {
        // Clamp input reading cleanly before encoding when doing direct seek
      }

      const vTrim =
        opts.applyCopyTs && typeof opts.trimStart === 'number'
          ? `trim=start=${opts.trimStart.toFixed(2)}:duration=${durationSec.toFixed(2)},`
          : `trim=duration=${durationSec.toFixed(2)},`;

      const ptsExpr = hasSpeedChange
        ? `setpts=(PTS-STARTPTS)/${speed.toFixed(4)}`
        : 'setpts=PTS-STARTPTS';

      const bgEq =
        designId === 'ivory-editorial'
          ? 'eq=brightness=0.12:saturation=0.72'
          : 'eq=brightness=-0.16:saturation=0.88';

      const frameMode = segment.frameMode || 'fit-16-9';
      let fgFilter = `[v_fg_in]scale=${outW}:${outH}:force_original_aspect_ratio=decrease,setsar=1[fg]`;
      if (frameMode === 'zoom-115') {
        const boxH = Math.round((outW * 9) / 16);
        const zW = Math.round(outW * 1.15);
        const zH = Math.round(boxH * 1.15);
        fgFilter = `[v_fg_in]scale=${zW}:${zH}:force_original_aspect_ratio=increase,crop=${outW}:${boxH},setsar=1[fg]`;
      } else if (frameMode === 'focus-4-3') {
        const boxH = Math.round((outW * 3) / 4);
        fgFilter = `[v_fg_in]scale=${outW}:${boxH}:force_original_aspect_ratio=increase,crop=${outW}:${boxH},setsar=1[fg]`;
      }

      const filterSteps: string[] = [
        `[0:v]${vTrim}${ptsExpr},split=2[v_bg_in][v_fg_in]`,
        `[v_bg_in]scale=${outW}:${outH}:force_original_aspect_ratio=increase,crop=${outW}:${outH},setsar=1,boxblur=22:6,${bgEq}[bg]`,
        fgFilter,
        `[bg][fg]overlay=(W-w)/2:(H-h)/2[v_base]`,
      ];

      let currentVideoLabel = 'v_base';
      let nextInputIndex = 1;

      if (overlayFiles.watermark) {
        inputArgs.push('-i', overlayFiles.watermark);
        filterSteps.push(`[${currentVideoLabel}][${nextInputIndex}:v]overlay=0:0[v_wm]`);
        currentVideoLabel = 'v_wm';
        nextInputIndex += 1;
      }

      if (overlayFiles.header) {
        inputArgs.push('-i', overlayFiles.header);
        filterSteps.push(`[${currentVideoLabel}][${nextInputIndex}:v]overlay=0:0[v_hdr]`);
        currentVideoLabel = 'v_hdr';
        nextInputIndex += 1;
      }

      const captionY = Math.round(outH * 0.705);
      overlayFiles.captions.forEach((capItem, idx) => {
        inputArgs.push('-i', capItem.file);
        const nextLabel = `v_cap_${idx}`;
        filterSteps.push(
          `[${currentVideoLabel}][${nextInputIndex}:v]overlay=0:${captionY}:enable='between(t,${capItem.startT},${capItem.endT})'[${nextLabel}]`
        );
        currentVideoLabel = nextLabel;
        nextInputIndex += 1;
      });

      filterSteps.push(`[${currentVideoLabel}]fps=30,setsar=1,format=yuv420p[v_out]`);

      // Guarantee valid, duration-matched stereo AAC audio track + optional FFmpeg audio filters
      const hasActiveBgMusic = Boolean(segment.includeBgMusic && bgMusicFile);
      const mainAudioOutLabel = hasActiveBgMusic ? 'a_main' : 'a_out';

      if (opts.hasAudio) {
        const aTrim =
          opts.applyCopyTs && typeof opts.trimStart === 'number'
            ? `atrim=start=${opts.trimStart.toFixed(2)}:duration=${durationSec.toFixed(2)},`
            : `atrim=duration=${durationSec.toFixed(2)},`;

        const audioFilters: string[] = [`[0:a]${aTrim}asetpts=PTS-STARTPTS`];

        if (hasSpeedChange) {
          audioFilters.push(`atempo=${speed.toFixed(4)}`);
        }

        if (brandSettings.removeSilence) {
          const silenceDur = Math.max(
            0.5,
            Math.min(3.5, Number(brandSettings.silenceThresholdSec) || 1.5)
          );
          audioFilters.push(
            `silenceremove=stop_periods=-1:stop_duration=${silenceDur.toFixed(1)}:stop_threshold=-38dB`,
            'asetpts=PTS-STARTPTS'
          );
        }

        if (brandSettings.normalizeAudio) {
          audioFilters.push('volume=1.15', 'loudnorm=I=-14:TP=-1.5:LRA=11');
        }

        audioFilters.push(
          'aresample=44100:async=1',
          'aformat=channel_layouts=stereo',
          `apad=whole_dur=${outputDurationSec.toFixed(3)}`
        );

        filterSteps.push(`${audioFilters.join(',')}[${mainAudioOutLabel}]`);
      } else {
        const anullIdx = nextInputIndex;
        nextInputIndex += 1;
        inputArgs.push(
          '-f',
          'lavfi',
          '-t',
          outputDurationSec.toFixed(3),
          '-i',
          'anullsrc=channel_layout=stereo:sample_rate=44100'
        );
        filterSteps.push(`[${anullIdx}:a]asetpts=PTS-STARTPTS[${mainAudioOutLabel}]`);
      }

      if (hasActiveBgMusic && bgMusicFile) {
        const bgmIdx = nextInputIndex;
        nextInputIndex += 1;
        inputArgs.push('-stream_loop', '-1', '-i', bgMusicFile);

        const bgmVol = Math.max(
          0.02,
          Math.min(0.25, Number(brandSettings.bgMusicVolume) || 0.09)
        );
        const fadeDur = Math.min(1.5, Math.max(0.3, outputDurationSec * 0.25));
        const fadeStart = Math.max(0, outputDurationSec - fadeDur);

        filterSteps.push(
          `[${bgmIdx}:a]atrim=duration=${outputDurationSec.toFixed(3)},asetpts=PTS-STARTPTS,aresample=44100:async=1,aformat=channel_layouts=stereo,volume=${bgmVol.toFixed(3)},afade=t=out:st=${fadeStart.toFixed(2)}:d=${fadeDur.toFixed(2)}[a_bgm]`,
          `[a_main][a_bgm]amix=inputs=2:duration=first:normalize=0[a_out]`
        );
      }

      return ffmpeg.exec([
        ...inputArgs,
        '-filter_complex',
        filterSteps.join(';'),
        '-map',
        '[v_out]',
        '-map',
        '[a_out]',
        '-t',
        outputDurationSec.toFixed(3),
        '-c:v',
        'libx264',
        '-profile:v',
        'main',
        '-level',
        '4.0',
        '-preset',
        'ultrafast',
        '-crf',
        '23',
        '-pix_fmt',
        'yuv420p',
        '-g',
        '30',
        '-r',
        '30',
        '-c:a',
        'aac',
        '-b:a',
        '128k',
        '-ar',
        '44100',
        '-ac',
        '2',
        '-movflags',
        '+faststart',
        '-y',
        opts.outFile,
      ]);
    };

    // =========================================================================
    // STAGE B2: Encode 9:16 Vertical Short & Guard Against Empty MP4 Output
    // =========================================================================
    const mainShortFile = 'main_short.mp4';
    tempFiles.push(mainShortFile);

    const hasOutro = Boolean(outroVideoBlob || brandSettings.autoGenerateLogoOutro);
    activeStage = 'stage-b-encode';
    progressBase = 34;
    progressSpan = hasOutro ? 44 : 60;
    activeLabel = hasSpeedChange
      ? `Stage B: Rendering ${outW}×${outH} (9:16) Short at ${speed}× speed...`
      : `Stage B: Rendering ${outW}×${outH} (9:16) Short...`;
    onProgress({ stage: activeStage, progress: 35, message: activeLabel });

    let encodeCode = await runStageBEncode({
      sourcePath: stageAFile,
      applyCopyTs: usedCopyTs,
      trimStart: usedCopyTs ? trimStartSec : undefined,
      hasAudio: stageHasAudio,
      outFile: mainShortFile,
    });

    let mainBytes = encodeCode === 0 ? await safeReadBytes(ffmpeg, mainShortFile) : null;

    // Self-healing fallback: if Stage A remux produced < 8KB (e.g. VFR or unusual container PTS),
    // re-encode directly from source input with accurate `-ss` before releasing source!
    if (!mainBytes || mainBytes.byteLength < MIN_VALID_MP4_BYTES) {
      onProgress({
        stage: 'stage-b-encode',
        progress: 46,
        message: 'Retrying with direct frame-accurate decode for playable MP4...',
      });
      await safeDeleteFile(ffmpeg, mainShortFile);
      encodeCode = await runStageBEncode({
        sourcePath: inputPath,
        preSeekSec: startSec,
        applyCopyTs: false,
        hasAudio: sourceInfo.hasAudio,
        outFile: mainShortFile,
      });
      mainBytes = encodeCode === 0 ? await safeReadBytes(ffmpeg, mainShortFile) : null;
    }

    // Release big source mount once mainShortFile is verified non-empty!
    await cleanupInput();

    if (!mainBytes || mainBytes.byteLength < MIN_VALID_MP4_BYTES) {
      throw new Error(
        'Could not extract playable video frames for this time range. Check that Start/End timestamps fall inside the video duration.'
      );
    }

    let finalOutputFile = mainShortFile;

    // =========================================================================
    // STAGE B3: Append 2-Second "Stellar Exam Prep" Brand Outro (Uploaded MP4 or Logo Card)
    // =========================================================================
    if (hasOutro) {
      activeStage = 'stage-b-outro';
      progressBase = 80;
      progressSpan = 16;
      activeLabel = outroVideoBlob
        ? 'Stage B: Normalizing & attaching your Brand Outro MP4...'
        : 'Stage B: Attaching 2s Stellar Exam Prep Brand Outro...';
      onProgress({ stage: activeStage, progress: 82, message: activeLabel });

      const outroNormFile = 'outro_norm.mp4';
      const concatOutputFile = 'final_with_outro.mp4';
      tempFiles.push(outroNormFile, concatOutputFile);

      let outroReady = false;

      if (outroVideoBlob) {
        const rawOutroFile = 'raw_outro.mp4';
        await ffmpeg.writeFile(rawOutroFile, await fetchFile(outroVideoBlob));
        tempFiles.push(rawOutroFile);

        const outroInfo = await probeMediaHeader(ffmpeg, rawOutroFile);
        const outroDur = Math.max(1.5, Math.min(5, brandSettings.outroDurationSec || 2));

        const outroNormCode = await ffmpeg.exec(
          outroInfo.hasAudio
            ? [
                '-i',
                rawOutroFile,
                '-filter_complex',
                `[0:v]scale=${outW}:${outH}:force_original_aspect_ratio=increase,crop=${outW}:${outH},setsar=1,fps=30,format=yuv420p[ov];[0:a]aresample=44100:async=1,aformat=channel_layouts=stereo,apad=whole_dur=${outroDur.toFixed(2)}[oa]`,
                '-map',
                '[ov]',
                '-map',
                '[oa]',
                '-t',
                outroDur.toFixed(2),
                '-c:v',
                'libx264',
                '-profile:v',
                'main',
                '-level',
                '4.0',
                '-preset',
                'ultrafast',
                '-crf',
                '23',
                '-c:a',
                'aac',
                '-b:a',
                '128k',
                '-ar',
                '44100',
                '-ac',
                '2',
                '-y',
                outroNormFile,
              ]
            : [
                '-i',
                rawOutroFile,
                '-f',
                'lavfi',
                '-t',
                outroDur.toFixed(2),
                '-i',
                'anullsrc=channel_layout=stereo:sample_rate=44100',
                '-filter_complex',
                `[0:v]scale=${outW}:${outH}:force_original_aspect_ratio=increase,crop=${outW}:${outH},setsar=1,fps=30,format=yuv420p[ov]`,
                '-map',
                '[ov]',
                '-map',
                '1:a',
                '-t',
                outroDur.toFixed(2),
                '-c:v',
                'libx264',
                '-profile:v',
                'main',
                '-level',
                '4.0',
                '-preset',
                'ultrafast',
                '-crf',
                '23',
                '-c:a',
                'aac',
                '-b:a',
                '128k',
                '-ar',
                '44100',
                '-ac',
                '2',
                '-y',
                outroNormFile,
              ]
        );
        const outroBytes =
          outroNormCode === 0 ? await safeReadBytes(ffmpeg, outroNormFile) : null;
        outroReady = Boolean(outroBytes && outroBytes.byteLength >= MIN_VALID_MP4_BYTES);
      } else if (brandSettings.autoGenerateLogoOutro) {
        const outroPngBytes = await renderBrandOutroCardPng({
          width: outW,
          height: outH,
          brandName: brandSettings.brandName,
          brandTagline: brandSettings.brandTagline,
          examCategory,
          logoUrl,
          designId,
        });
        const outroPngFile = 'auto_outro_card.png';
        await ffmpeg.writeFile(outroPngFile, outroPngBytes);
        tempFiles.push(outroPngFile);

        const outroDur = Math.max(1.5, Math.min(4, brandSettings.outroDurationSec || 2));
        const outroGenCode = await ffmpeg.exec([
          '-loop',
          '1',
          '-t',
          String(outroDur),
          '-i',
          outroPngFile,
          '-f',
          'lavfi',
          '-t',
          String(outroDur),
          '-i',
          'anullsrc=channel_layout=stereo:sample_rate=44100',
          '-vf',
          'fps=30,setsar=1,fade=t=in:st=0:d=0.25,format=yuv420p',
          '-c:v',
          'libx264',
          '-profile:v',
          'main',
          '-level',
          '4.0',
          '-preset',
          'ultrafast',
          '-crf',
          '22',
          '-c:a',
          'aac',
          '-b:a',
          '128k',
          '-ar',
          '44100',
          '-ac',
          '2',
          '-t',
          String(outroDur),
          '-y',
          outroNormFile,
        ]);
        const outroBytes =
          outroGenCode === 0 ? await safeReadBytes(ffmpeg, outroNormFile) : null;
        outroReady = Boolean(outroBytes && outroBytes.byteLength >= MIN_VALID_MP4_BYTES);
      }

      if (outroReady) {
        const concatCode = await ffmpeg.exec([
          '-i',
          mainShortFile,
          '-i',
          outroNormFile,
          '-filter_complex',
          '[0:v]setsar=1[v0];[1:v]setsar=1[v1];[v0][0:a][v1][1:a]concat=n=2:v=1:a=1[v][a]',
          '-map',
          '[v]',
          '-map',
          '[a]',
          '-c:v',
          'libx264',
          '-profile:v',
          'main',
          '-level',
          '4.0',
          '-preset',
          'ultrafast',
          '-crf',
          '23',
          '-pix_fmt',
          'yuv420p',
          '-g',
          '30',
          '-c:a',
          'aac',
          '-b:a',
          '128k',
          '-ar',
          '44100',
          '-ac',
          '2',
          '-movflags',
          '+faststart',
          '-y',
          concatOutputFile,
        ]);

        const concatBytes =
          concatCode === 0 ? await safeReadBytes(ffmpeg, concatOutputFile) : null;
        if (concatBytes && concatBytes.byteLength >= MIN_VALID_MP4_BYTES) {
          finalOutputFile = concatOutputFile;
        }
      }
    }

    const finalData = await ffmpeg.readFile(finalOutputFile);
    const bytes =
      finalData instanceof Uint8Array
        ? finalData
        : new TextEncoder().encode(String(finalData));

    if (bytes.byteLength < MIN_VALID_MP4_BYTES) {
      throw new Error(
        'Rendered MP4 was unexpectedly empty. Please check clip Start/End timestamps and retry.'
      );
    }

    onProgress({
      stage: 'completed',
      progress: 100,
      message: 'Final 9:16 Pro Short rendered and ready to download!',
    });

    const safeBytes = new Uint8Array(bytes.byteLength);
    safeBytes.set(bytes);
    const mp4Blob = new Blob([safeBytes], { type: 'video/mp4' });
    const blobUrl = URL.createObjectURL(mp4Blob);

    return {
      blobUrl,
      sizeBytes: mp4Blob.size,
    };
  } finally {
    ffmpeg.off('progress', progressHandler);
    await cleanupInput();
    for (const f of tempFiles) {
      await safeDeleteFile(ffmpeg, f);
    }
  }
}
