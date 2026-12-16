import { useState } from 'react';
import {
  Download,
  Eye,
  EyeOff,
  KeyRound,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import type { AiMode, AiSettings, SpeechVoiceGender } from '../../types';

interface AiSettingsModalProps {
  open: boolean;
  settings: AiSettings;
  backupOverdue: boolean;
  daysSinceBackup: number | null;
  onChangeMode: (mode: AiMode) => void;
  onChangePin: (pin: string) => void;
  onChangeVoiceGender: (gender: SpeechVoiceGender) => void;
  onExportBackup: () => void;
  onRequestResetStats: () => void;
  onClose: () => void;
}

export function AiSettingsModal({
  open,
  settings,
  backupOverdue,
  daysSinceBackup,
  onChangeMode,
  onChangePin,
  onChangeVoiceGender,
  onExportBackup,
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
            <Sparkles className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            <h3 className="text-lg font-semibold">AI 智慧設定與資料管理</h3>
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

        {/* 7-Day Backup Reminder inside Settings */}
        {backupOverdue && (
          <div className="rounded-xl border border-amber-300/80 dark:border-amber-800/60 bg-amber-50/90 dark:bg-amber-950/30 p-3.5 flex items-center justify-between gap-3">
            <div className="text-xs text-amber-900 dark:text-amber-200">
              {daysSinceBackup === null
                ? '尚未建立 JSON 備份，建議立即匯出保存。'
                : `距離上次備份已過 ${daysSinceBackup} 天，建議匯出最新備份。`}
            </div>
            <button
              type="button"
              onClick={onExportBackup}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              一鍵備份
            </button>
          </div>
        )}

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
                  ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-500/15 ring-1 ring-indigo-500'
                  : 'border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800/60'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">手動複製指令</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 font-semibold">
                  免金鑰
                </span>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1.5 leading-relaxed">
                複製提示詞給自己的 Gemini App 產出內容後貼回匯入，零額外費用。
              </p>
            </button>

            <button
              type="button"
              onClick={() => onChangeMode('routeB')}
              className={`p-3.5 rounded-xl border text-left transition-all ${
                settings.mode === 'routeB'
                  ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-500/15 ring-1 ring-indigo-500'
                  : 'border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800/60'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">雲端 AI 自動生成</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 font-semibold">
                  一鍵完成
                </span>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1.5 leading-relaxed">
                自動補完單字釋義例句、批次造卡與拍照解析錯題。
              </p>
            </button>
          </div>
        </div>

        {/* Route B PIN */}
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-800/40 p-4 space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200">
            <KeyRound className="w-4 h-4 text-indigo-500" />
            <span>雲端 AI 個人驗證 PIN 碼</span>
          </div>
          <div className="relative">
            <input
              type={showPin ? 'text' : 'password'}
              value={settings.pin}
              onChange={(e) => onChangePin(e.target.value)}
              placeholder="輸入您設定的 APP_AI_PIN..."
              className="w-full pr-10 pl-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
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
            <span>PIN 僅儲存於您的裝置本機，用以保護伺服端 AI 額度安全。</span>
          </p>
        </div>

        {/* Speech Voice Gender */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-600 dark:text-zinc-300">
            <Volume2 className="w-4 h-4 text-indigo-500" />
            <span>預設英語朗讀語音</span>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onChangeVoiceGender('female')}
              className={`py-2 px-3 rounded-xl border text-xs font-medium transition-colors ${
                settings.voiceGender === 'female'
                  ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                  : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
              }`}
            >
              女聲優先
            </button>
            <button
              type="button"
              onClick={() => onChangeVoiceGender('male')}
              className={`py-2 px-3 rounded-xl border text-xs font-medium transition-colors ${
                settings.voiceGender === 'male'
                  ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                  : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
              }`}
            >
              男聲優先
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
            className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs"
          >
            完成設定
          </button>
        </div>
      </div>
    </div>
  );
}
