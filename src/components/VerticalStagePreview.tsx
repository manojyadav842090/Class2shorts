import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bell,
  Camera,
  Check,
  Clapperboard,
  Download,
  Layers,
  Loader2,
  Pause,
  Play,
  Share2,
  ShieldCheck,
  ThumbsUp,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { STELLAR_ASSETS } from '../constants/brandAssets';
import {
  REEL_DESIGNS,
  type BrandSettings,
  type ExamCategory,
  type ReelDesignId,
  type RenderJobState,
  type VideoMetadata,
  type ViralShortSegment,
} from '../types/studio';
import {
  OUTRO_BACKDROP_URL,
  renderReelCoverThumbnailPng,
} from '../utils/overlayRenderer';
import {
  formatBytes,
  formatSecondsToMMSS,
  getClipDurationSeconds,
} from '../utils/timecode';

interface VerticalStagePreviewProps {
  videoMeta: VideoMetadata | null;
  selectedSegment: ViralShortSegment | null;
  examCategory: ExamCategory;
  brandSettings: BrandSettings;
  variantJobs?: Partial<Record<ReelDesignId, RenderJobState>>;
  isAnyRendering: boolean;
  logoPreviewUrl: string | null;
  outroPreviewUrl: string | null;
  bgMusicPreviewUrl?: string | null;
  onSelectDesign: (segment: ViralShortSegment, designId: ReelDesignId) => void;
  onRenderDesign: (segment: ViralShortSegment, designId: ReelDesignId) => void;
  onRenderAllDesigns: (segment: ViralShortSegment) => void;
  onDownloadRendered: (
    segment: ViralShortSegment,
    outputUrl: string,
    designId: ReelDesignId
  ) => void;
}

function getPreviewDesignClasses(designId: ReelDesignId) {
  switch (designId) {
    case 'gold-spotlight':
      return {
        stageBg: 'bg-[radial-gradient(circle_at_50%_45%,#3A2506_0%,#1A1104_55%,#090602_100%)]',
        topScrim: 'from-[#0C0802]/95 via-[#1C1104]/70 to-transparent',
        botScrim: 'from-[#0C0802]/92 via-[#1C1104]/55 to-transparent',
        badgeBox: 'rounded-md border-amber-200/80 bg-amber-500 text-slate-950',
        titleText: 'text-amber-50 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]',
        divider: 'via-amber-400',
        frameLine: 'from-amber-500/25 via-amber-300 to-amber-500/25',
        watermarkBox: 'border-amber-300/60 bg-[#0E0A04]/80 text-white',
        footerText: 'text-amber-200',
        captionBox: 'bg-[#0E0A04]/92 text-amber-300 border-amber-500/65',
        lightSurface: false,
      };
    case 'crimson-alert':
      return {
        stageBg: 'bg-[radial-gradient(circle_at_50%_45%,#450A0A_0%,#1C0508_55%,#0A0203_100%)]',
        topScrim: 'from-[#160609]/95 via-[#2A0A0F]/72 to-transparent',
        botScrim: 'from-[#100406]/92 via-[#20070B]/55 to-transparent',
        badgeBox: 'rounded-md border-red-200/70 bg-red-600 text-white',
        titleText: 'text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.92)]',
        divider: 'via-red-500',
        frameLine: 'from-red-500/20 via-red-400 to-red-500/20',
        watermarkBox: 'border-red-400/55 bg-[#120508]/80 text-white',
        footerText: 'text-red-200',
        captionBox: 'bg-[#120508]/92 text-yellow-300 border-red-500/60',
        lightSurface: false,
      };
    case 'ivory-editorial':
      return {
        stageBg: 'bg-[radial-gradient(circle_at_50%_45%,#FFFFFF_0%,#F1F5F9_58%,#E2E8F0_100%)]',
        topScrim: 'from-white/95 via-slate-100/85 to-transparent',
        botScrim: 'from-white/95 via-slate-100/75 to-transparent',
        badgeBox: 'rounded-full border-[#1B439B]/40 bg-[#1B439B] text-white',
        titleText: 'text-slate-900',
        divider: 'via-[#1B439B]',
        frameLine: 'from-[#1B439B]/20 via-[#1B439B] to-[#1B439B]/20',
        watermarkBox: 'border-[#1B439B]/35 bg-white/90 text-slate-900',
        footerText: 'text-slate-800',
        captionBox: 'bg-white/95 text-slate-900 border-[#1B439B]/45',
        lightSurface: true,
      };
    case 'emerald-focus':
      return {
        stageBg: 'bg-[radial-gradient(circle_at_50%_45%,#064E3B_0%,#04221B_55%,#020E0B_100%)]',
        topScrim: 'from-[#04100E]/95 via-[#061A16]/70 to-transparent',
        botScrim: 'from-[#04100E]/92 via-[#061A16]/55 to-transparent',
        badgeBox: 'rounded-full border-emerald-400/50 bg-emerald-950/90 text-emerald-300',
        titleText: 'text-slate-50 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]',
        divider: 'via-emerald-400',
        frameLine: 'from-emerald-500/20 via-emerald-400 to-emerald-500/20',
        watermarkBox: 'border-emerald-400/45 bg-[#051210]/80 text-white',
        footerText: 'text-emerald-200',
        captionBox: 'bg-[#051210]/92 text-emerald-300 border-emerald-500/50',
        lightSurface: false,
      };
    case 'stellar-classic':
    default:
      return {
        stageBg: 'bg-[radial-gradient(circle_at_50%_45%,#132854_0%,#091329_55%,#050914_100%)]',
        topScrim: 'from-[#050A16]/90 via-[#081024]/60 to-transparent',
        botScrim: 'from-[#050A16]/90 via-[#081024]/55 to-transparent',
        badgeBox: 'rounded-full border-amber-400/40 bg-[#0C1A33]/85 text-amber-300',
        titleText: 'text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]',
        divider: 'via-amber-400',
        frameLine: 'from-blue-500/20 via-amber-400/85 to-blue-500/20',
        watermarkBox: 'border-amber-400/40 bg-[#060B18]/75 text-white',
        footerText: 'text-slate-200',
        captionBox: 'bg-[#070D1B]/90 text-yellow-300 border-amber-400/45',
        lightSurface: false,
      };
  }
}

export function VerticalStagePreview({
  videoMeta,
  selectedSegment,
  examCategory,
  brandSettings,
  variantJobs,
  isAnyRendering,
  logoPreviewUrl,
  outroPreviewUrl,
  bgMusicPreviewUrl,
  onSelectDesign,
  onRenderDesign,
  onRenderAllDesigns,
  onDownloadRendered,
}: VerticalStagePreviewProps) {
  const fgVideoRef = useRef<HTMLVideoElement | null>(null);
  const bgVideoRef = useRef<HTMLVideoElement | null>(null);
  const bgmAudioRef = useRef<HTMLAudioElement | null>(null);

  const [previewMode, setPreviewMode] = useState<'rendered' | 'layout' | 'outro'>('layout');
  const [captionIndex, setCaptionIndex] = useState(0);
  const [isPlayingLive, setIsPlayingLive] = useState(false);
  const [isMutedLive, setIsMutedLive] = useState(false);
  const [liveElapsedSec, setLiveElapsedSec] = useState(0);
  const [showSafeZone, setShowSafeZone] = useState(false);
  const [isExportingCover, setIsExportingCover] = useState(false);
  const [videoPlaybackError, setVideoPlaybackError] = useState<string | null>(null);

  const selectedDesignId: ReelDesignId = selectedSegment?.designId || 'stellar-classic';
  const frameMode = selectedSegment?.frameMode || 'fit-16-9';
  const playbackSpeed = selectedSegment?.playbackSpeed || 1;
  const captionOffsetSec = Number(selectedSegment?.captionOffsetSec) || 0;
  const segmentShowCaptions =
    selectedSegment?.showCaptions !== undefined
      ? selectedSegment.showCaptions
      : brandSettings.showCaptions;

  const { startSec, endSec, durationSec } = selectedSegment
    ? getClipDurationSeconds(
        selectedSegment.startTime,
        selectedSegment.endTime,
        videoMeta?.durationSec
      )
    : { startSec: 0, endSec: 30, durationSec: 30 };

  const activeDesignMeta =
    REEL_DESIGNS.find((d) => d.id === selectedDesignId) || REEL_DESIGNS[0];
  const designClasses = getPreviewDesignClasses(selectedDesignId);

  const currentDesignJob = variantJobs?.[selectedDesignId];
  const renderedDesignIds = REEL_DESIGNS.filter(
    (d) =>
      variantJobs?.[d.id]?.stage === 'completed' &&
      Boolean(variantJobs[d.id]?.outputUrl)
  ).map((d) => d.id);

  const hasAnyRendered = renderedDesignIds.length > 0;
  const hasSelectedRendered =
    currentDesignJob?.stage === 'completed' && Boolean(currentDesignJob.outputUrl);

  const activeBadgeLogo =
    logoPreviewUrl ||
    (designClasses.lightSurface ? STELLAR_ASSETS.badgeLight : STELLAR_ASSETS.badgeDark);

  useEffect(() => {
    setVideoPlaybackError(null);
  }, [currentDesignJob?.outputUrl, selectedDesignId, selectedSegment?.id]);

  useEffect(() => {
    if (hasSelectedRendered) {
      setPreviewMode('rendered');
      setIsPlayingLive(false);
    } else if (!hasAnyRendered && previewMode === 'rendered') {
      setPreviewMode('layout');
    }
  }, [hasSelectedRendered, hasAnyRendered, selectedSegment?.id]);

  // Reset live player to clip startSec whenever segment/start changes
  useEffect(() => {
    setCaptionIndex(0);
    setLiveElapsedSec(0);
    setIsPlayingLive(false);
    if (fgVideoRef.current) {
      fgVideoRef.current.pause();
      fgVideoRef.current.currentTime = startSec;
    }
    if (bgVideoRef.current) {
      bgVideoRef.current.pause();
      bgVideoRef.current.currentTime = startSec;
    }
  }, [selectedSegment?.id, startSec, videoMeta?.url]);

  // Keep video playbackRate synced to segment speed
  useEffect(() => {
    if (fgVideoRef.current) {
      fgVideoRef.current.playbackRate = playbackSpeed;
    }
    if (bgVideoRef.current) {
      bgVideoRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed]);

  // Stop live preview when leaving 'layout' tab
  useEffect(() => {
    if (previewMode !== 'layout' && isPlayingLive) {
      setIsPlayingLive(false);
      fgVideoRef.current?.pause();
      bgVideoRef.current?.pause();
      bgmAudioRef.current?.pause();
    }
  }, [previewMode, isPlayingLive]);

  // Sync optional background music preview with live Play/Pause, Mute & Volume
  useEffect(() => {
    const audio = bgmAudioRef.current;
    if (!audio) return;
    audio.volume = Math.max(0.02, Math.min(0.25, brandSettings.bgMusicVolume ?? 0.09));
    audio.muted = isMutedLive;
    const shouldPlay =
      isPlayingLive &&
      previewMode === 'layout' &&
      Boolean(selectedSegment?.includeBgMusic) &&
      Boolean(bgMusicPreviewUrl);
    if (shouldPlay) {
      audio.play().catch(() => {});
    } else {
      audio.pause();
      if (!isPlayingLive) {
        audio.currentTime = 0;
      }
    }
  }, [
    isPlayingLive,
    previewMode,
    selectedSegment?.includeBgMusic,
    bgMusicPreviewUrl,
    brandSettings.bgMusicVolume,
    isMutedLive,
  ]);

  const activeCaptions = selectedSegment?.captions || [];
  const safeCaptionIdx = Math.min(captionIndex, Math.max(0, activeCaptions.length - 1));

  // When live clip preview is playing (or scrubbed > 0), resolve active caption at exact offset!
  const syncedCaption = activeCaptions.find((c) => {
    const start = Math.max(0, c.startOffsetSec + captionOffsetSec);
    const end = Math.max(start + 0.2, c.endOffsetSec + captionOffsetSec);
    return liveElapsedSec >= start && liveElapsedSec <= end;
  });

  const displayedCaption =
    isPlayingLive || liveElapsedSec > 0
      ? syncedCaption
      : activeCaptions[safeCaptionIdx];

  const toggleLiveClipPlay = () => {
    const fg = fgVideoRef.current;
    const bg = bgVideoRef.current;
    if (!fg || !videoMeta) return;

    if (isPlayingLive) {
      fg.pause();
      bg?.pause();
      setIsPlayingLive(false);
    } else {
      if (fg.currentTime < startSec || fg.currentTime >= endSec - 0.15) {
        fg.currentTime = startSec;
        if (bg) bg.currentTime = startSec;
        setLiveElapsedSec(0);
      }
      fg.playbackRate = playbackSpeed;
      if (bg) bg.playbackRate = playbackSpeed;
      fg.play().catch(() => {});
      bg?.play().catch(() => {});
      setIsPlayingLive(true);
    }
  };

  const handleLiveTimeUpdate = () => {
    const fg = fgVideoRef.current;
    if (!fg) return;
    const elapsed = Math.max(0, fg.currentTime - startSec);
    setLiveElapsedSec(elapsed);

    if (fg.currentTime >= endSec) {
      // Loop cleanly inside selected Short boundaries
      fg.currentTime = startSec;
      if (bgVideoRef.current) {
        bgVideoRef.current.currentTime = startSec;
      }
      setLiveElapsedSec(0);
    }
  };

  const handleScrubLiveTimeline = (offsetSec: number) => {
    const clamped = Math.max(0, Math.min(durationSec, offsetSec));
    setLiveElapsedSec(clamped);
    if (fgVideoRef.current) {
      fgVideoRef.current.currentTime = startSec + clamped;
    }
    if (bgVideoRef.current) {
      bgVideoRef.current.currentTime = startSec + clamped;
    }
  };

  const handleExportCoverThumbnail = async () => {
    if (!selectedSegment) return;
    setIsExportingCover(true);
    try {
      const blob = await renderReelCoverThumbnailPng({
        videoEl: fgVideoRef.current,
        title: selectedSegment.title,
        examCategory,
        brandName: brandSettings.brandName,
        logoUrl: logoPreviewUrl,
        designId: selectedDesignId,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `class2shorts_cover_${selectedDesignId}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } finally {
      setIsExportingCover(false);
    }
  };

  const captionStyleClass =
    brandSettings.captionTheme === 'high-contrast' && !designClasses.lightSurface
      ? 'bg-black/92 text-yellow-300 border-white/20'
      : brandSettings.captionTheme === 'white-box' && !designClasses.lightSurface
      ? 'bg-slate-900/90 text-white border-white/20'
      : designClasses.captionBox;

  const lectureBoxAspectClass =
    frameMode === 'focus-4-3' ? 'aspect-[4/3]' : 'aspect-video';
  const lectureVideoClass =
    frameMode === 'zoom-115'
      ? 'h-full w-full scale-[1.15] object-cover'
      : frameMode === 'focus-4-3'
      ? 'h-full w-full object-cover'
      : 'h-full w-full object-contain';

  return (
    <section
      id="vertical-preview"
      className="rounded-xl border border-slate-300/95 bg-white/95 p-5 shadow-[0_2px_8px_rgba(15,23,42,0.06)] backdrop-blur-[2px] dark:border-slate-800 dark:bg-[#111827]/88 dark:shadow-none"
    >
      {bgMusicPreviewUrl && (
        <audio ref={bgmAudioRef} src={bgMusicPreviewUrl} loop className="hidden" />
      )}
      <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 pb-3 dark:border-slate-800/80">
        <h2 className="text-[15px] font-semibold text-slate-900 dark:text-white">
          9:16 Reel Preview
        </h2>

        <div className="flex items-center gap-1.5">
          {previewMode === 'layout' && (
            <button
              type="button"
              onClick={() => setShowSafeZone((prev) => !prev)}
              title="Toggle YouTube Shorts & Instagram Reels UI safe-zone guides"
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                showSafeZone
                  ? 'border-[#1B439B] bg-[#1B439B]/10 text-[#1B439B] dark:border-amber-400 dark:bg-amber-500/15 dark:text-amber-300'
                  : 'border-slate-300 bg-white text-slate-600 hover:border-slate-400 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <ShieldCheck className="h-3 w-3" />
              <span>Safe Zone</span>
            </button>
          )}

          <div className="flex items-center gap-0.5 rounded-lg border border-slate-200/90 bg-[#EDF2F7] p-0.5 dark:border-slate-800 dark:bg-slate-900">
            {hasAnyRendered && (
              <button
                type="button"
                onClick={() => setPreviewMode('rendered')}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  previewMode === 'rendered'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                Output ({renderedDesignIds.length})
              </button>
            )}
            <button
              type="button"
              onClick={() => setPreviewMode('layout')}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                previewMode === 'layout'
                  ? 'border border-slate-300/80 bg-white text-slate-900 shadow-2xs dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:shadow-none'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              Reel
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode('outro')}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                previewMode === 'outro'
                  ? 'border border-slate-300/80 bg-white text-slate-900 shadow-2xs dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:shadow-none'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              Outro (2s)
            </button>
          </div>
        </div>
      </div>

      {/* 5 Reel Design Selector Bar */}
      {selectedSegment && (
        <div className="mt-3.5">
          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="font-medium">
              Design · <span className="text-slate-800 dark:text-slate-200">{activeDesignMeta.name}</span>
            </span>
            {renderedDesignIds.length > 0 && renderedDesignIds.length < REEL_DESIGNS.length && (
              <button
                type="button"
                disabled={!videoMeta || isAnyRendering}
                onClick={() => onRenderAllDesigns(selectedSegment)}
                className="font-semibold text-[#1B439B] hover:underline dark:text-amber-400 cursor-pointer disabled:opacity-50"
              >
                Render All 5 Styles
              </button>
            )}
          </div>

          <div className="mt-1.5 grid grid-cols-5 gap-1">
            {REEL_DESIGNS.map((design) => {
              const job = variantJobs?.[design.id];
              const isRendered = job?.stage === 'completed' && Boolean(job.outputUrl);
              const isRendering =
                job &&
                job.stage !== 'idle' &&
                job.stage !== 'completed' &&
                job.stage !== 'error';
              const isSelected = selectedDesignId === design.id;

              return (
                <button
                  key={design.id}
                  type="button"
                  onClick={() => {
                    onSelectDesign(selectedSegment, design.id);
                    if (isRendered) {
                      setPreviewMode('rendered');
                    }
                  }}
                  title={`${design.name} — ${design.subtitle}`}
                  className={`flex flex-col items-center rounded-lg border px-1.5 py-1.5 text-center transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[#1B439B] bg-[#1B439B]/10 text-slate-900 shadow-2xs dark:border-amber-400 dark:bg-amber-500/12 dark:text-white'
                      : 'border-slate-300/90 bg-[#F4F7FB] text-slate-700 hover:border-slate-400 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-1">
                    <span
                      className="h-2.5 w-2.5 rounded-full border border-black/15 shrink-0"
                      style={{
                        background: `linear-gradient(135deg, ${design.swatchHex} 50%, ${design.accentHex} 50%)`,
                      }}
                    />
                    {isRendering ? (
                      <Loader2 className="h-2.5 w-2.5 animate-spin text-amber-500" />
                    ) : isRendered ? (
                      <Check className="h-2.5 w-2.5 text-emerald-500" />
                    ) : null}
                  </div>
                  <span className="mt-1 w-full truncate text-[10px] font-semibold leading-tight">
                    {design.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Broadcast-Grade 9:16 Phone Viewport */}
      <div className="mt-4 flex flex-col items-center">
        <div className="relative aspect-[9/16] w-full max-w-[296px] overflow-hidden rounded-[22px] border-2 border-slate-300 bg-[#060B18] shadow-lg dark:border-slate-700/80">
          {previewMode === 'rendered' && selectedSegment ? (
            hasSelectedRendered && currentDesignJob?.outputUrl ? (
              <div className="relative h-full w-full bg-black">
                <video
                  key={currentDesignJob.outputUrl}
                  src={currentDesignJob.outputUrl}
                  controls
                  autoPlay
                  playsInline
                  preload="auto"
                  onError={() =>
                    setVideoPlaybackError(
                      'Browser could not decode this MP4 stream. Please try re-rendering this style.'
                    )
                  }
                  className="h-full w-full object-contain bg-black"
                />
                {videoPlaybackError && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/90 p-5 text-center text-xs text-rose-200">
                    <AlertCircle className="mb-2 h-6 w-6 text-rose-400" />
                    <p>{videoPlaybackError}</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center bg-slate-950 px-5 text-center text-slate-200">
                <Layers className="h-8 w-8 text-amber-400" />
                <p className="mt-3 text-xs font-semibold text-white">
                  {activeDesignMeta.name} Not Rendered Yet
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                  {activeDesignMeta.subtitle}
                </p>
                <div className="mt-4 flex flex-col gap-2 w-full">
                  <button
                    type="button"
                    disabled={!videoMeta || isAnyRendering}
                    onClick={() => onRenderDesign(selectedSegment, selectedDesignId)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 cursor-pointer disabled:opacity-50"
                  >
                    <Clapperboard className="h-3.5 w-3.5" />
                    <span>Render {activeDesignMeta.name}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMode('layout')}
                    className="text-[11px] font-medium text-slate-400 hover:text-white cursor-pointer"
                  >
                    Preview Layout First
                  </button>
                </div>
              </div>
            )
          ) : previewMode === 'outro' ? (
            outroPreviewUrl ? (
              <video
                src={outroPreviewUrl}
                controls
                loop
                muted
                playsInline
                className="h-full w-full object-cover bg-black"
              />
            ) : (
              <div
                className={`relative flex h-full w-full flex-col items-center justify-between overflow-hidden px-4 py-6 text-center ${
                  designClasses.lightSurface
                    ? 'bg-gradient-to-b from-white to-blue-50'
                    : 'bg-[radial-gradient(circle_at_50%_35%,#132B5E_0%,#0C1A33_54%,#060C1B_100%)]'
                }`}
              >
                {!designClasses.lightSurface && (
                  <img
                    src={OUTRO_BACKDROP_URL}
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-25"
                  />
                )}
                <div
                  className={`pointer-events-none absolute inset-2.5 rounded-2xl border ${
                    designClasses.lightSurface
                      ? 'border-[#1B439B]/20'
                      : 'border-amber-400/20'
                  }`}
                />

                <p
                  className={`relative z-10 text-[9px] font-bold tracking-[0.14em] uppercase ${
                    designClasses.lightSurface ? 'text-[#1B439B]' : 'text-amber-300'
                  }`}
                >
                  Thanks for Watching · {examCategory}
                </p>

                <div className="relative z-10 flex w-full flex-col items-center">
                  {logoPreviewUrl ? (
                    <>
                      <img
                        src={logoPreviewUrl}
                        alt={brandSettings.brandName}
                        referrerPolicy="no-referrer"
                        className="h-16 w-16 object-contain drop-shadow-md"
                      />
                      <p
                        className={`mt-3 font-[family-name:var(--font-display)] text-lg font-bold ${
                          designClasses.lightSurface ? 'text-slate-900' : 'text-white'
                        }`}
                      >
                        {brandSettings.brandName}
                      </p>
                      <p
                        className={`mt-0.5 text-[10px] ${
                          designClasses.lightSurface ? 'text-slate-600' : 'text-slate-300'
                        }`}
                      >
                        {brandSettings.brandTagline}
                      </p>
                    </>
                  ) : (
                    <div
                      className={`w-full max-w-[218px] overflow-hidden rounded-xl border p-2.5 shadow-xl ${
                        designClasses.lightSurface
                          ? 'border-slate-200 bg-white'
                          : 'border-amber-500/35 bg-[#0C1A33]'
                      }`}
                    >
                      <img
                        src={
                          designClasses.lightSurface
                            ? STELLAR_ASSETS.horizontalLight
                            : STELLAR_ASSETS.horizontalDark
                        }
                        alt={brandSettings.brandName}
                        className="w-full h-auto object-contain"
                      />
                    </div>
                  )}

                  <div
                    className={`my-4 h-[2px] w-24 bg-gradient-to-r from-transparent ${designClasses.divider} to-transparent`}
                  />

                  <div className="grid w-full grid-cols-3 gap-2">
                    <div
                      className={`flex flex-col items-center justify-center rounded-xl border py-2.5 ${
                        designClasses.lightSurface
                          ? 'border-slate-200 bg-white text-slate-900'
                          : 'border-slate-400/30 bg-white/8 text-white'
                      }`}
                    >
                      <ThumbsUp
                        className={`h-4 w-4 ${
                          designClasses.lightSurface ? 'text-[#1B439B]' : 'text-sky-400'
                        }`}
                      />
                      <span className="mt-1 text-[9px] font-extrabold tracking-wide">
                        LIKE
                      </span>
                    </div>
                    <div
                      className={`flex flex-col items-center justify-center rounded-xl border py-2.5 ${
                        designClasses.lightSurface
                          ? 'border-slate-200 bg-white text-slate-900'
                          : 'border-slate-400/30 bg-white/8 text-white'
                      }`}
                    >
                      <Share2 className="h-4 w-4 text-amber-500" />
                      <span className="mt-1 text-[9px] font-extrabold tracking-wide">
                        SHARE
                      </span>
                    </div>
                    <div className="flex flex-col items-center justify-center rounded-xl border border-red-200/50 bg-red-600 py-2.5 text-white shadow-md">
                      <Bell className="h-4 w-4" />
                      <span className="mt-1 text-[9px] font-extrabold tracking-wide">
                        SUBSCRIBE
                      </span>
                    </div>
                  </div>

                  <div
                    className="mt-3.5 w-full rounded-full px-3 py-1.5 text-[9px] font-extrabold tracking-wide"
                    style={{
                      backgroundColor: activeDesignMeta.accentHex,
                      color:
                        designClasses.lightSurface || selectedDesignId === 'crimson-alert'
                          ? '#FFFFFF'
                          : '#080D1A',
                    }}
                  >
                    DAILY {examCategory.toUpperCase()} TRICKS &amp; PYQs
                  </div>
                </div>

                <p
                  className={`relative z-10 text-[8px] font-semibold tracking-wider uppercase ${
                    designClasses.lightSurface ? 'text-slate-500' : 'text-slate-400'
                  }`}
                >
                  SSC · Banking · Railway · UP State
                </p>
              </div>
            )
          ) : (
            /* Live Synced 9:16 Reel Stage (Plays Clip Window + Synced Live Captions!) */
            <div
              className={`relative flex h-full w-full flex-col justify-between overflow-hidden ${designClasses.stageBg}`}
            >
              {videoMeta && (
                <video
                  ref={bgVideoRef}
                  src={videoMeta.url}
                  muted
                  playsInline
                  className={`pointer-events-none absolute inset-0 h-full w-full scale-150 object-cover blur-xl ${
                    designClasses.lightSurface
                      ? 'opacity-30 brightness-110'
                      : 'opacity-50 brightness-75'
                  }`}
                />
              )}

              <div
                className={`pointer-events-none absolute inset-x-0 top-0 h-36 bg-gradient-to-b ${designClasses.topScrim}`}
              />
              <div
                className={`pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t ${designClasses.botScrim}`}
              />

              {/* Top Header */}
              <div className="relative z-10 flex flex-col items-center px-3.5 pt-4 text-center">
                {brandSettings.showHeaderBanner && (
                  <>
                    <div
                      className={`inline-flex max-w-full items-center gap-1.5 border px-2.5 py-1 shadow-sm ${designClasses.badgeBox}`}
                    >
                      <img
                        src={activeBadgeLogo}
                        alt={brandSettings.brandName}
                        className="h-4 w-4 shrink-0 object-contain"
                      />
                      <span className="truncate text-[9px] font-bold tracking-wider uppercase">
                        {selectedDesignId === 'crimson-alert'
                          ? `EXAM ALERT · ${examCategory}`
                          : `${brandSettings.brandName} · ${examCategory}`}
                      </span>
                    </div>

                    <div
                      className={`mt-2 w-full ${
                        designClasses.lightSurface
                          ? 'rounded-xl border border-[#1B439B]/20 bg-white/92 px-2.5 py-2 shadow-sm'
                          : ''
                      }`}
                    >
                      <p
                        className={`font-[family-name:var(--font-display)] text-[13px] font-extrabold leading-snug line-clamp-3 ${designClasses.titleText}`}
                      >
                        {selectedSegment?.title ||
                          'SSC CGL 90% Aspirants Fail This 2-Second Trick!'}
                      </p>
                    </div>
                    <div
                      className={`mt-2 h-[2px] w-14 bg-gradient-to-r from-transparent ${designClasses.divider} to-transparent`}
                    />
                  </>
                )}
              </div>

              {/* Centered Lecture Window synced to selected frameMode */}
              <div className="relative z-10 my-auto w-full">
                <div
                  className={`h-[1.5px] w-full bg-gradient-to-r ${designClasses.frameLine}`}
                />
                <div
                  onClick={toggleLiveClipPlay}
                  className={`relative ${lectureBoxAspectClass} w-full flex items-center justify-center overflow-hidden bg-black/92 ${
                    videoMeta ? 'cursor-pointer' : ''
                  }`}
                >
                  {videoMeta ? (
                    <video
                      ref={fgVideoRef}
                      src={videoMeta.url}
                      muted={isMutedLive}
                      playsInline
                      onTimeUpdate={handleLiveTimeUpdate}
                      onEnded={() => setIsPlayingLive(false)}
                      className={lectureVideoClass}
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-1.5 px-4 text-center">
                      <img
                        src={activeBadgeLogo}
                        alt=""
                        aria-hidden="true"
                        className="h-11 w-11 object-contain opacity-75"
                      />
                      <span className="text-[10px] font-medium text-slate-400">
                        Uncropped 16:9 Class Frame
                      </span>
                    </div>
                  )}

                  {brandSettings.showWatermark && (
                    <div
                      style={{ opacity: Math.max(0.3, brandSettings.watermarkOpacity || 0.4) }}
                      className={`pointer-events-none absolute right-2 bottom-2 flex items-center gap-1 rounded-full border px-2 py-0.5 ${designClasses.watermarkBox}`}
                    >
                      <img
                        src={activeBadgeLogo}
                        alt=""
                        aria-hidden="true"
                        className="h-3.5 w-3.5 object-contain"
                      />
                      <span className="text-[8px] font-bold tracking-wide">
                        {brandSettings.brandName}
                      </span>
                    </div>
                  )}
                </div>
                <div
                  className={`h-[1.5px] w-full bg-gradient-to-r ${designClasses.frameLine}`}
                />
              </div>

              {/* Bottom Captions + Footer */}
              <div className="relative z-10 flex flex-col items-center gap-3 px-3.5 pb-4">
                {segmentShowCaptions && displayedCaption && (
                  <div
                    className={`w-full rounded-xl border px-3 py-2 text-center text-[11px] font-extrabold leading-snug shadow-[0_6px_18px_rgba(0,0,0,0.4)] ${captionStyleClass}`}
                  >
                    {displayedCaption.text}
                  </div>
                )}

                {segmentShowCaptions && !displayedCaption && !isPlayingLive && (
                  <div
                    className={`w-full rounded-xl border px-3 py-2 text-center text-[11px] font-extrabold leading-snug shadow-[0_6px_18px_rgba(0,0,0,0.4)] ${captionStyleClass}`}
                  >
                    Sirf 2 second mein accurate answer niklega!
                  </div>
                )}

                {brandSettings.showWatermark && (
                  <div className="flex items-center justify-center gap-1.5 opacity-90">
                    <img
                      src={activeBadgeLogo}
                      alt=""
                      aria-hidden="true"
                      className="h-4 w-4 object-contain"
                    />
                    <span
                      className={`text-[9px] font-semibold tracking-wide ${designClasses.footerText}`}
                    >
                      {brandSettings.brandName} · Follow for Daily Tricks
                    </span>
                  </div>
                )}
              </div>

              {/* YouTube Shorts / Reels Safe-Zone Overlay Guide */}
              {showSafeZone && (
                <div className="pointer-events-none absolute inset-0 z-20">
                  <div className="absolute inset-x-0 top-0 h-8 border-b border-dashed border-sky-400/70 bg-sky-500/12 flex items-center justify-center">
                    <span className="text-[8px] font-semibold text-sky-200 uppercase tracking-wider">
                      Status Bar Zone
                    </span>
                  </div>
                  <div className="absolute right-1.5 bottom-16 flex flex-col items-center gap-2 rounded-lg border border-dashed border-rose-400/80 bg-rose-500/15 px-1.5 py-2.5 text-[7px] font-semibold text-rose-100">
                    <span>LIKE</span>
                    <span>CMT</span>
                    <span>SHARE</span>
                  </div>
                  <div className="absolute inset-x-0 bottom-0 h-14 border-t border-dashed border-rose-400/80 bg-rose-500/15 flex items-center justify-center">
                    <span className="text-[8px] font-semibold text-rose-100 uppercase tracking-wider">
                      YouTube UI Description Safe Area
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Live Clip Transport & Timeline Scrubber inside 'Reel' mode */}
        {previewMode === 'layout' && videoMeta && selectedSegment && (
          <div className="mt-3 w-full max-w-[296px] rounded-lg border border-slate-300 bg-[#F4F7FB] px-3 py-2 dark:border-slate-800 dark:bg-slate-900/70">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={toggleLiveClipPlay}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#1B439B] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#16367D] dark:bg-amber-500 dark:text-slate-950 dark:hover:bg-amber-400 cursor-pointer"
              >
                {isPlayingLive ? (
                  <>
                    <Pause className="h-3 w-3" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3 w-3" />
                    <span>Preview Clip</span>
                  </>
                )}
              </button>

              <span className="font-mono text-[11px] text-slate-600 tabular-nums dark:text-slate-300">
                {formatSecondsToMMSS(liveElapsedSec / playbackSpeed)} /{' '}
                {formatSecondsToMMSS(durationSec / playbackSpeed)}
              </span>

              <button
                type="button"
                onClick={() => setIsMutedLive((m) => !m)}
                aria-label={isMutedLive ? 'Unmute preview' : 'Mute preview'}
                className="flex h-7 w-7 items-center justify-center rounded-md text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
              >
                {isMutedLive ? (
                  <VolumeX className="h-3.5 w-3.5" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
              </button>
            </div>

            <input
              type="range"
              min={0}
              max={Math.max(1, durationSec)}
              step={0.1}
              value={liveElapsedSec}
              onChange={(e) => handleScrubLiveTimeline(Number(e.target.value))}
              aria-label="Scrub Live Short Preview"
              className="mt-2 w-full accent-[#1B439B] dark:accent-amber-500 cursor-pointer"
            />
          </div>
        )}

        {/* Export 1080x1920 Cover Thumbnail PNG + Quick 2s Outro link */}
        {previewMode === 'layout' && selectedSegment && (
          <div className="mt-2.5 flex w-full max-w-[296px] items-center justify-between gap-2">
            <button
              type="button"
              disabled={isExportingCover}
              onClick={handleExportCoverThumbnail}
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 hover:text-[#1B439B] dark:text-slate-300 dark:hover:text-amber-400 cursor-pointer disabled:opacity-50"
            >
              {isExportingCover ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Camera className="h-3 w-3" />
              )}
              <span>Export Cover (.png)</span>
            </button>

            {brandSettings.autoGenerateLogoOutro && !outroPreviewUrl && (
              <button
                type="button"
                onClick={() => setPreviewMode('outro')}
                className="text-[11px] font-medium text-[#1B439B] hover:underline dark:text-amber-400 cursor-pointer"
              >
                Outro (2s) →
              </button>
            )}
          </div>
        )}

        {/* Rendered Outputs Quick Compare List (Play & Download any of the rendered designs!) */}
        {renderedDesignIds.length > 0 && selectedSegment && (
          <div className="mt-3.5 w-full max-w-[296px] space-y-1.5">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Rendered Options ({renderedDesignIds.length}/5 ready — click to play)
            </p>
            <div className="space-y-1">
              {REEL_DESIGNS.filter((d) => renderedDesignIds.includes(d.id)).map(
                (design) => {
                  const job = variantJobs?.[design.id];
                  if (!job?.outputUrl) return null;
                  const isPlayingThis =
                    selectedDesignId === design.id && previewMode === 'rendered';

                  return (
                    <div
                      key={design.id}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
                        isPlayingThis
                          ? 'border-emerald-600/60 bg-emerald-50 dark:border-emerald-500/40 dark:bg-emerald-950/30'
                          : 'border-slate-300 bg-[#F4F7FB] dark:border-slate-800 dark:bg-slate-900/60'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectDesign(selectedSegment, design.id);
                          setPreviewMode('rendered');
                        }}
                        className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
                      >
                        <Play
                          className={`h-3 w-3 shrink-0 ${
                            isPlayingThis
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        />
                        <span className="truncate font-semibold text-slate-800 dark:text-slate-100">
                          {design.name}
                        </span>
                        {job.outputSizeBytes && (
                          <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                            {formatBytes(job.outputSizeBytes)}
                          </span>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onDownloadRendered(selectedSegment, job.outputUrl!, design.id)
                        }
                        title={`Download ${design.name} MP4`}
                        className="inline-flex shrink-0 items-center gap-1 rounded bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500 cursor-pointer"
                      >
                        <Download className="h-3 w-3" />
                        <span>Save</span>
                      </button>
                    </div>
                  );
                }
              )}
            </div>
          </div>
        )}

        {/* Fallback Caption Scrubber when no video is uploaded */}
        {previewMode === 'layout' && !videoMeta && activeCaptions.length > 1 && (
          <div className="mt-3.5 w-full max-w-[296px]">
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>Caption line</span>
              <span className="font-mono tabular-nums">
                {safeCaptionIdx + 1} / {activeCaptions.length}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={activeCaptions.length - 1}
              value={safeCaptionIdx}
              onChange={(e) => setCaptionIndex(Number(e.target.value))}
              aria-label="Preview Caption Line"
              className="mt-1 w-full accent-[#1B439B] dark:accent-amber-500 cursor-pointer"
            />
          </div>
        )}

        {/* Primary Download Button for currently active rendered design */}
        {hasSelectedRendered && selectedSegment && currentDesignJob?.outputUrl && (
          <div className="mt-3.5 w-full max-w-[296px]">
            <button
              type="button"
              onClick={() =>
                onDownloadRendered(
                  selectedSegment,
                  currentDesignJob.outputUrl!,
                  selectedDesignId
                )
              }
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 transition-colors cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>
                Download {activeDesignMeta.name} MP4
                {currentDesignJob.outputSizeBytes
                  ? ` (${formatBytes(currentDesignJob.outputSizeBytes)})`
                  : ''}
              </span>
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
