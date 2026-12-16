import { NAV_ITEMS_META, type ModuleId } from '../../types';
import { NavIcon } from './NavIcon';

interface BottomNavProps {
  activeModule: ModuleId;
  onSelectModule: (id: ModuleId) => void;
}

export function BottomNav({ activeModule, onSelectModule }: BottomNavProps) {
  return (
    <nav
      aria-label="行動版底部導覽列"
      className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md border-t border-zinc-200 dark:border-zinc-800 pb-safe"
    >
      <div className="grid grid-cols-4 h-16 max-w-xl mx-auto px-2">
        {NAV_ITEMS_META.map((item) => {
          const isActive = activeModule === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectModule(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-xl my-1 transition-colors ${
                isActive
                  ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-50/70 dark:bg-indigo-500/15'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              <NavIcon id={item.id} className="w-5 h-5" />
              <span className="text-[11px] font-medium leading-tight tracking-tight truncate max-w-full px-1">
                {item.shortLabel}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
