import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Plus, Trash2, X, ZoomIn } from 'lucide-react';
import { MathText } from '../components/common/MathText';
import { AddErrorModal } from '../components/errors/AddErrorModal';
import { db } from '../db';
import {
  ERROR_REASONS,
  ERROR_STATUSES,
  SUBJECTS,
  type AiSettings,
  type ErrorLog,
  type ErrorStatus,
  type ToastType,
} from '../types';

interface ErrorLogsPageProps {
  aiSettings: AiSettings;
  onNotify: (message: string, type?: ToastType) => void;
}

export function ErrorLogsPage({ aiSettings, onNotify }: ErrorLogsPageProps) {
  const errorLogs = useLiveQuery(() => db.errorLogs.toArray(), [], []);

  const [filterSubject, setFilterSubject] = useState('');
  const [filterReason, setFilterReason] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  const availableSubjects = useMemo(
    () => [...new Set([...SUBJECTS, ...errorLogs.map((e) => e.subject)])],
    [errorLogs]
  );

  const filtered = useMemo(() => {
    const ordered = [...errorLogs].reverse();
    return ordered.filter(
      (e) =>
        (!filterSubject || e.subject === filterSubject) &&
        (!filterReason || e.reason === filterReason) &&
        (!filterStatus || e.status === filterStatus)
    );
  }, [errorLogs, filterSubject, filterReason, filterStatus]);

  const handleCycleStatus = async (item: ErrorLog) => {
    const idx = ERROR_STATUSES.indexOf(item.status);
    const nextStatus = ERROR_STATUSES[(idx + 1) % ERROR_STATUSES.length];
    await db.errorLogs.update(item.id, { status: nextStatus });
  };

  const handleDeleteError = async (id: string) => {
    await db.errorLogs.delete(id);
    onNotify('已刪除錯題紀錄', 'info');
  };

  const statusStyle = (s: ErrorStatus) =>
    s === '已攻克'
      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
      : s === '複習中'
        ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
        : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400';

  return (
    <div className="max-w-6xl mx-auto space-y-5 pb-32 md:pb-24 fade-in">
      {/* Filters Bar */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2.5 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filterSubject}
            onChange={(e) => setFilterSubject(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-xs"
          >
            <option value="">全部科目</option>
            {availableSubjects.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            value={filterReason}
            onChange={(e) => setFilterReason(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-xs"
          >
            <option value="">全部錯誤原因</option>
            {ERROR_REASONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-xs"
          >
            <option value="">全部掌握狀態</option>
            {ERROR_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <span className="text-xs text-zinc-400">共 {filtered.length} 題</span>
      </div>

      {/* Error Cards List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.length === 0 ? (
          <div className="col-span-full bg-white dark:bg-zinc-900 border border-dashed border-zinc-300 dark:border-zinc-700 rounded-2xl p-10 text-center text-xs text-zinc-400 space-y-2">
            <p>目前尚無錯題紀錄，點擊右下角「+ 新增錯題」拍照或輸入題目開始復盤！</p>
          </div>
        ) : (
          filtered.map((item) => {
            const reflectionText = item.reflection?.trim() || item.wrongAttempt?.trim() || '';
            return (
              <div
                key={item.id}
                className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-3 shadow-2xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-[11px] font-medium">
                      {item.subject}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 text-[11px] font-medium">
                      #{item.reason}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleCycleStatus(item)}
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold cursor-pointer ${statusStyle(item.status)}`}
                      title="點擊切換掌握狀態"
                    >
                      {item.status}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteError(item.id)}
                      className="p-1 text-zinc-400 hover:text-rose-500"
                      title="刪除錯題"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <h4 className="font-semibold text-sm leading-relaxed">
                  <MathText text={item.summary} />
                </h4>

                {item.imageDataUrl && (
                  <div
                    onClick={() => setLightboxImage(item.imageDataUrl ?? null)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') setLightboxImage(item.imageDataUrl ?? null);
                    }}
                    className="group relative rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 cursor-zoom-in"
                  >
                    <img
                      src={item.imageDataUrl}
                      alt={item.summary}
                      className="w-full max-h-48 object-contain mx-auto"
                    />
                    <div className="absolute bottom-2 right-2 px-2 py-1 rounded-lg bg-black/60 text-white text-[10px] flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <ZoomIn className="w-3 h-3" />
                      放大檢視
                    </div>
                  </div>
                )}

                {reflectionText && (
                  <div className="text-xs bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-900/40 p-3 rounded-xl">
                    <strong className="text-amber-700 dark:text-amber-400 block mb-0.5">
                      白話重述盲區：
                    </strong>
                    <div className="text-zinc-700 dark:text-zinc-300">
                      <MathText text={reflectionText} />
                    </div>
                  </div>
                )}

                <div className="text-xs bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/40 p-3 rounded-xl">
                  <strong className="text-emerald-600 dark:text-emerald-400 block mb-0.5">
                    解題步驟與提示：
                  </strong>
                  <div className="text-zinc-600 dark:text-zinc-300">
                    <MathText text={item.solution || '無填寫'} />
                  </div>
                </div>

                <div className="text-[11px] text-zinc-400 text-right">記錄於 {item.date}</div>
              </div>
            );
          })
        )}
      </div>

      {/* Floating Add Mistake CTA (via Portal) */}
      {createPortal(
        <div className="fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] md:right-8 lg:bottom-8 z-30">
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-lg transition-transform hover:scale-105"
          >
            <Plus className="w-4 h-4" />
            新增錯題
          </button>
        </div>,
        document.body
      )}

      <AddErrorModal
        open={addModalOpen}
        aiSettings={aiSettings}
        onClose={() => setAddModalOpen(false)}
        onNotify={onNotify}
      />

      {/* Image Lightbox */}
      {lightboxImage &&
        createPortal(
          <div
            onClick={() => setLightboxImage(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4"
          >
            <button
              type="button"
              onClick={() => setLightboxImage(null)}
              className="absolute top-4 right-4 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white"
              aria-label="關閉圖片預覽"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={lightboxImage}
              alt="錯題圖片放大檢視"
              className="max-w-full max-h-[90vh] rounded-xl shadow-2xl object-contain"
              onClick={(e) => e.stopPropagation()}
            />
          </div>,
          document.body
        )}
    </div>
  );
}
