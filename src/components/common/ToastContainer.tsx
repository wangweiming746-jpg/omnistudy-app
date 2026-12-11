import type { ToastItem } from '../../types';

interface ToastContainerProps {
  toasts: ToastItem[];
}

export function ToastContainer({ toasts }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-20 lg:bottom-5 right-4 lg:right-5 z-50 flex flex-col gap-2 pointer-events-none">
      {toasts.map((toast) => {
        const colors =
          toast.type === 'error'
            ? 'bg-rose-600 text-white'
            : toast.type === 'info'
              ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
              : 'bg-emerald-600 text-white';

        return (
          <div
            key={toast.id}
            className={`${colors} px-4 py-2.5 rounded-xl shadow-lg text-sm font-medium flex items-center gap-2 pointer-events-auto fade-in`}
          >
            <span>{toast.message}</span>
          </div>
        );
      })}
    </div>
  );
}
