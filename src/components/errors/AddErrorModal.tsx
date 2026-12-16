import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Camera, Loader2, Sigma, Sparkles, Trash2, X } from 'lucide-react';
import { db, getTodayStr } from '../../db';
import {
  ERROR_REASONS,
  ERROR_STATUSES,
  SUBJECTS,
  type AiSettings,
  type ErrorReason,
  type ErrorStatus,
  type ToastType,
} from '../../types';
import { compressImageToDataUrl } from '../../utils/imageCompress';
import { containsMathSyntax } from '../../utils/mathRender';
import { callServerAnalyzeMistake } from '../../utils/mistakeAi';
import { MathText } from '../common/MathText';

interface AddErrorModalProps {
  open: boolean;
  aiSettings: AiSettings;
  onClose: () => void;
  onNotify: (message: string, type?: ToastType) => void;
}

export function AddErrorModal({ open, aiSettings, onClose, onNotify }: AddErrorModalProps) {
  const [subject, setSubject] = useState<string>(SUBJECTS[0]);
  const [reason, setReason] = useState<ErrorReason>(ERROR_REASONS[0]);
  const [status, setStatus] = useState<ErrorStatus>(ERROR_STATUSES[0]);
  const [summary, setSummary] = useState('');
  const [solution, setSolution] = useState('');
  const [reflection, setReflection] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState<string | undefined>(undefined);
  const [imageStats, setImageStats] = useState<string | null>(null);
  const [isCompressing, setIsCompressing] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const hasMathInForm = useMemo(
    () => containsMathSyntax(summary) || containsMathSyntax(solution),
    [summary, solution]
  );

  if (!open) return null;

  const resetForm = () => {
    setSubject(SUBJECTS[0]);
    setReason(ERROR_REASONS[0]);
    setStatus(ERROR_STATUSES[0]);
    setSummary('');
    setSolution('');
    setReflection('');
    setImageDataUrl(undefined);
    setImageStats(null);
  };

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsCompressing(true);
    try {
      const result = await compressImageToDataUrl(file, 1280, 0.75);
      setImageDataUrl(result.dataUrl);
      setImageStats(`${result.originalKB} KB → ${result.compressedKB} KB`);
      onNotify(`圖片已壓縮（${result.originalKB} KB → ${result.compressedKB} KB）`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '圖片壓縮失敗', 'error');
    } finally {
      setIsCompressing(false);
    }
  };

  const handleAnalyzePhoto = async () => {
    if (!imageDataUrl) {
      onNotify('請先拍照或上傳題目截圖', 'info');
      return;
    }

    if (aiSettings.mode !== 'routeB') {
      onNotify('目前未啟用雲端 AI 解析，請至右上角設定開啟或直接手動填寫題幹與反思', 'info');
      return;
    }

    setIsAnalyzing(true);
    try {
      const parsed = await callServerAnalyzeMistake(imageDataUrl, aiSettings.pin);
      if (parsed.questionText) setSummary(parsed.questionText);
      if (parsed.subject) setSubject(parsed.subject);
      if (parsed.errorReason) setReason(parsed.errorReason);
      if (parsed.solutionHint) setSolution(parsed.solutionHint);
      onNotify('AI 已解析題目與公式，請核對微調後儲存！');
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : 'AI 解析暫時無法使用，您仍可手動填寫題目與反思後儲存。',
        'info'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedSummary = summary.trim();
    if (!trimmedSummary && !imageDataUrl) {
      onNotify('請上傳題目截圖或填寫題幹內容', 'error');
      return;
    }

    await db.errorLogs.add({
      id: `err_${Date.now()}`,
      subject,
      summary: trimmedSummary || '（附圖錯題）',
      wrongAttempt: reflection.trim(),
      reflection: reflection.trim(),
      reason,
      solution: solution.trim(),
      status,
      date: getTodayStr(0),
      imageDataUrl,
    });

    resetForm();
    onClose();
    onNotify('已儲存錯題復盤');
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs sm:p-4">
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-t-3xl sm:rounded-2xl max-w-xl w-full p-5 sm:p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto fade-in"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold">新增錯題復盤</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            aria-label="關閉新增錯題視窗"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 1. Photo-First Upload & AI Auto-Analyze */}
        <div className="rounded-2xl border-2 border-dashed border-indigo-200 dark:border-indigo-800/60 bg-indigo-50/40 dark:bg-indigo-950/20 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer shadow-xs">
              <Camera className="w-4 h-4" />
              <span>{isCompressing ? '圖片壓縮中...' : '拍照／上傳題目截圖'}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={isCompressing}
                onChange={(e) => void handleImageUpload(e)}
              />
            </label>

            {imageDataUrl && (
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={() => void handleAnalyzePhoto()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-xs font-semibold shadow-xs"
              >
                {isAnalyzing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                {isAnalyzing ? 'AI 解析中...' : 'AI 自動解析題目與公式'}
              </button>
            )}
          </div>

          {imageDataUrl ? (
            <div className="flex items-center gap-3 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-xl p-2">
              <img
                src={imageDataUrl}
                alt="題目截圖預覽"
                className="w-16 h-16 object-cover rounded-lg shrink-0"
              />
              <div className="flex-1 min-w-0 text-xs">
                <div className="font-semibold text-zinc-800 dark:text-zinc-200">已壓縮並準備解析</div>
                {imageStats && <div className="text-[11px] text-zinc-400">{imageStats}</div>}
              </div>
              <button
                type="button"
                onClick={() => {
                  setImageDataUrl(undefined);
                  setImageStats(null);
                }}
                className="p-1.5 text-zinc-400 hover:text-rose-500"
                aria-label="移除圖片"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              支援直接拍照或上傳考卷截圖，系統會自動壓縮至 1280px 以內並保留清晰度。
            </p>
          )}
        </div>

        {/* 2. Verify & Fine-tune AI Parsed Fields */}
        <div className="grid grid-cols-3 gap-2.5">
          <select
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="px-2.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-xs"
          >
            {[...new Set([...SUBJECTS, subject])].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            value={reason}
            onChange={(e) => setReason(e.target.value as ErrorReason)}
            className="px-2.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-xs"
          >
            {ERROR_REASONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as ErrorStatus)}
            className="px-2.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-xs"
          >
            {ERROR_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
              題幹內容（可微調）
            </label>
            <span className="inline-flex items-center gap-1 text-[10px] text-indigo-600 dark:text-indigo-400">
              <Sigma className="w-3 h-3" />
              支援 $...$ 與 $$...$$ 公式
            </span>
          </div>
          <textarea
            rows={2}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="輸入或由 AI 帶入題目內容（例：求 $\int x e^x\,dx$）"
            className="w-full p-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-xs"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-200">
            解題步驟與提示
          </label>
          <textarea
            rows={2}
            value={solution}
            onChange={(e) => setSolution(e.target.value)}
            placeholder="精簡解題步驟（支援 LaTeX 公式）..."
            className="w-full p-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-xs"
          />
        </div>

        {/* Live KaTeX Preview */}
        {hasMathInForm && (
          <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-800/50 bg-indigo-50/40 dark:bg-indigo-950/20 p-3 space-y-1.5 text-xs">
            <div className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
              數學公式預覽
            </div>
            {summary && (
              <div>
                <span className="text-zinc-400 mr-1.5">題幹：</span>
                <MathText text={summary} />
              </div>
            )}
            {solution && (
              <div>
                <span className="text-emerald-600 mr-1.5">解法：</span>
                <MathText text={solution} />
              </div>
            )}
          </div>
        )}

        {/* 3. Plain-language Reflection (Converged Feynman Blind-Spot Field) */}
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-amber-700 dark:text-amber-400">
            白話重述盲區（為什麼錯？怎麼避開？）
          </label>
          <textarea
            rows={2}
            value={reflection}
            onChange={(e) => setReflection(e.target.value)}
            placeholder="用最白話的一兩句話提醒自己下次別再踩坑..."
            className="w-full p-3 rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/40 dark:bg-amber-950/20 text-xs"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-medium text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            取消
          </button>
          <button
            type="submit"
            disabled={isCompressing || isAnalyzing}
            className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold shadow-xs"
          >
            儲存錯題
          </button>
        </div>
      </form>
    </div>,
    document.body
  );
}
