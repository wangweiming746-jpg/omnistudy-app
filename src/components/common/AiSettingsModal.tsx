import { useState } from 'react';
import { Eye, EyeOff, KeyRound, RotateCcw, ShieldCheck, Sparkles, Volume2, X } from 'lucide-react';
import type { AiMode, AiSettings, SpeechVoiceGender } from '../../types';

interface AiSettingsModalProps {
  open: boolean;
  settings: AiSettings;
  onChangeMode: (mode: AiMode) => void;
  onChangePin: (pin: string) => void;
  onChangeVoiceGender: (gender: SpeechVoiceGender) => void;
  onRequestResetStats: () => void;
  onClose: () => void;
}

export function AiSettingsModal({
  open,
  settings,
  onChangeMode,
  onChangePin,
  onChangeVoiceGender,
  onRequestResetStats,
  onClose,
}: AiSettingsModalProps) {
  const [showPin, setShowPin] = useState(false);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl fade-in max-h-[90vh] overflow-y-auto space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-violet-600 dark:text-violet-400" />
            <h3 className="text-lg font-semibold">雙軌 AI 與語音設定</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            aria-label="關閉設定"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* AI Track Selection */}
        <div className="space-y-2.5">
          <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300">
            AI 協作模式選擇
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onChangeMode('routeA')}
              className={`p-3.5 rounded-xl border text-left transition-all ${
                settings.mode === 'routeA'
                  ? 'border-violet-500 bg-violet-50/70 dark:bg-violet-500/15 ring-1 ring-violet-500'
                  : 'border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800/60'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">路線 A · 免 API</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 font-semibold">
                  立即可用
                </span>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1.5 leading-relaxed">
                一鍵複製結構化 Prompt，貼給自己的 Gemini App 取得 JSON 或回答後貼回匯入，零金鑰成本。
              </p>
            </button>

            <button
              type="button"
              onClick={() => onChangeMode('routeB')}
              className={`p-3.5 rounded-xl border text-left transition-all ${
                settings.mode === 'routeB'
                  ? 'border-violet-500 bg-violet-50/70 dark:bg-violet-500/15 ring-1 ring-violet-500'
                  : 'border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800/60'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">路線 B · 雲端 API</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 font-semibold">
                  一鍵自動補完
                </span>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1.5 leading-relaxed">
                透過 Vercel Serverless (`/api/ai`) 安全呼叫 Gemini，API Key 僅存伺服端不外洩。
              </p>
            </button>
          </div>
        </div>

        {/* Route B PIN */}
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-800/40 p-4 space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200">
            <KeyRound className="w-4 h-4 text-violet-500" />
            <span>路線 B 個人驗證 PIN 碼 (`APP_AI_PIN`)</span>
          </div>
          <div className="relative">
            <input
              type={showPin ? 'text' : 'password'}
              value={settings.pin}
              onChange={(e) => onChangePin(e.target.value)}
              placeholder="輸入您於 Vercel 設定的 APP_AI_PIN..."
              className="w-full pr-10 pl-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
            <button
              type="button"
              onClick={() => setShowPin((s) => !s)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
              aria-label={showPin ? '隱藏 PIN' : '顯示 PIN'}
            >
              {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 flex items-start gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
            <span>
              PIN 僅儲存於您的瀏覽器本機 `localStorage`，並隨 `/api/ai` Header 送往 Vercel 驗證；真實 `GEMINI_API_KEY` 絕對不會出現在前端程式碼或 Git 中。
            </span>
          </p>
        </div>

        {/* Speech Voice Gender */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-600 dark:text-zinc-300">
            <Volume2 className="w-4 h-4 text-violet-500" />
            <span>預設英語朗讀語音</span>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onChangeVoiceGender('female')}
              className={`py-2 px-3 rounded-xl border text-xs font-medium transition-colors ${
                settings.voiceGender === 'female'
                  ? 'border-violet-500 bg-violet-50 dark:bg-violet-500/15 text-violet-700 dark:text-violet-300'
                  : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
              }`}
            >
              女聲優先 (Female)
            </button>
            <button
              type="button"
              onClick={() => onChangeVoiceGender('male')}
              className={`py-2 px-3 rounded-xl border text-xs font-medium transition-colors ${
                settings.voiceGender === 'male'
                  ? 'border-violet-500 bg-violet-50 dark:bg-violet-500/15 text-violet-700 dark:text-violet-300'
                  : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
              }`}
            >
              男聲優先 (Male)
            </button>
          </div>
        </div>

        {/* Data & Statistics Reset (Preserves Vocab Books) */}
        <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 space-y-2">
          <div className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
            學習統計資料管理
          </div>
          <button
            type="button"
            onClick={onRequestResetStats}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-950 text-xs font-semibold transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            重置學習統計與舊示範資料（保留我的單字本）
          </button>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold"
          >
            完成設定
          </button>
        </div>
      </div>
    </div>
  );
}
