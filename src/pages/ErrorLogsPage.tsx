import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ImagePlus, Sigma, Trash2, X, ZoomIn } from 'lucide-react';
import { MathText } from '../components/common/MathText';
import { db, getTodayStr } from '../db';
import {
  ERROR_REASONS,
  ERROR_STATUSES,
  SUBJECTS,
  type ErrorLog,
  type ErrorReason,
  type ErrorStatus,
  type ToastType,
} from '../types';
import { compressImageToDataUrl } from '../utils/imageCompress';
import { containsMathSyntax } from '../utils/mathRender';

interface ErrorLogsPageProps {
  onNotify: (message: string, type?: ToastType) => void;
}

export function ErrorLogsPage({ onNotify }: ErrorLogsPageProps) {
  const errorLogs = useLiveQuery(() => db.errorLogs.toArray(), [], []);

  const [subject, setSubject] = useState<string>(SUBJECTS[0]);
  const [reason, setReason] = useState<ErrorReason>(ERROR_REASONS[0]);
  const [status, setStatus] = useState<ErrorStatus>(ERROR_STATUSES[0]);
  const [summary, setSummary] = useState('');
  const [wrongAttempt, setWrongAttempt] = useState('');
  const [solution, setSolution] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState<string | undefined>(undefined);
  const [imageStats, setImageStats] = useState<string | null>(null);
  const [isCompressing, setIsCompressing] = useState(false);

  const [filterSubject, setFilterSubject] = useState('');
  const [filterReason, setFilterReason] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  const hasMathInForm = useMemo(
    () =>
      containsMathSyntax(summary) ||
      containsMathSyntax(wrongAttempt) ||
      containsMathSyntax(solution),
    [summary, wrongAttempt, solution]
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

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsCompressing(true);
    try {
      const result = await compressImageToDataUrl(file, 1200, 0.78);
      setImageDataUrl(result.dataUrl);
      setImageStats(`${result.originalKB} KB → ${result.compressedKB} KB`);
      onNotify(`圖片已自動壓縮（${result.originalKB} KB → ${result.compressedKB} KB）`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '圖片壓縮失敗', 'error');
    } finally {
      setIsCompressing(false);
    }
  };

  const clearAttachedImage = () => {
    setImageDataUrl(undefined);
    setImageStats(null);
  };

  const handleAddError = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedSummary = summary.trim();
    if (!trimmedSummary) return;

    await db.errorLogs.add({
      id: `err_${Date.now()}`,
      subject,
      summary: trimmedSummary,
      wrongAttempt: wrongAttempt.trim(),
      reason,
      solution: solution.trim(),
      status,
      date: getTodayStr(0),
      imageDataUrl,
    });

    setSummary('');
    setWrongAttempt('');
    setSolution('');
    clearAttachedImage();
    onNotify('已記錄錯題復盤');
  };

  const handleCycleStatus = async (item: ErrorLog) => {
    const idx = ERROR_STATUSES.indexOf(item.status);
    const nextStatus = ERROR_STATUSES[(idx + 1) % ERROR_STATUSES.length];
    await db.errorLogs.update(item.id, { status: nextStatus });
  };

  const handleDeleteError = async (id: string) => {
    await db.errorLogs.delete(id);
  };

  const statusStyle = (s: ErrorStatus) =>
    s === '已攻克'
      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
      : s === '複習中'
        ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
        : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400';

  return (
    <div className="max-w-6xl mx-auto space-y-6 fade-in">
      {/* Add Mistake Form */}
      <form
        onSubmit={(e) => void handleAddError(e)}
        className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-3 shadow-2xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold text-sm">新增錯題復盤紀錄</h3>
          <span className="inline-flex items-center gap-1 text-[11px] text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/10 px-2.5 py-1 rounded-full">
            <Sigma className="w-3.5 h-3.5" />
            支援 LaTeX 公式（行內 $...$ 或區塊 $$...$$）
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-xs"
          >
            {SUBJECTS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            value={reason}
            onChange={(e) => setReason(e.target.value as ErrorReason)}
            className="px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-xs"
          >
            {ERROR_REASONS.map((r) => (
              <option key={r} value={r}>
                原因：{r}
              </option>
            ))}
          </select>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as ErrorStatus)}
            className="px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-xs"
          >
            {ERROR_STATUSES.map((s) => (
              <option key={s} value={s}>
                狀態：{s}
              </option>
            ))}
          </select>
        </div>

        <input
          required
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          placeholder="題目摘要（例：微積分分部積分 $\int u\,dv = uv - \int v\,du$ 正負號錯誤）"
          className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-xs"
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <textarea
            rows={2}
            value={wrongAttempt}
            onChange={(e) => setWrongAttempt(e.target.value)}
            placeholder="我的錯誤解法與當時想法（支援 $...$ / $$...$$）..."
            className="w-full p-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-xs"
          />
          <textarea
            rows={2}
            value={solution}
            onChange={(e) => setSolution(e.target.value)}
            placeholder="正確解法與復盤反思（支援 $...$ / $$...$$）..."
            className="w-full p-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-xs"
          />
        </div>

        {/* Live KaTeX Preview when LaTeX detected */}
        {hasMathInForm && (
          <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-800/50 bg-indigo-50/40 dark:bg-indigo-950/20 p-3 space-y-1.5 text-xs">
            <div className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
              KaTeX 即時公式預覽
            </div>
            {summary && (
              <div>
                <span className="text-zinc-400 mr-1.5">摘要：</span>
                <MathText text={summary} />
              </div>
            )}
            {wrongAttempt && (
              <div>
                <span className="text-rose-500 mr-1.5">錯誤：</span>
                <MathText text={wrongAttempt} />
              </div>
            )}
            {solution && (
              <div>
                <span className="text-emerald-600 mr-1.5">正解：</span>
                <MathText text={solution} />
              </div>
            )}
          </div>
        )}

        {/* Image Upload & Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs font-medium cursor-pointer transition-colors">
              <ImagePlus className="w-4 h-4 text-indigo-500" />
              <span>{isCompressing ? '壓縮處理中...' : '上傳錯題截圖（自動壓縮）'}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={isCompressing}
                onChange={(e) => void handleImageUpload(e)}
              />
            </label>

            {imageDataUrl && (
              <div className="flex items-center gap-2 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl p-1.5 pr-2.5">
                <img
                  src={imageDataUrl}
                  alt="錯題預覽"
                  className="w-10 h-10 object-cover rounded-lg cursor-pointer"
                  onClick={() => setLightboxImage(imageDataUrl)}
                />
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  <div className="font-medium text-zinc-700 dark:text-zinc-200">已附加圖片</div>
                  {imageStats && <div>{imageStats}</div>}
                </div>
                <button
                  type="button"
                  onClick={clearAttachedImage}
                  className="p-1 text-zinc-400 hover:text-rose-500"
                  title="移除圖片"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={isCompressing}
            className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold"
          >
            儲存錯題
          </button>
        </div>
      </form>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={filterSubject}
          onChange={(e) => setFilterSubject(e.target.value)}
          className="px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
        >
          <option value="">全部科目</option>
          {SUBJECTS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          value={filterReason}
          onChange={(e) => setFilterReason(e.target.value)}
          className="px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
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
          className="px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
        >
          <option value="">全部掌握狀態</option>
          {ERROR_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {/* Error Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.length === 0 ? (
          <p className="col-span-full text-center text-xs text-zinc-400 py-10">
            沒有符合條件的錯題紀錄
          </p>
        ) : (
          filtered.map((item) => (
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
                    className="text-zinc-400 hover:text-rose-500 text-xs"
                  >
                    ✕
                  </button>
                </div>
              </div>

              <h4 className="font-semibold text-sm">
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

              <div className="text-xs bg-rose-50/60 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/40 p-3 rounded-xl">
                <strong className="text-rose-600 dark:text-rose-400 block mb-0.5">錯誤解法：</strong>
                <div className="text-zinc-600 dark:text-zinc-300">
                  <MathText text={item.wrongAttempt || '無填寫'} />
                </div>
              </div>

              <div className="text-xs bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/40 p-3 rounded-xl">
                <strong className="text-emerald-600 dark:text-emerald-400 block mb-0.5">
                  正確解法與反思：
                </strong>
                <div className="text-zinc-600 dark:text-zinc-300">
                  <MathText text={item.solution || '無填寫'} />
                </div>
              </div>

              <div className="text-[11px] text-zinc-400 text-right">記錄於 {item.date}</div>
            </div>
          ))
        )}
      </div>

      {/* Image Lightbox */}
      {lightboxImage && (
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
        </div>
      )}
    </div>
  );
}
