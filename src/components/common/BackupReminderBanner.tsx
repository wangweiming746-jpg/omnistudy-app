import { Download, ShieldAlert, X } from 'lucide-react';

interface BackupReminderBannerProps {
  daysSinceBackup: number | null;
  onExportNow: () => void;
  onDismiss: () => void;
}

export function BackupReminderBanner({
  daysSinceBackup,
  onExportNow,
  onDismiss,
}: BackupReminderBannerProps) {
  const description =
    daysSinceBackup === null
      ? '您的學習資料目前僅存於這台裝置，建議立即匯出一次 JSON 備份以防瀏覽器快取清除遺失。'
      : `距離上次備份已超過 ${daysSinceBackup} 天，建議定期匯出 JSON 備份保存最新單字與錯題紀錄。`;

  return (
    <div className="rounded-2xl border border-amber-300/80 dark:border-amber-800/60 bg-amber-50/90 dark:bg-amber-950/30 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 fade-in">
      <div className="flex items-start gap-2.5 min-w-0">
        <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <div className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
          <span className="font-semibold">本機資料防遺失提醒：</span>
          {description}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
        <button
          type="button"
          onClick={onExportNow}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          一鍵匯出 JSON 備份
        </button>
        <button
          type="button"
          onClick={onDismiss}
          className="p-1.5 rounded-lg text-amber-700/70 hover:text-amber-900 dark:text-amber-300/70 dark:hover:text-amber-100 hover:bg-amber-200/50 dark:hover:bg-amber-900/40"
          title="暫時收合提醒"
          aria-label="暫時收合提醒"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
