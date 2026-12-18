import { Moon, SlidersHorizontal, Sun } from 'lucide-react';
import { STELLAR_ASSETS, STELLAR_BRAND_NAME } from '../constants/brandAssets';
import type { ThemeMode } from '../types/studio';

interface HeaderProps {
  theme: ThemeMode;
  onChangeTheme: (theme: ThemeMode) => void;
  onOpenSettings: () => void;
}

export function Header({
  theme,
  onChangeTheme,
  onOpenSettings,
}: HeaderProps) {
  const badgeSrc =
    theme === 'dark' ? STELLAR_ASSETS.badgeDark : STELLAR_ASSETS.badgeLight;

  return (
    <header className="sticky top-0 z-30 border-t-2 border-t-[#1B439B] border-b border-slate-300/95 bg-[#F8FAFC]/95 shadow-[0_1px_3px_rgba(15,23,42,0.06)] backdrop-blur-md dark:border-t-amber-500/80 dark:border-slate-800/90 dark:bg-[#0B111E]/95">
      <div className="mx-auto flex h-[68px] max-w-[1720px] items-center justify-between gap-6 px-6 xl:px-8">
        {/* Classic Brand Lockup: Circular Logo + Class2Shorts + Powered by Steller Exam Prep */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="flex items-center gap-3.5 whitespace-nowrap shrink-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B439B]"
        >
          <img
            src={badgeSrc}
            alt={STELLAR_BRAND_NAME}
            className="h-10 w-10 shrink-0 object-contain drop-shadow-xs"
          />
          <div className="flex flex-col leading-none">
            <span className="font-[family-name:var(--font-display)] text-[21px] font-bold tracking-[-0.03em] text-slate-900 dark:text-white">
              Class<span className="text-[#1B439B] dark:text-amber-400">2</span>Shorts
            </span>
            <span className="mt-1 text-[10.5px] font-medium tracking-[0.02em] text-slate-500 dark:text-slate-400">
              Powered by Steller Exam Prep
            </span>
          </div>
        </a>

        {/* Minimal Right Actions: Day/Night Toggle + Brand Settings */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onChangeTheme(theme === 'dark' ? 'light' : 'dark')}
            aria-label={theme === 'dark' ? 'Switch to Day Mode' : 'Switch to Night Mode'}
            title={theme === 'dark' ? 'Switch to Day Mode' : 'Switch to Night Mode'}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs hover:border-slate-400 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-800 dark:hover:text-white transition-colors whitespace-nowrap cursor-pointer"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="h-3.5 w-3.5 text-amber-400" />
                <span>Day</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5 text-[#1B439B]" />
                <span>Night</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 shadow-2xs hover:border-slate-400 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-slate-600 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
            <span>Brand Settings</span>
          </button>
        </div>
      </div>
    </header>
  );
}
