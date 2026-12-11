import type { ChangeEvent } from 'react';
import { Download, RotateCcw, Upload, X } from 'lucide-react';

interface BackupModalProps {
  open: boolean;
  onClose: () => void;
  onExport: () => void;
  onImportFile: (file: File) => void;
  onRequestReset: () => void;
}

export function BackupModal({
  open,
  onClose,
  onExport,
  onImportFile,
  onRequestReset,
}: BackupModalProps) {
  if (!open) return null;

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportFile(file);
    }
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-md w-full p-6 shadow-2xl fade-in">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">資料備份與還原</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            aria-label="關閉備份視窗"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-5">
          所有學習紀錄與錯題圖片皆安全儲存於您的瀏覽器本機 IndexedDB。您可以隨時匯出 JSON 備份或還原資料。
        </p>

        <div className="space-y-3">
          <button
            type="button"
            onClick={onExport}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium transition-colors"
          >
            <Download className="w-4 h-4" />
            匯出完整備份 (.json)
          </button>

          <label className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-sm font-medium cursor-pointer transition-colors">
            <Upload className="w-4 h-4" />
            匯入備份檔案 (.json)
            <input type="file" accept=".json" className="hidden" onChange={handleFileChange} />
          </label>

          <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={onRequestReset}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-950 text-sm font-medium transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              重置學習統計（保留我的單字本）
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
