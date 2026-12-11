import { BookOpen, Moon, Settings, Sun, Upload } from 'lucide-react';
import { NAV_ITEMS_META, type ModuleId, type ThemeMode } from '../../types';

interface HeaderProps {
  activeModule: ModuleId;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenBackup: () => void;
  onOpenSettings: () => void;
}

export function Header({
  activeModule,
  theme,
  onToggleTheme,
  onOpenBackup,
  onOpenSettings,
}: HeaderProps) {
  const navMeta = NAV_ITEMS_META.find((n) => n.id === activeModule);

  return (
    <header className="h-16 bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md border-b border-zinc-200 dark:border-zinc-800 px-4 lg:px-6 flex items-center justify-between shrink-0 z-20">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="lg:hidden w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white shadow-sm shrink-0">
          <BookOpen className="w-4 h-4" />
        </div>
        <h2 className="text-base lg:text-lg font-semibold tracking-tight text-zinc-900 dark:text-white truncate">
          {navMeta?.label ?? 'OmniStudy'}
        </h2>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2.5">
        <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-xs font-medium text-zinc-600 dark:text-zinc-300 border border-zinc-200/80 dark:border-zinc-700/80">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>IndexedDB 已自動儲存</span>
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          title="AI 與語音設定"
          aria-label="AI 與語音設定"
        >
          <Settings className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          title="切換深淺色主題"
          aria-label="切換深淺色主題"
        >
          {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
        </button>

        <button
          type="button"
          onClick={onOpenBackup}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 hover:opacity-90 transition-opacity shadow-xs"
        >
          <Upload className="w-4 h-4" />
          <span className="hidden sm:inline">資料備份</span>
        </button>
      </div>
    </header>
  );
}
