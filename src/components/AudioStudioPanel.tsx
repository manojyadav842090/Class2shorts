import React, { useRef } from 'react';
import { Music, Sliders, Trash2, Upload, Volume2 } from 'lucide-react';
import type { BrandSettings } from '../types/studio';

interface AudioStudioPanelProps {
  settings: BrandSettings;
  bgMusicPreviewUrl: string | null;
  onUpdateSettings: (patch: Partial<BrandSettings>) => void;
  onUploadBgMusic: (file: File) => void;
  onClearBgMusic: () => void;
}

export function AudioStudioPanel({
  settings,
  bgMusicPreviewUrl,
  onUpdateSettings,
  onUploadBgMusic,
  onClearBgMusic,
}: AudioStudioPanelProps) {
  const musicInputRef = useRef<HTMLInputElement | null>(null);

  const handleMusicChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadBgMusic(file);
    }
    e.target.value = '';
  };

  const volumePercent = Math.round((settings.bgMusicVolume ?? 0.09) * 100);
  const thresholdSec = Number(settings.silenceThresholdSec ?? 1.5);

  return (
    <section
      aria-label="Audio & Pacing Studio"
      className="rounded-xl border border-slate-300/95 bg-white/95 p-5 shadow-[0_2px_8px_rgba(15,23,42,0.06)] backdrop-blur-[2px] dark:border-slate-800 dark:bg-[#111827]/88 dark:shadow-none"
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 pb-3 dark:border-slate-800/80">
        <div className="flex items-center gap-2">
          <Sliders className="h-4 w-4 text-[#1B439B] dark:text-amber-400" />
          <h2 className="text-[15px] font-semibold text-slate-900 dark:text-white">
            Audio &amp; Pacing
          </h2>
        </div>
        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
          Pre-Outro FX
        </span>
      </div>

      <div className="mt-4 space-y-4">
        {/* 1. Silence / Dead-Air Auto Remover (OFF by default) */}
        <div className="rounded-lg border border-slate-200/90 bg-[#F4F7FB] p-3 dark:border-slate-800 dark:bg-[#0B111E]">
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              id="toggle-remove-silence"
              type="checkbox"
              checked={Boolean(settings.removeSilence)}
              onChange={(e) =>
                onUpdateSettings({ removeSilence: e.target.checked })
              }
              className="mt-0.5 h-4 w-4 rounded accent-[#1B439B] dark:accent-amber-500 cursor-pointer"
            />
            <div className="min-w-0 flex-1">
              <span className="block text-xs font-semibold text-slate-800 dark:text-slate-100">
                Auto-Remove Pauses / Dead Air
              </span>
              <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                Trim silent gaps with FFmpeg silenceremove for faster pacing
              </span>
            </div>
          </label>

          {settings.removeSilence && (
            <div className="mt-2.5 border-t border-slate-200/80 pt-2.5 dark:border-slate-800">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium text-slate-600 dark:text-slate-400">
                  Silence Threshold
                </span>
                <span className="font-mono font-semibold text-[#1B439B] tabular-nums dark:text-amber-400">
                  {thresholdSec.toFixed(1)}s
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={3.0}
                step={0.1}
                value={thresholdSec}
                onChange={(e) =>
                  onUpdateSettings({
                    silenceThresholdSec: Number(e.target.value),
                  })
                }
                aria-label="Silence threshold seconds"
                className="mt-1.5 w-full accent-[#1B439B] dark:accent-amber-500 cursor-pointer"
              />
            </div>
          )}
        </div>

        {/* 2. Pro Audio Polish (Normalize + Boost, ON by default) */}
        <label className="flex items-start gap-2.5 rounded-lg border border-slate-200/90 bg-[#F4F7FB] p-3 cursor-pointer dark:border-slate-800 dark:bg-[#0B111E]">
          <input
            id="toggle-normalize-audio"
            type="checkbox"
            checked={settings.normalizeAudio !== false}
            onChange={(e) =>
              onUpdateSettings({ normalizeAudio: e.target.checked })
            }
            className="mt-0.5 h-4 w-4 rounded accent-[#1B439B] dark:accent-amber-500 cursor-pointer"
          />
          <div className="min-w-0 flex-1">
            <span className="block text-xs font-semibold text-slate-800 dark:text-slate-100">
              Pro Audio Polish (Normalize + Boost)
            </span>
            <span className="block text-[11px] text-slate-500 dark:text-slate-400">
              Crisp -14 LUFS loudness &amp; subtle voice lift for mobile speakers
            </span>
          </div>
        </label>

        {/* 3. Custom Background Music (.mp3 / .wav) */}
        <div className="rounded-lg border border-slate-200/90 bg-[#F4F7FB] p-3 dark:border-slate-800 dark:bg-[#0B111E]">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
              <Music className="h-3.5 w-3.5 text-[#1B439B] dark:text-amber-400" />
              <span>Background Music</span>
            </span>

            <input
              ref={musicInputRef}
              type="file"
              accept="audio/mpeg,audio/wav,audio/mp3,audio/mp4,audio/aac,.mp3,.wav,.m4a"
              onChange={handleMusicChange}
              className="hidden"
            />

            <div className="flex items-center gap-1.5">
              {bgMusicPreviewUrl && (
                <button
                  type="button"
                  onClick={onClearBgMusic}
                  aria-label="Remove background music"
                  title="Remove music file"
                  className="rounded p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => musicInputRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#1B439B] hover:text-[#1B439B] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-amber-400 dark:hover:text-amber-400 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Upload className="h-3 w-3" />
                <span>{bgMusicPreviewUrl ? 'Change' : 'Upload .MP3/.WAV'}</span>
              </button>
            </div>
          </div>

          {bgMusicPreviewUrl ? (
            <div className="mt-2.5 space-y-2 border-t border-slate-200/80 pt-2.5 dark:border-slate-800">
              <p className="truncate text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                {settings.bgMusicName || 'background_music.mp3'}
              </p>
              <audio
                src={bgMusicPreviewUrl}
                controls
                className="h-8 w-full"
              />
              <div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="inline-flex items-center gap-1 font-medium text-slate-600 dark:text-slate-400">
                    <Volume2 className="h-3 w-3" />
                    <span>Mix Volume</span>
                  </span>
                  <span className="font-mono font-semibold text-[#1B439B] tabular-nums dark:text-amber-400">
                    {volumePercent}%
                  </span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={25}
                  step={1}
                  value={volumePercent}
                  onChange={(e) =>
                    onUpdateSettings({
                      bgMusicVolume: Number(e.target.value) / 100,
                    })
                  }
                  aria-label="Background music volume percent"
                  className="mt-1 w-full accent-[#1B439B] dark:accent-amber-500 cursor-pointer"
                />
              </div>
            </div>
          ) : (
            <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              Optional track mixed under speech with a 1.5s outro fade-out. Toggle per Short.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
