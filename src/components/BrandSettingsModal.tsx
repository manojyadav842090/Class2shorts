import React, { useRef } from 'react';
import {
  CheckCircle2,
  Image as ImageIcon,
  Music,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { STELLAR_ASSETS } from '../constants/brandAssets';
import type {
  BrandSettings,
  CaptionTheme,
  ExportResolution,
  ThemeMode,
} from '../types/studio';

interface BrandSettingsModalProps {
  isOpen: boolean;
  theme: ThemeMode;
  settings: BrandSettings;
  outroPreviewUrl: string | null;
  logoPreviewUrl: string | null;
  bgMusicPreviewUrl: string | null;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<BrandSettings>) => void;
  onUploadOutroVideo: (file: File) => void;
  onClearOutroVideo: () => void;
  onUploadLogoImage: (file: File) => void;
  onClearLogoImage: () => void;
  onUploadBgMusic: (file: File) => void;
  onClearBgMusic: () => void;
}

export function BrandSettingsModal({
  isOpen,
  theme,
  settings,
  outroPreviewUrl,
  logoPreviewUrl,
  bgMusicPreviewUrl,
  onClose,
  onUpdateSettings,
  onUploadOutroVideo,
  onClearOutroVideo,
  onUploadLogoImage,
  onClearLogoImage,
  onUploadBgMusic,
  onClearBgMusic,
}: BrandSettingsModalProps) {
  const outroInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const musicInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const handleOutroChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onUploadOutroVideo(file);
    e.target.value = '';
  };

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onUploadLogoImage(file);
    e.target.value = '';
  };

  const handleMusicChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onUploadBgMusic(file);
    e.target.value = '';
  };

  const captionThemes: { id: CaptionTheme; label: string; sample: string }[] = [
    {
      id: 'amber-bold',
      label: 'Amber Bold',
      sample: 'text-amber-300 bg-[#080D1A] border-amber-500/60',
    },
    {
      id: 'white-box',
      label: 'Clean White',
      sample: 'text-white bg-slate-900 border-slate-600',
    },
    {
      id: 'high-contrast',
      label: 'High-Contrast',
      sample: 'text-yellow-300 bg-black border-slate-600',
    },
  ];

  const resolutions: { id: ExportResolution; label: string }[] = [
    { id: '1080p', label: '1080×1920 Full HD' },
    { id: '720p', label: '720×1280 Fast HD' },
  ];

  const watermarkLevels = [
    { value: 0.25, label: 'Subtle' },
    { value: 0.4, label: 'Balanced' },
    { value: 0.6, label: 'Strong' },
  ];

  const activeBadgeLogo =
    theme === 'dark' ? STELLAR_ASSETS.badgeDark : STELLAR_ASSETS.badgeLight;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="brand-settings-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-300 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-[#111827]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <img
              src={activeBadgeLogo}
              alt="Stellar Exam Prep"
              className="h-8 w-8 object-contain"
            />
            <h2
              id="brand-settings-title"
              className="text-base font-bold text-slate-900 dark:text-white"
            >
              Brand &amp; Export Settings
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          {/* Brand Name & Tagline */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="brand-name-input"
                className="block text-xs font-semibold text-slate-600 dark:text-slate-400"
              >
                Brand Name
              </label>
              <input
                id="brand-name-input"
                type="text"
                value={settings.brandName}
                onChange={(e) =>
                  onUpdateSettings({ brandName: e.target.value })
                }
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-sm text-slate-900 focus:border-[#1B439B] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#0B111E] dark:text-slate-100 dark:focus:border-amber-400 dark:focus:bg-[#0F172A]"
              />
            </div>
            <div>
              <label
                htmlFor="brand-tagline-input"
                className="block text-xs font-semibold text-slate-600 dark:text-slate-400"
              >
                Tagline
              </label>
              <input
                id="brand-tagline-input"
                type="text"
                value={settings.brandTagline}
                onChange={(e) =>
                  onUpdateSettings({ brandTagline: e.target.value })
                }
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-sm text-slate-900 focus:border-[#1B439B] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#0B111E] dark:text-slate-100 dark:focus:border-amber-400 dark:focus:bg-[#0F172A]"
              />
            </div>
          </div>

          {/* Outro Video */}
          <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                2-Second Brand Outro (.mp4)
              </h3>
              <input
                ref={outroInputRef}
                type="file"
                accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
                onChange={handleOutroChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => outroInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{outroPreviewUrl ? 'Replace MP4' : 'Upload MP4'}</span>
              </button>
            </div>

            {outroPreviewUrl ? (
              <div className="mt-2.5 flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-[#0B111E]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <video
                    src={outroPreviewUrl}
                    muted
                    loop
                    autoPlay
                    playsInline
                    className="h-12 w-8 shrink-0 rounded object-cover bg-black"
                  />
                  <div className="min-w-0">
                    <p className="flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      <span>Custom Outro Active</span>
                    </p>
                    <p className="truncate text-[11px] text-slate-500">
                      {settings.outroVideoName || 'stellar_outro.mp4'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClearOutroVideo}
                  className="text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <div className="mt-2.5 flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:bg-[#0B111E] dark:text-slate-400">
                <span>Use official Stellar Exam Prep 2s end-card</span>
                <input
                  type="checkbox"
                  checked={settings.autoGenerateLogoOutro}
                  onChange={(e) =>
                    onUpdateSettings({ autoGenerateLogoOutro: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#1B439B] dark:accent-amber-500 cursor-pointer"
                />
              </div>
            )}
          </div>

          {/* Custom Logo Override */}
          <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <img
                  src={logoPreviewUrl || activeBadgeLogo}
                  alt="Active Logo"
                  className="h-8 w-8 object-contain"
                />
                <div>
                  <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Video Seal &amp; Watermark Logo
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {logoPreviewUrl ? 'Custom logo active' : 'Official Stellar seal active'}
                  </p>
                </div>
              </div>
              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                onChange={handleLogoChange}
                className="hidden"
              />
              <div className="flex items-center gap-2">
                {logoPreviewUrl && (
                  <button
                    type="button"
                    onClick={onClearLogoImage}
                    className="text-xs font-medium text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                  >
                    Reset
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <ImageIcon className="h-3.5 w-3.5" />
                  <span>Custom Logo</span>
                </button>
              </div>
            </div>
          </div>

          {/* Audio Processing & Custom Background Music */}
          <div className="border-t border-slate-200 pt-4 space-y-3 dark:border-slate-800">
            <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Audio &amp; Background Music
            </h3>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-2.5 dark:border-slate-800 dark:bg-[#0B111E]">
                <label className="flex items-start gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(settings.removeSilence)}
                    onChange={(e) =>
                      onUpdateSettings({ removeSilence: e.target.checked })
                    }
                    className="mt-0.5 h-4 w-4 accent-[#1B439B] dark:accent-amber-500 cursor-pointer"
                  />
                  <span>Auto-Remove Pauses / Dead Air</span>
                </label>
                {settings.removeSilence && (
                  <div className="mt-2 flex items-center gap-2">
                    <input
                      type="range"
                      min={0.5}
                      max={3.0}
                      step={0.1}
                      value={Number(settings.silenceThresholdSec ?? 1.5)}
                      onChange={(e) =>
                        onUpdateSettings({
                          silenceThresholdSec: Number(e.target.value),
                        })
                      }
                      aria-label="Silence threshold"
                      className="flex-1 accent-[#1B439B] dark:accent-amber-500 cursor-pointer"
                    />
                    <span className="font-mono text-[11px] font-semibold tabular-nums text-slate-700 dark:text-amber-400">
                      {Number(settings.silenceThresholdSec ?? 1.5).toFixed(1)}s
                    </span>
                  </div>
                )}
              </div>

              <label className="flex items-start gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] p-2.5 text-xs font-medium text-slate-700 dark:border-slate-800 dark:bg-[#0B111E] dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.normalizeAudio !== false}
                  onChange={(e) =>
                    onUpdateSettings({ normalizeAudio: e.target.checked })
                  }
                  className="mt-0.5 h-4 w-4 accent-[#1B439B] dark:accent-amber-500 cursor-pointer"
                />
                <span>Pro Audio Polish (Normalize + Boost)</span>
              </label>
            </div>

            <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3 dark:border-slate-800 dark:bg-[#0B111E]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Music className="h-4 w-4 shrink-0 text-[#1B439B] dark:text-amber-400" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Background Music (.mp3 / .wav)
                    </p>
                    <p className="truncate text-[11px] text-slate-500">
                      {bgMusicPreviewUrl
                        ? settings.bgMusicName || 'Custom audio active'
                        : 'Optional — toggle per Short before rendering'}
                    </p>
                  </div>
                </div>
                <input
                  ref={musicInputRef}
                  type="file"
                  accept="audio/mpeg,audio/wav,audio/mp3,audio/mp4,audio/aac,.mp3,.wav,.m4a"
                  onChange={handleMusicChange}
                  className="hidden"
                />
                <div className="flex items-center gap-2 shrink-0">
                  {bgMusicPreviewUrl && (
                    <button
                      type="button"
                      onClick={onClearBgMusic}
                      className="text-xs font-medium text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => musicInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>{bgMusicPreviewUrl ? 'Replace' : 'Upload Audio'}</span>
                  </button>
                </div>
              </div>

              {bgMusicPreviewUrl && (
                <div className="mt-2.5 flex items-center gap-3 border-t border-slate-200 pt-2.5 dark:border-slate-800">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 whitespace-nowrap">
                    Volume ({Math.round((settings.bgMusicVolume ?? 0.09) * 100)}%)
                  </span>
                  <input
                    type="range"
                    min={2}
                    max={25}
                    step={1}
                    value={Math.round((settings.bgMusicVolume ?? 0.09) * 100)}
                    onChange={(e) =>
                      onUpdateSettings({
                        bgMusicVolume: Number(e.target.value) / 100,
                      })
                    }
                    aria-label="Background music volume"
                    className="flex-1 accent-[#1B439B] dark:accent-amber-500 cursor-pointer"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Overlays, Watermark & Resolution */}
          <div className="border-t border-slate-200 pt-4 space-y-4 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-5">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.showHeaderBanner}
                  onChange={(e) =>
                    onUpdateSettings({ showHeaderBanner: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#1B439B] dark:accent-amber-500 cursor-pointer"
                />
                <span>Hook Banner</span>
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.showCaptions}
                  onChange={(e) =>
                    onUpdateSettings({ showCaptions: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#1B439B] dark:accent-amber-500 cursor-pointer"
                />
                <span>Burned Captions</span>
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.showWatermark}
                  onChange={(e) =>
                    onUpdateSettings({ showWatermark: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#1B439B] dark:accent-amber-500 cursor-pointer"
                />
                <span>Video Watermark</span>
              </label>
            </div>

            {settings.showWatermark && (
              <div>
                <span className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Watermark Opacity
                </span>
                <div className="mt-1.5 grid grid-cols-3 gap-1.5 rounded-lg bg-slate-100 p-1 dark:bg-slate-900">
                  {watermarkLevels.map((lvl) => {
                    const active = Math.abs((settings.watermarkOpacity || 0.4) - lvl.value) < 0.05;
                    return (
                      <button
                        key={lvl.value}
                        type="button"
                        onClick={() =>
                          onUpdateSettings({ watermarkOpacity: lvl.value })
                        }
                        className={`rounded-md py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'bg-white text-[#1B439B] shadow-xs dark:bg-slate-800 dark:text-white dark:shadow-none'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                        }`}
                      >
                        {lvl.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <span className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Caption Style
                </span>
                <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                  {captionThemes.map((t) => {
                    const active = settings.captionTheme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onUpdateSettings({ captionTheme: t.id })}
                        className={`rounded-lg border p-2 text-center transition-colors cursor-pointer ${
                          active
                            ? 'border-[#1B439B] bg-slate-50 dark:border-amber-500 dark:bg-slate-800'
                            : 'border-slate-200 hover:border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        <span
                          className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-bold ${t.sample}`}
                        >
                          Aa
                        </span>
                        <span className="mt-1 block text-[11px] font-medium text-slate-700 dark:text-slate-300">
                          {t.label.split(' ')[0]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Export Resolution
                </span>
                <div className="mt-1.5 space-y-1.5">
                  {resolutions.map((res) => {
                    const active = settings.exportResolution === res.id;
                    return (
                      <button
                        key={res.id}
                        type="button"
                        onClick={() =>
                          onUpdateSettings({ exportResolution: res.id })
                        }
                        className={`w-full rounded-lg border px-3 py-2 text-left text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'border-[#1B439B] bg-slate-50 text-[#1B439B] dark:border-amber-500 dark:bg-slate-800 dark:text-white'
                            : 'border-slate-200 text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {res.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end border-t border-slate-200 pt-4 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[#1B439B] px-5 py-2 text-xs font-semibold text-white hover:bg-[#16367D] dark:bg-amber-500 dark:text-slate-950 dark:hover:bg-amber-400 transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
