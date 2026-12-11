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
      <div className="flex items-stretch h-16 max-w-2xl mx-auto px-1 overflow-x-auto">
        {NAV_ITEMS_META.map((item) => {
          const isActive = activeModule === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectModule(item.id)}
              className={`flex-1 min-w-[46px] flex flex-col items-center justify-center gap-0.5 rounded-xl my-1 transition-colors ${
                isActive
                  ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-50/70 dark:bg-indigo-500/15'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              <NavIcon id={item.id} className="w-[18px] h-[18px]" />
              <span className="text-[10px] font-medium leading-tight tracking-tight truncate max-w-full px-0.5">
                {item.shortLabel}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
