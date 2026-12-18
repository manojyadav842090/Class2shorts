import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  CloudDownload,
  FileVideo,
  Link2,
  Loader2,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  EXAM_CATEGORIES,
  type ExamCategory,
  type VideoMetadata,
} from '../types/studio';
import { formatBytes, formatSecondsToMMSS } from '../utils/timecode';
import type { DriveImportProgress } from '../utils/driveImport';

interface ClassUploadPanelProps {
  videoMeta: VideoMetadata | null;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  examCategory: ExamCategory;
  transcript: string;
  driveUrl: string;
  isImportingDrive: boolean;
  driveProgress: DriveImportProgress | null;
  driveError: string | null;
  isAnalyzing: boolean;
  analysisStatus: string;
  analysisError: string | null;
  isGeneratingSample: boolean;
  onSelectVideoFile: (file: File) => void;
  onClearVideo: () => void;
  onChangeDriveUrl: (url: string) => void;
  onImportFromDrive: () => void;
  onChangeExamCategory: (category: ExamCategory) => void;
  onChangeTranscript: (value: string) => void;
  onAnalyzeClass: () => void;
  onGenerateSampleClass: () => void;
  onCreateClipAtPlayhead?: () => void;
}

const COMPACT_EXAM_LABELS: Record<ExamCategory, string> = {
  SSC: 'SSC',
  'Banking & Insurance': 'Banking',
  Railway: 'Railway',
  'UP State Exams': 'UP State',
};

export function ClassUploadPanel({
  videoMeta,
  videoRef,
  examCategory,
  transcript,
  driveUrl,
  isImportingDrive,
  driveProgress,
  driveError,
  isAnalyzing,
  analysisStatus,
  analysisError,
  isGeneratingSample,
  onSelectVideoFile,
  onClearVideo,
  onChangeDriveUrl,
  onImportFromDrive,
  onChangeExamCategory,
  onChangeTranscript,
  onAnalyzeClass,
  onGenerateSampleClass,
  onCreateClipAtPlayhead,
}: ClassUploadPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [sourceMode, setSourceMode] = useState<'local' | 'drive'>('local');
  const [showTranscript, setShowTranscript] = useState(false);

  useEffect(() => {
    if (transcript.trim().length > 0) {
      setShowTranscript(true);
    }
  }, [transcript]);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onSelectVideoFile(file);
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onSelectVideoFile(file);
    }
    e.target.value = '';
  };

  return (
    <section
      id="studio-top"
      className="rounded-xl border border-slate-300/95 bg-white/95 p-5 shadow-[0_2px_8px_rgba(15,23,42,0.06)] backdrop-blur-[2px] dark:border-slate-800 dark:bg-[#111827]/88 dark:shadow-none"
    >
      <div className="flex items-center justify-between gap-3 border-b border-slate-200/80 pb-3 dark:border-slate-800/80">
        <h2 className="text-[15px] font-semibold text-slate-900 dark:text-white">
          Source Lecture
        </h2>
        {!videoMeta && (
          <button
            type="button"
            onClick={onGenerateSampleClass}
            disabled={isGeneratingSample || isAnalyzing || isImportingDrive}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1B439B] hover:underline dark:text-sky-400 cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            {isGeneratingSample && <Loader2 className="h-3 w-3 animate-spin" />}
            <span>{isGeneratingSample ? 'Creating sample...' : 'Try sample class'}</span>
          </button>
        )}
      </div>

      {/* Video Upload or Google Drive Link */}
      <div className="mt-4">
        <input
          ref={fileInputRef}
          type="file"
          accept="video/mp4,video/x-matroska,video/webm,video/quicktime,.mp4,.mkv,.webm,.mov"
          onChange={handleFileInput}
          className="hidden"
        />

        {!videoMeta ? (
          <div className="space-y-3">
            <div
              role="tablist"
              aria-label="Video Source"
              className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200/90 bg-[#EDF2F7] p-1 dark:border-slate-800 dark:bg-slate-900"
            >
              <button
                type="button"
                role="tab"
                aria-selected={sourceMode === 'local'}
                onClick={() => setSourceMode('local')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  sourceMode === 'local'
                    ? 'border border-slate-300/80 bg-white text-slate-900 shadow-2xs dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:shadow-none'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Upload File</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={sourceMode === 'drive'}
                onClick={() => setSourceMode('drive')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  sourceMode === 'drive'
                    ? 'border border-slate-300/80 bg-white text-slate-900 shadow-2xs dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:shadow-none'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Link2 className="h-3.5 w-3.5" />
                <span>Google Drive</span>
              </button>
            </div>

            {sourceMode === 'local' ? (
              <div
                role="button"
                tabIndex={0}
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`flex flex-col items-center justify-center rounded-lg border-2 border-dashed px-5 py-8 text-center transition-colors cursor-pointer ${
                  isDragging
                    ? 'border-[#1B439B] bg-blue-50/70 dark:border-amber-400 dark:bg-amber-500/5'
                    : 'border-slate-300 bg-[#F4F7FB] hover:border-[#1B439B]/60 hover:bg-[#EDF2F7] dark:border-slate-700 dark:bg-slate-900/50 dark:hover:border-slate-600'
                }`}
              >
                <Upload className="h-5 w-5 text-[#1B439B] dark:text-slate-400" />
                <p className="mt-2.5 text-sm font-medium text-slate-800 dark:text-slate-200">
                  Drop class video or click to browse
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  MP4, MKV, MOV, WebM
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 rounded-lg border border-slate-300 bg-[#F4F7FB] p-3.5 dark:border-slate-800 dark:bg-slate-900/50">
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    id="drive-link-input"
                    type="url"
                    value={driveUrl}
                    onChange={(e) => onChangeDriveUrl(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && driveUrl.trim() && !isImportingDrive) {
                        e.preventDefault();
                        onImportFromDrive();
                      }
                    }}
                    placeholder="Paste Google Drive share link..."
                    disabled={isImportingDrive || isAnalyzing}
                    className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1B439B] focus:outline-none focus:ring-2 focus:ring-[#1B439B]/15 dark:border-slate-700 dark:bg-[#0B111E] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-sky-500 dark:focus:bg-[#0F172A] disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={onImportFromDrive}
                    disabled={!driveUrl.trim() || isImportingDrive || isAnalyzing}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-2xs hover:border-slate-400 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isImportingDrive ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CloudDownload className="h-3.5 w-3.5" />
                    )}
                    <span>{isImportingDrive ? 'Loading...' : 'Import'}</span>
                  </button>
                </div>

                {isImportingDrive && driveProgress && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-600 dark:text-slate-300 truncate">
                        {driveProgress.message}
                      </span>
                      {driveProgress.percent !== null && (
                        <span className="font-mono font-medium tabular-nums text-slate-700 dark:text-slate-200 shrink-0">
                          {driveProgress.percent}%
                        </span>
                      )}
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-[#1B439B] dark:bg-sky-500 transition-all duration-200"
                        style={{
                          width: `${
                            driveProgress.percent !== null
                              ? Math.max(6, driveProgress.percent)
                              : 40
                          }%`,
                        }}
                      />
                    </div>
                  </div>
                )}

                {driveError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-200"
                  >
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-400" />
                    <span>{driveError}</span>
                  </div>
                )}

                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Set Drive access to <span className="font-medium text-slate-700 dark:text-slate-300">Anyone with the link</span>.
                </p>
              </div>
            )}
          </div>
        ) : (
          <div className="overflow-hidden rounded-lg border border-slate-300 bg-[#F4F7FB] dark:border-slate-800 dark:bg-[#0B111E]">
            <div className="relative aspect-video w-full bg-black">
              <video
                ref={videoRef}
                src={videoMeta.url}
                controls
                playsInline
                className="h-full w-full object-contain"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-300/80 px-3.5 py-2 dark:border-slate-800">
              <div className="flex min-w-0 items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                <FileVideo className="h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-400" />
                <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                  {videoMeta.name}
                </span>
                <span aria-hidden="true" className="shrink-0">·</span>
                <span className="shrink-0 whitespace-nowrap font-mono tabular-nums">
                  {formatSecondsToMMSS(videoMeta.durationSec)}
                </span>
                <span aria-hidden="true" className="shrink-0">·</span>
                <span className="shrink-0 whitespace-nowrap font-mono tabular-nums">
                  {formatBytes(videoMeta.sizeBytes)}
                </span>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                {onCreateClipAtPlayhead && (
                  <button
                    type="button"
                    onClick={onCreateClipAtPlayhead}
                    className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:border-[#1B439B] hover:text-[#1B439B] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-amber-400 dark:hover:text-amber-400 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    + Clip Here
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-xs font-medium text-[#1B439B] hover:underline dark:text-sky-400 cursor-pointer"
                >
                  Replace
                </button>
                <button
                  type="button"
                  onClick={onClearVideo}
                  aria-label="Remove video"
                  className="text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Exam Category */}
      <div className="mt-5">
        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-400">
          Exam Category
        </label>
        <div
          role="radiogroup"
          aria-label="Exam Category"
          className="mt-2 grid grid-cols-4 gap-1 rounded-lg border border-slate-200/90 bg-[#EDF2F7] p-1 dark:border-slate-800 dark:bg-slate-900"
        >
          {EXAM_CATEGORIES.map((cat) => {
            const active = examCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onChangeExamCategory(cat.id)}
                className={`rounded-md px-2 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap truncate cursor-pointer ${
                  active
                    ? 'border border-slate-300/80 bg-white text-[#1B439B] shadow-2xs dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:shadow-none'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {COMPACT_EXAM_LABELS[cat.id]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Collapsible Optional Transcript */}
      <div className="mt-4">
        <button
          type="button"
          onClick={() => setShowTranscript((prev) => !prev)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200 transition-colors cursor-pointer"
        >
          {showTranscript ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
          <span>
            {transcript.trim() ? 'Transcript added' : 'Add transcript (optional)'}
          </span>
        </button>

        {showTranscript && (
          <textarea
            id="lecture-transcript"
            rows={3}
            value={transcript}
            onChange={(e) => onChangeTranscript(e.target.value)}
            placeholder="Paste optional transcript, or leave empty to analyze audio directly..."
            className="mt-2 w-full rounded-lg border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-[#1B439B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B439B]/15 dark:border-slate-700 dark:bg-[#0B111E] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-sky-500 dark:focus:bg-[#0F172A]"
          />
        )}
      </div>

      {/* Error Message */}
      {analysisError && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-400" />
          <span>{analysisError}</span>
        </div>
      )}

      {/* Primary Action */}
      <button
        type="button"
        onClick={onAnalyzeClass}
        disabled={
          isAnalyzing ||
          isImportingDrive ||
          (!videoMeta && !transcript.trim() && !driveUrl.trim())
        }
        className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1B439B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#16367D] active:bg-[#122C66] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-45"
      >
        {isAnalyzing || isImportingDrive ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span className="truncate">
              {isImportingDrive
                ? driveProgress?.message || 'Importing video...'
                : analysisStatus || 'Finding viral moments...'}
            </span>
          </>
        ) : (
          <>
            <Sparkles className="h-4 w-4" />
            <span>
              {!videoMeta && driveUrl.trim()
                ? 'Import & Find Viral Moments'
                : 'Find Viral Moments'}
            </span>
          </>
        )}
      </button>
    </section>
  );
}
