import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Captions,
  Check,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  Copy,
  Download,
  FileText,
  Layers,
  Loader2,
  Maximize2,
  Music,
  Play,
  Plus,
  RefreshCw,
  Trash2,
  Wand2,
} from 'lucide-react';
import {
  FRAME_MODES,
  REEL_DESIGNS,
  SPEED_PRESETS,
  type CaptionLine,
  type PlaybackSpeed,
  type ReelDesignId,
  type RenderJobState,
  type VideoFrameMode,
  type ViralShortSegment,
} from '../types/studio';
import {
  buildSRTContent,
  formatBytes,
  getClipDurationSeconds,
  rescaleCaptionsToDuration,
} from '../utils/timecode';

interface ShortSegmentCardProps {
  index: number;
  segment: ViralShortSegment;
  isSelected: boolean;
  hasVideo: boolean;
  videoDurationSec?: number;
  variantJobs?: Partial<Record<ReelDesignId, RenderJobState>>;
  batchStatus?: string | null;
  isAnyRendering: boolean;
  isRestructuringCaptions: boolean;
  restructureStatus?: string;
  restructureError?: string | null;
  isPolishingHook?: boolean;
  hookAlternatives?: string[];
  hookError?: string | null;
  hasBgMusicUploaded?: boolean;
  globalShowCaptions?: boolean;
  onOpenAudioSettings?: () => void;
  onSelect: () => void;
  onSeekVideo: (seconds: number, playbackSpeed: number) => void;
  onMarkFromVideo: (field: 'startTime' | 'endTime') => void;
  onUpdateSegment: (updated: ViralShortSegment) => void;
  onDeleteSegment: () => void;
  onRestructureCaptions: () => void;
  onPolishHook: () => void;
  onRenderShort: (designId: ReelDesignId) => void;
  onRenderAllDesigns: () => void;
  onDownloadRendered: (outputUrl: string, designId: ReelDesignId) => void;
}

export function ShortSegmentCard({
  index,
  segment,
  isSelected,
  hasVideo,
  videoDurationSec,
  variantJobs,
  batchStatus,
  isAnyRendering,
  isRestructuringCaptions,
  restructureStatus,
  restructureError,
  isPolishingHook = false,
  hookAlternatives,
  hookError,
  hasBgMusicUploaded = false,
  globalShowCaptions = true,
  onOpenAudioSettings,
  onSelect,
  onSeekVideo,
  onMarkFromVideo,
  onUpdateSegment,
  onDeleteSegment,
  onRestructureCaptions,
  onPolishHook,
  onRenderShort,
  onRenderAllDesigns,
  onDownloadRendered,
}: ShortSegmentCardProps) {
  const [captionsExpanded, setCaptionsExpanded] = useState(index === 0);
  const [metaExpanded, setMetaExpanded] = useState(false);
  const [copiedKind, setCopiedKind] = useState<'yt' | 'tg' | 'full' | null>(null);

  const lastSyncedRangeRef = useRef(`${segment.startTime}|${segment.endTime}`);
  const [timeRangeModified, setTimeRangeModified] = useState(false);

  const wasRestructuringRef = useRef(false);
  useEffect(() => {
    if (wasRestructuringRef.current && !isRestructuringCaptions && !restructureError) {
      lastSyncedRangeRef.current = `${segment.startTime}|${segment.endTime}`;
      setTimeRangeModified(false);
      setCaptionsExpanded(true);
    }
    wasRestructuringRef.current = isRestructuringCaptions;
  }, [isRestructuringCaptions, restructureError, segment.startTime, segment.endTime]);

  const speed: PlaybackSpeed = segment.playbackSpeed || 1;
  const captionOffsetSec = Number(segment.captionOffsetSec) || 0;
  const showCaptionsOnVideo =
    segment.showCaptions !== undefined ? segment.showCaptions : globalShowCaptions;
  const selectedDesignId: ReelDesignId = segment.designId || 'stellar-classic';
  const frameMode: VideoFrameMode = segment.frameMode || 'fit-16-9';
  const activeDesign =
    REEL_DESIGNS.find((d) => d.id === selectedDesignId) || REEL_DESIGNS[0];

  const activeVariantJob = variantJobs?.[selectedDesignId];
  const activeRenderingJob = Object.values(variantJobs || {}).find(
    (j) =>
      j &&
      j.stage !== 'idle' &&
      j.stage !== 'completed' &&
      j.stage !== 'error'
  );
  const activeErrorJob =
    activeVariantJob?.stage === 'error'
      ? activeVariantJob
      : Object.values(variantJobs || {}).find((j) => j?.stage === 'error');

  const renderedCount = REEL_DESIGNS.filter(
    (d) =>
      variantJobs?.[d.id]?.stage === 'completed' &&
      Boolean(variantJobs[d.id]?.outputUrl)
  ).length;

  const { startSec, durationSec } = getClipDurationSeconds(
    segment.startTime,
    segment.endTime,
    videoDurationSec
  );

  const finalOutputDurationSec = Math.max(1, Math.round(durationSec / speed));
  const isRenderingThis = Boolean(activeRenderingJob);
  const isSelectedDesignCompleted =
    activeVariantJob?.stage === 'completed' && Boolean(activeVariantJob.outputUrl);

  const handleTimeChange = (field: 'startTime' | 'endTime', value: string) => {
    const nextStart = field === 'startTime' ? value : segment.startTime;
    const nextEnd = field === 'endTime' ? value : segment.endTime;
    onUpdateSegment({ ...segment, [field]: value });
    setTimeRangeModified(`${nextStart}|${nextEnd}` !== lastSyncedRangeRef.current);
  };

  const handleAutoFitTimings = () => {
    const fitted = rescaleCaptionsToDuration(segment.captions, durationSec);
    onUpdateSegment({ ...segment, captions: fitted });
    lastSyncedRangeRef.current = `${segment.startTime}|${segment.endTime}`;
    setTimeRangeModified(false);
    setCaptionsExpanded(true);
  };

  const telegramPostText =
    segment.telegramPost !== undefined
      ? segment.telegramPost
      : `🔥 ${segment.title}\n\n✅ Key Takeaway: ${
          segment.hookRationale || 'Must-know exam trick for quick revision.'
        }\n\n📺 Full class link below 👇`;

  const copyTextWithFeedback = async (
    text: string,
    kind: 'yt' | 'tg' | 'full'
  ) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedKind(kind);
    setTimeout(() => {
      setCopiedKind((prev) => (prev === kind ? null : prev));
    }, 2000);
  };

  const buildYouTubePack = () => {
    const hashLine = segment.hashtags.join(' ');
    return `${segment.title}\n\n${segment.youtubeDescription}\n\n${hashLine}`.trim();
  };

  const handleCopyYT = () => copyTextWithFeedback(buildYouTubePack(), 'yt');
  const handleCopyTelegram = () =>
    copyTextWithFeedback(telegramPostText.trim(), 'tg');
  const handleCopyFullPack = () => {
    const full = `📺 YOUTUBE SHORTS\n${buildYouTubePack()}\n\n──────────────\n📢 TELEGRAM CHANNEL POST\n${telegramPostText.trim()}`;
    copyTextWithFeedback(full, 'full');
  };

  const handleNudgeCaptionOffset = (delta: number) => {
    const next = Math.max(
      -2,
      Math.min(2, Math.round((captionOffsetSec + delta) * 10) / 10)
    );
    onUpdateSegment({ ...segment, captionOffsetSec: next });
  };

  const handleDownloadSRT = () => {
    const srt = buildSRTContent(segment.captions, speed, captionOffsetSec);
    const blob = new Blob([srt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `class2shorts_${String(index + 1).padStart(2, '0')}_${speed}x_captions.srt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const updateCaption = (capId: string, patch: Partial<CaptionLine>) => {
    const nextCaptions = segment.captions.map((c) =>
      c.id === capId ? { ...c, ...patch } : c
    );
    onUpdateSegment({ ...segment, captions: nextCaptions });
  };

  const addCaptionLine = () => {
    const last = segment.captions[segment.captions.length - 1];
    const nextStart = last ? Number(last.endOffsetSec.toFixed(1)) : 0;
    const nextEnd = Number(Math.min(durationSec, nextStart + 3).toFixed(1));
    const newLine: CaptionLine = {
      id: `cap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      startOffsetSec: nextStart,
      endOffsetSec: Math.max(nextStart + 1, nextEnd),
      text: 'New subtitle line...',
    };
    onUpdateSegment({
      ...segment,
      captions: [...segment.captions, newLine],
    });
    setCaptionsExpanded(true);
  };

  const removeCaptionLine = (capId: string) => {
    onUpdateSegment({
      ...segment,
      captions: segment.captions.filter((c) => c.id !== capId),
    });
  };

  return (
    <article
      onClick={onSelect}
      className={`rounded-xl border bg-white/95 p-5 backdrop-blur-[2px] transition-all dark:bg-[#111827]/90 ${
        isSelected
          ? 'border-[#1B439B] ring-1 ring-[#1B439B]/20 shadow-[0_4px_14px_rgba(27,67,155,0.10)] dark:border-amber-400/70 dark:ring-amber-400/15 dark:shadow-none'
          : 'border-slate-300/95 shadow-[0_2px_8px_rgba(15,23,42,0.05)] hover:border-slate-400 dark:border-slate-800 dark:shadow-none dark:hover:border-slate-700'
      }`}
    >
      {/* Top Header: Index + Title + AI Hook Ideas + Play/Delete */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <span className="font-mono font-semibold text-slate-800 dark:text-amber-400 tabular-nums">
              {String(index + 1).padStart(2, '0')}
            </span>
            <span aria-hidden="true">·</span>
            <span>{segment.categoryTag}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {speed === 1
                ? `${Math.round(durationSec)}s`
                : `${finalOutputDurationSec}s @ ${speed}×`}
            </span>
            {renderedCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                  {renderedCount}/5 rendered
                </span>
              </>
            )}
          </div>

          <input
            id={`title-${segment.id}`}
            type="text"
            aria-label="Short title"
            value={segment.title}
            onChange={(e) =>
              onUpdateSegment({ ...segment, title: e.target.value })
            }
            className="mt-1.5 w-full rounded-md border border-transparent bg-transparent px-1.5 py-1 -mx-1.5 font-[family-name:var(--font-display)] text-[16px] font-semibold text-slate-900 hover:border-slate-300 focus:border-[#1B439B] focus:bg-[#F8FAFC] focus:outline-none dark:text-white dark:hover:border-slate-700 dark:focus:border-sky-500 dark:focus:bg-[#0B111E]"
          />
        </div>

        <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
          <button
            type="button"
            disabled={isPolishingHook}
            onClick={(e) => {
              e.stopPropagation();
              onSelect();
              onPolishHook();
            }}
            title="Generate 3 viral Hinglish hook alternatives with AI"
            className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-300 bg-[#F8FAFC] px-2.5 text-xs font-medium text-slate-700 hover:border-[#1B439B] hover:bg-white hover:text-[#1B439B] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-amber-400 dark:hover:text-amber-400 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            {isPolishingHook ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Wand2 className="h-3 w-3" />
            )}
            <span>Hooks</span>
          </button>

          {hasVideo && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelect();
                onSeekVideo(startSec, speed);
              }}
              title={`Preview at ${speed}×`}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-300 bg-[#F8FAFC] px-2.5 text-xs font-medium text-slate-700 hover:border-slate-400 hover:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Play className="h-3 w-3" />
              <span>Play</span>
            </button>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDeleteSegment();
            }}
            aria-label={`Remove Short ${index + 1}`}
            className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-rose-600 dark:hover:bg-slate-800 dark:hover:text-rose-400 transition-colors cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Clickable AI Hook Suggestions (if generated) */}
      {hookError && (
        <div
          role="alert"
          className="mt-2.5 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-400" />
          <span>{hookError}</span>
        </div>
      )}

      {hookAlternatives && hookAlternatives.length > 0 && (
        <div className="mt-2.5 rounded-lg border border-slate-300 bg-[#F4F7FB] p-2.5 dark:border-slate-800 dark:bg-[#0B111E]">
          <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
            Click a viral hook to apply:
          </p>
          <div className="mt-1.5 flex flex-col gap-1">
            {hookAlternatives.map((hook, hIdx) => (
              <button
                key={hIdx}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onUpdateSegment({ ...segment, title: hook });
                }}
                className={`rounded-md border px-2.5 py-1.5 text-left text-xs font-medium transition-colors cursor-pointer ${
                  segment.title === hook
                    ? 'border-[#1B439B] bg-[#1B439B]/10 text-[#1B439B] dark:border-amber-400 dark:bg-amber-500/15 dark:text-amber-300'
                    : 'border-slate-300/90 bg-white text-slate-700 hover:border-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-700'
                }`}
              >
                {hook}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Compact Timeline, Mark In/Out, Speed & AI Sync Row */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/90 pt-3.5 dark:border-slate-800/80">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1">
            {hasVideo && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onMarkFromVideo('startTime');
                  setTimeRangeModified(true);
                }}
                title="Set Start Time from current video playhead"
                className="rounded border border-slate-300 bg-[#F8FAFC] px-1.5 py-1 text-[10px] font-semibold text-slate-700 hover:border-[#1B439B] hover:bg-white hover:text-[#1B439B] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-amber-400 dark:hover:text-amber-400 cursor-pointer"
              >
                In
              </button>
            )}
            <input
              id={`start-${segment.id}`}
              type="text"
              aria-label="Start time"
              value={segment.startTime}
              onChange={(e) => handleTimeChange('startTime', e.target.value)}
              className="w-[68px] rounded-md border border-slate-300 bg-[#F8FAFC] px-2 py-1 text-center font-mono text-xs tabular-nums text-slate-900 focus:border-[#1B439B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B439B]/15 dark:border-slate-700 dark:bg-[#0B111E] dark:text-slate-100 dark:focus:border-amber-400 dark:focus:bg-[#0F172A] dark:focus:ring-amber-400/20"
            />
            <span className="text-xs text-slate-400">–</span>
            <input
              id={`end-${segment.id}`}
              type="text"
              aria-label="End time"
              value={segment.endTime}
              onChange={(e) => handleTimeChange('endTime', e.target.value)}
              className="w-[68px] rounded-md border border-slate-300 bg-[#F8FAFC] px-2 py-1 text-center font-mono text-xs tabular-nums text-slate-900 focus:border-[#1B439B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B439B]/15 dark:border-slate-700 dark:bg-[#0B111E] dark:text-slate-100 dark:focus:border-amber-400 dark:focus:bg-[#0F172A] dark:focus:ring-amber-400/20"
            />
            {hasVideo && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onMarkFromVideo('endTime');
                  setTimeRangeModified(true);
                }}
                title="Set End Time from current video playhead"
                className="rounded border border-slate-300 bg-[#F8FAFC] px-1.5 py-1 text-[10px] font-semibold text-slate-700 hover:border-[#1B439B] hover:bg-white hover:text-[#1B439B] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-amber-400 dark:hover:text-amber-400 cursor-pointer"
              >
                Out
              </button>
            )}
          </div>

          <div
            role="radiogroup"
            aria-label="Playback Speed"
            className="inline-flex items-center gap-0.5 rounded-md border border-slate-200/90 bg-[#EDF2F7] p-0.5 dark:border-slate-800 dark:bg-slate-900"
          >
            {SPEED_PRESETS.map((preset) => {
              const active = speed === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={(e) => {
                    e.stopPropagation();
                    onUpdateSegment({ ...segment, playbackSpeed: preset });
                  }}
                  className={`rounded px-2 py-1 font-mono text-[11px] font-semibold tabular-nums transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'border border-slate-300/80 bg-white text-[#1B439B] shadow-2xs dark:border-slate-700 dark:bg-slate-800 dark:text-amber-400 dark:shadow-none'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {preset}×
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          disabled={isRestructuringCaptions}
          onClick={(e) => {
            e.stopPropagation();
            onSelect();
            onRestructureCaptions();
          }}
          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
            timeRangeModified
              ? 'border-amber-500 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:border-amber-400 dark:bg-amber-500/20 dark:text-amber-300 dark:hover:bg-amber-500/30'
              : 'border-slate-300 bg-[#F8FAFC] text-slate-700 hover:border-slate-400 hover:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          {isRestructuringCaptions ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>{restructureStatus || 'Syncing...'}</span>
            </>
          ) : (
            <>
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{timeRangeModified ? 'Re-Sync New Range' : 'Sync Captions'}</span>
            </>
          )}
        </button>
      </div>

      {restructureError && (
        <div
          role="alert"
          className="mt-2.5 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-400" />
          <span>{restructureError}</span>
        </div>
      )}

      {/* 5 Reel Design Styles + Lecture Board Framing */}
      <div className="mt-3.5 border-t border-slate-200/90 pt-3 space-y-3 dark:border-slate-800/80">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-400">
              Reel Design Style
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {activeDesign.subtitle}
            </span>
          </div>

          <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-5">
            {REEL_DESIGNS.map((design) => {
              const job = variantJobs?.[design.id];
              const isRendered = job?.stage === 'completed' && Boolean(job.outputUrl);
              const isActive = selectedDesignId === design.id;

              return (
                <button
                  key={design.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect();
                    onUpdateSegment({ ...segment, designId: design.id });
                  }}
                  className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-left text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'border-[#1B439B] bg-[#1B439B]/10 text-[#1B439B] shadow-2xs dark:border-amber-400 dark:bg-amber-500/12 dark:text-amber-300'
                      : 'border-slate-300/90 bg-[#F4F7FB] text-slate-700 hover:border-slate-400 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/15"
                    style={{
                      background: `linear-gradient(135deg, ${design.swatchHex} 50%, ${design.accentHex} 50%)`,
                    }}
                  />
                  <span className="truncate flex-1">{design.name}</span>
                  {isRendered && (
                    <Check className="h-3 w-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Board Framing Mode */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-400">
            <Maximize2 className="h-3 w-3 text-slate-400" />
            <span>Board Framing</span>
          </span>
          <div className="inline-flex items-center gap-0.5 rounded-md border border-slate-200/90 bg-[#EDF2F7] p-0.5 dark:border-slate-800 dark:bg-slate-900">
            {FRAME_MODES.map((fm) => {
              const active = frameMode === fm.id;
              return (
                <button
                  key={fm.id}
                  type="button"
                  title={fm.description}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect();
                    onUpdateSegment({ ...segment, frameMode: fm.id });
                  }}
                  className={`rounded px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'border border-slate-300/80 bg-white text-[#1B439B] shadow-2xs dark:border-slate-700 dark:bg-slate-800 dark:text-amber-400 dark:shadow-none'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {fm.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Collapsible Captions */}
      <div className="mt-3.5 border-t border-slate-200/90 pt-3 dark:border-slate-800/80">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setCaptionsExpanded((prev) => !prev);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white transition-colors cursor-pointer"
          >
            {captionsExpanded ? (
              <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            )}
            <span>Captions ({segment.captions.length})</span>
            {!showCaptionsOnVideo && (
              <span className="rounded border border-amber-400/50 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300">
                Hidden · Header Only
              </span>
            )}
          </button>

          <div className="flex items-center gap-3 text-xs">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                addCaptionLine();
              }}
              className="inline-flex items-center gap-1 font-medium text-slate-500 hover:text-[#1B439B] dark:text-slate-400 dark:hover:text-sky-400 transition-colors cursor-pointer"
            >
              <Plus className="h-3 w-3" />
              <span>Add</span>
            </button>
            {segment.captions.length > 0 && (
              <>
                <button
                  type="button"
                  disabled={isRestructuringCaptions}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleAutoFitTimings();
                  }}
                  className="font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer"
                >
                  Fit
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onUpdateSegment({ ...segment, captions: [] });
                  }}
                  title="Remove all subtitle lines from this clip"
                  className="font-medium text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 transition-colors cursor-pointer"
                >
                  Clear
                </button>
              </>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleDownloadSRT();
              }}
              className="inline-flex items-center gap-1 font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer"
            >
              <FileText className="h-3 w-3" />
              <span>.SRT</span>
            </button>
          </div>
        </div>

        {captionsExpanded && (
          <div className="mt-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2 rounded-md border border-slate-200/90 bg-[#F4F7FB] px-2.5 py-1.5 dark:border-slate-800 dark:bg-slate-900/70">
              <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Timing Offset
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleNudgeCaptionOffset(-0.1);
                  }}
                  className="rounded border border-slate-300 bg-white px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  −0.1s
                </button>
                <span
                  className={`min-w-[44px] text-center font-mono text-[11px] font-semibold tabular-nums ${
                    captionOffsetSec !== 0
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {captionOffsetSec > 0
                    ? `+${captionOffsetSec.toFixed(1)}s`
                    : `${captionOffsetSec.toFixed(1)}s`}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleNudgeCaptionOffset(0.1);
                  }}
                  className="rounded border border-slate-300 bg-white px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  +0.1s
                </button>
                {captionOffsetSec !== 0 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onUpdateSegment({ ...segment, captionOffsetSec: 0 });
                    }}
                    className="ml-1 text-[11px] font-medium text-[#1B439B] hover:underline dark:text-sky-400 cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
              {segment.captions.map((cap) => (
                <div
                  key={cap.id}
                  className="grid grid-cols-[56px_56px_1fr_24px] items-center gap-1.5"
                >
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    aria-label="Caption start second"
                    value={cap.startOffsetSec}
                    onChange={(e) =>
                      updateCaption(cap.id, {
                        startOffsetSec: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="rounded border border-slate-300 bg-[#F8FAFC] px-1.5 py-1 text-center font-mono text-[11px] tabular-nums text-slate-800 focus:border-[#1B439B] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#0B111E] dark:text-slate-200 dark:focus:border-amber-400 dark:focus:bg-[#0F172A]"
                  />
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    aria-label="Caption end second"
                    value={cap.endOffsetSec}
                    onChange={(e) =>
                      updateCaption(cap.id, {
                        endOffsetSec: Math.max(0.1, Number(e.target.value) || 0.5),
                      })
                    }
                    className="rounded border border-slate-300 bg-[#F8FAFC] px-1.5 py-1 text-center font-mono text-[11px] tabular-nums text-slate-800 focus:border-[#1B439B] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#0B111E] dark:text-slate-200 dark:focus:border-amber-400 dark:focus:bg-[#0F172A]"
                  />
                  <input
                    type="text"
                    aria-label="Caption text"
                    value={cap.text}
                    onChange={(e) =>
                      updateCaption(cap.id, { text: e.target.value })
                    }
                    className="rounded border border-slate-300 bg-[#F8FAFC] px-2 py-1 text-xs text-slate-900 focus:border-[#1B439B] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#0B111E] dark:text-slate-100 dark:focus:border-amber-400 dark:focus:bg-[#0F172A]"
                  />
                  <button
                    type="button"
                    onClick={() => removeCaptionLine(cap.id)}
                    aria-label="Delete caption line"
                    className="flex h-6 w-6 items-center justify-center rounded text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
              {segment.captions.length === 0 && (
                <p className="py-1.5 text-xs text-slate-500">
                  No captions yet. Click Sync Captions or Add.
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 1-Click YouTube & Telegram Caption Pack */}
      <div className="mt-3 border-t border-slate-200/90 pt-3 dark:border-slate-800/80">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setMetaExpanded((prev) => !prev);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white transition-colors cursor-pointer"
          >
            {metaExpanded ? (
              <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            )}
            <span>Caption Pack (YT &amp; Telegram)</span>
          </button>

          <div className="flex flex-wrap items-center gap-1.5">
            {copiedKind && (
              <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                <Check className="h-3 w-3" />
                <span>Copied!</span>
              </span>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleCopyYT();
              }}
              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-[#F8FAFC] px-2 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#1B439B] hover:bg-white hover:text-[#1B439B] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-amber-400 dark:hover:text-amber-300 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Copy className="h-3 w-3" />
              <span>Copy YT Title &amp; Tags</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleCopyTelegram();
              }}
              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-[#F8FAFC] px-2 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#1B439B] hover:bg-white hover:text-[#1B439B] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-amber-400 dark:hover:text-amber-300 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Copy className="h-3 w-3" />
              <span>Copy Telegram Post</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleCopyFullPack();
              }}
              className="inline-flex items-center gap-1 rounded border border-[#1B439B]/40 bg-[#1B439B]/8 px-2 py-1 text-[11px] font-semibold text-[#1B439B] hover:bg-[#1B439B]/15 dark:border-amber-400/40 dark:bg-amber-500/12 dark:text-amber-300 dark:hover:bg-amber-500/20 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Copy className="h-3 w-3" />
              <span>Copy Full Pack</span>
            </button>
          </div>
        </div>

        {metaExpanded && (
          <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                YouTube Description &amp; Tags
              </label>
              <textarea
                rows={3}
                value={segment.youtubeDescription}
                onChange={(e) =>
                  onUpdateSegment({
                    ...segment,
                    youtubeDescription: e.target.value,
                  })
                }
                className="w-full rounded-md border border-slate-300 bg-[#F8FAFC] px-2.5 py-2 text-xs leading-relaxed text-slate-800 focus:border-[#1B439B] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#0B111E] dark:text-slate-300 dark:focus:border-amber-400 dark:focus:bg-[#0F172A]"
              />
              <p className="text-[11px] font-medium text-[#1B439B] dark:text-sky-400">
                {segment.hashtags.join('  ')}
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                Telegram Channel Post
              </label>
              <textarea
                rows={3}
                value={telegramPostText}
                onChange={(e) =>
                  onUpdateSegment({
                    ...segment,
                    telegramPost: e.target.value,
                  })
                }
                className="w-full rounded-md border border-slate-300 bg-[#F8FAFC] px-2.5 py-2 text-xs leading-relaxed text-slate-800 focus:border-[#1B439B] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#0B111E] dark:text-slate-300 dark:focus:border-amber-400 dark:focus:bg-[#0F172A]"
              />
            </div>
          </div>
        )}
      </div>

      {/* Render Action Footer + 1-Click Bottom Captions & Background Music Toggles */}
      <div className="mt-3.5 border-t border-slate-200/90 pt-3.5 dark:border-slate-800/80">
        <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {/* 1-Click Show/Hide Bottom Captions Switch (Keep Header Only) */}
          <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/90 bg-[#F4F7FB] px-3 py-2 dark:border-slate-800 dark:bg-[#0B111E]">
            <div className="flex items-center gap-2 min-w-0">
              <Captions className="h-3.5 w-3.5 shrink-0 text-[#1B439B] dark:text-amber-400" />
              <div className="min-w-0">
                <span className="block truncate text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Bottom Captions
                </span>
                <span className="block truncate text-[10px] text-slate-500 dark:text-slate-400">
                  {showCaptionsOnVideo ? 'Shown on video' : 'Hidden (Header only)'}
                </span>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={showCaptionsOnVideo}
              aria-label="Toggle Bottom Captions on Reel"
              onClick={(e) => {
                e.stopPropagation();
                onSelect();
                onUpdateSegment({
                  ...segment,
                  showCaptions: !showCaptionsOnVideo,
                });
              }}
              className="inline-flex items-center gap-2 shrink-0 cursor-pointer"
            >
              <span
                className={`font-mono text-[11px] font-bold ${
                  showCaptionsOnVideo
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {showCaptionsOnVideo ? 'ON' : 'OFF'}
              </span>
              <span
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                  showCaptionsOnVideo
                    ? 'bg-[#1B439B] dark:bg-amber-500'
                    : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                    showCaptionsOnVideo ? 'translate-x-[18px]' : 'translate-x-[3px]'
                  }`}
                />
              </span>
            </button>
          </div>

          {/* 1-Click Include Background Music Switch */}
          <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/90 bg-[#F4F7FB] px-3 py-2 dark:border-slate-800 dark:bg-[#0B111E]">
            <div className="flex items-center gap-2 min-w-0">
              <Music className="h-3.5 w-3.5 shrink-0 text-[#1B439B] dark:text-amber-400" />
              <div className="min-w-0">
                <span className="block truncate text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Background Music
                </span>
                {!hasBgMusicUploaded && onOpenAudioSettings ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenAudioSettings();
                    }}
                    className="block truncate text-[10px] font-medium text-[#1B439B] hover:underline dark:text-sky-400 cursor-pointer"
                  >
                    Upload track
                  </button>
                ) : (
                  <span className="block truncate text-[10px] text-slate-500 dark:text-slate-400">
                    {segment.includeBgMusic ? 'Mixed under voice' : 'Original voice only'}
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={Boolean(segment.includeBgMusic)}
              aria-label="Include Background Music"
              onClick={(e) => {
                e.stopPropagation();
                onUpdateSegment({
                  ...segment,
                  includeBgMusic: !segment.includeBgMusic,
                });
              }}
              className="inline-flex items-center gap-2 shrink-0 cursor-pointer"
            >
              <span
                className={`font-mono text-[11px] font-bold ${
                  segment.includeBgMusic
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {segment.includeBgMusic ? 'ON' : 'OFF'}
              </span>
              <span
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                  segment.includeBgMusic
                    ? 'bg-[#1B439B] dark:bg-amber-500'
                    : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                    segment.includeBgMusic ? 'translate-x-[18px]' : 'translate-x-[3px]'
                  }`}
                />
              </span>
            </button>
          </div>
        </div>

        {isRenderingThis && activeRenderingJob && (
          <div className="mb-3 space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300 truncate">
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#1B439B] dark:text-amber-400" />
                <span className="truncate">
                  {batchStatus ? `${batchStatus} · ` : ''}
                  {activeRenderingJob.message}
                </span>
              </span>
              <span className="font-mono font-semibold tabular-nums text-slate-700 dark:text-amber-400 shrink-0">
                {activeRenderingJob.progress}%
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-[#1B439B] dark:bg-amber-500 transition-all duration-200"
                style={{ width: `${Math.max(4, activeRenderingJob.progress)}%` }}
              />
            </div>
          </div>
        )}

        {activeErrorJob?.error && !isRenderingThis && (
          <div className="mb-3 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-200">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-400" />
            <span>{activeErrorJob.error}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!hasVideo || isAnyRendering || isRestructuringCaptions}
              onClick={(e) => {
                e.stopPropagation();
                onSelect();
                onRenderShort(selectedDesignId);
              }}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1B439B] px-3.5 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-[#16367D] dark:bg-amber-500 dark:text-slate-950 dark:hover:bg-amber-400 transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed disabled:opacity-45"
            >
              {isRenderingThis ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Rendering...</span>
                </>
              ) : (
                <>
                  <Clapperboard className="h-3.5 w-3.5" />
                  <span>
                    {isSelectedDesignCompleted
                      ? `Re-Render ${activeDesign.name}`
                      : `Render ${activeDesign.name}`}
                    {speed !== 1 ? ` (${speed}×)` : ''}
                  </span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={!hasVideo || isAnyRendering || isRestructuringCaptions}
              onClick={(e) => {
                e.stopPropagation();
                onSelect();
                onRenderAllDesigns();
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-slate-700 hover:border-slate-400 hover:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Render All 5 Designs</span>
            </button>
          </div>

          {isSelectedDesignCompleted && activeVariantJob?.outputUrl && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDownloadRendered(activeVariantJob.outputUrl!, selectedDesignId);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>
                Download MP4
                {activeVariantJob.outputSizeBytes
                  ? ` · ${formatBytes(activeVariantJob.outputSizeBytes)}`
                  : ''}
              </span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
