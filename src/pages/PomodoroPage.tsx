import { useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { CheckCircle2, ChevronDown, ChevronUp, Plus, Volume2, VolumeX, X } from 'lucide-react';
import { db, getTodayStr } from '../db';
import { formatTimerClock, useCustomSubjects } from '../hooks';
import type { NoiseType, TimerMode, ToastType } from '../types';

interface PomodoroTimerController {
  mode: TimerMode;
  customMinutes: number;
  totalSeconds: number;
  remainingSeconds: number;
  elapsedSeconds: number;
  isRunning: boolean;
  subject: string;
  setSubject: (subject: string) => void;
  setMode: (mode: TimerMode) => void;
  updateCustomMinutes: (minutes: number) => void;
  toggleTimer: () => void;
  resetTimer: () => void;
  finishAndRecordEarly: () => Promise<void>;
}

interface AmbientNoiseController {
  isActive: boolean;
  noiseType: NoiseType;
  volume: number;
  toggleNoise: () => void;
  setNoiseType: (type: NoiseType) => void;
  setVolume: (volume: number) => void;
}

interface PomodoroPageProps {
  timer: PomodoroTimerController;
  noise: AmbientNoiseController;
  onNotify?: (message: string, type?: ToastType) => void;
}

const TIMER_MODES: Array<{ id: TimerMode; label: string }> = [
  { id: 'pomodoro', label: '專注 25m' },
  { id: 'short', label: '短休 5m' },
  { id: 'long', label: '長休 15m' },
  { id: 'custom', label: '自訂' },
];

const NOISE_OPTIONS: Array<{ id: NoiseType; label: string; desc: string }> = [
  { id: 'white', label: '白噪音', desc: '純淨屏蔽' },
  { id: 'pink', label: '粉紅噪音', desc: '自然雨聲感' },
  { id: 'brown', label: '棕色噪音', desc: '低頻深沉' },
];

export function PomodoroPage({ timer, noise, onNotify }: PomodoroPageProps) {
  const today = getTodayStr(0);
  const todayLogs = useLiveQuery(
    () => db.focusLogs.where('date').equals(today).toArray(),
    [today],
    []
  );

  const { subjects, addSubject, removeSubject } = useCustomSubjects();
  const [newSubjectInput, setNewSubjectInput] = useState('');
  const [manageSubjectsOpen, setManageSubjectsOpen] = useState(false);
  const [noisePickerOpen, setNoisePickerOpen] = useState(false);

  const reversedLogs = [...todayLogs].reverse();
  const circumference = 2 * Math.PI * 110;
  const progress = timer.totalSeconds > 0 ? timer.remainingSeconds / timer.totalSeconds : 0;
  const dashOffset = circumference * (1 - progress);
  const canRecordEarly =
    (timer.mode === 'pomodoro' || timer.mode === 'custom') && timer.elapsedSeconds >= 60;

  const activeNoiseLabel =
    NOISE_OPTIONS.find((n) => n.id === noise.noiseType)?.label ?? '粉紅噪音';

  const handleAddSubject = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newSubjectInput.trim();
    if (!trimmed) return;
    if (addSubject(trimmed)) {
      timer.setSubject(trimmed);
      setNewSubjectInput('');
      onNotify?.(`已新增科目「${trimmed}」`);
    } else {
      onNotify?.('此科目已存在或名稱無效', 'info');
    }
  };

  const handleRemoveSubject = (name: string) => {
    if (subjects.length <= 1) {
      onNotify?.('至少需保留一個專注科目', 'info');
      return;
    }
    removeSubject(name);
    if (timer.subject === name) {
      const next = subjects.find((s) => s !== name) ?? '其他';
      timer.setSubject(next);
    }
  };

  return (
    <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-5 gap-5 fade-in">
      {/* Left: Timer Card + Mini Single-Row Ambient Audio Bar */}
      <div className="lg:col-span-3 space-y-3">
        <div className="pomodoro-landscape-card bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 sm:p-6 flex flex-col items-center shadow-2xs">
          {/* Mode Tabs (Mobile-safe single row grid-cols-4) */}
          <div className="pomodoro-landscape-right w-full flex flex-col items-center gap-4">
            <div className="grid grid-cols-4 gap-1.5 w-full max-w-md bg-zinc-100 dark:bg-zinc-800 p-1 rounded-xl">
              {TIMER_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => timer.setMode(m.id)}
                  className={`px-2 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-all ${
                    timer.mode === m.id
                      ? 'bg-white dark:bg-zinc-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                      : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {timer.mode === 'custom' && (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-zinc-500">自訂分鐘數：</span>
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={timer.customMinutes}
                  onChange={(e) => timer.updateCustomMinutes(Number.parseInt(e.target.value, 10))}
                  className="w-20 px-2.5 py-1 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-transparent text-center font-medium"
                />
              </div>
            )}

            {/* Custom Subject Selector (shown here on landscape, below ring on portrait via flex order) */}
            <div className="w-full max-w-xs space-y-2 order-3">
              <div className="flex items-center justify-between text-xs text-zinc-500">
                <span>目前專注科目</span>
                <button
                  type="button"
                  onClick={() => setManageSubjectsOpen((v) => !v)}
                  className="text-indigo-600 dark:text-indigo-400 hover:underline font-medium"
                >
                  {manageSubjectsOpen ? '收合管理' : '+ 新增科目'}
                </button>
              </div>
              <select
                value={subjects.includes(timer.subject) ? timer.subject : subjects[0]}
                onChange={(e) => timer.setSubject(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {subjects.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>

              {manageSubjectsOpen && (
                <div className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50/70 dark:bg-zinc-800/40 p-3 space-y-2.5">
                  <form onSubmit={handleAddSubject} className="flex gap-1.5">
                    <input
                      value={newSubjectInput}
                      onChange={(e) => setNewSubjectInput(e.target.value)}
                      placeholder="輸入新科目（例：日文檢定）"
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      新增
                    </button>
                  </form>
                  <div className="flex flex-wrap gap-1.5">
                    {subjects.map((s) => (
                      <span
                        key={s}
                        className="inline-flex items-center gap-1 pl-2.5 pr-1.5 py-0.5 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-[11px]"
                      >
                        <span>{s}</span>
                        {subjects.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveSubject(s)}
                            className="text-zinc-400 hover:text-rose-500"
                            aria-label={`刪除 ${s}`}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="pomodoro-landscape-left flex flex-col items-center w-full">
            {/* Circular SVG Progress */}
            <div className="pomodoro-landscape-ring relative w-60 h-60 sm:w-64 sm:h-64 flex items-center justify-center my-4">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 240 240">
                <circle
                  cx="120"
                  cy="120"
                  r="110"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="8"
                  className="text-zinc-100 dark:text-zinc-800"
                />
                <circle
                  cx="120"
                  cy="120"
                  r="110"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  className="text-indigo-600 dark:text-indigo-500 transition-all duration-500"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="pomodoro-landscape-clock text-5xl font-bold tracking-tight tabular-nums">
                  {formatTimerClock(timer.remainingSeconds)}
                </span>
                <span className="text-xs text-zinc-400 mt-1">
                  {timer.isRunning ? '專注進行中...' : '準備就緒'}
                </span>
              </div>
            </div>

            {/* Controls */}
            <div className="flex flex-wrap items-center justify-center gap-2.5 mt-1">
              <button
                type="button"
                onClick={timer.toggleTimer}
                className="px-8 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm shadow-sm transition-all"
              >
                {timer.isRunning ? '暫停' : '開始專注'}
              </button>
              {canRecordEarly && (
                <button
                  type="button"
                  onClick={() => void timer.finishAndRecordEarly()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  結束並記錄 ({Math.floor(timer.elapsedSeconds / 60)}分)
                </button>
              )}
              <button
                type="button"
                onClick={timer.resetTimer}
                className="px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-sm font-medium transition-colors"
              >
                重設
              </button>
            </div>
          </div>
        </div>

        {/* Single-Row Mini Ambient Sound Control Bar */}
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl px-4 py-3 shadow-2xs space-y-3">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setNoisePickerOpen((v) => !v)}
              className="flex items-center gap-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:text-indigo-600 dark:hover:text-indigo-400 shrink-0"
            >
              <span>離線環境音 · {activeNoiseLabel}</span>
              {noisePickerOpen ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>

            <input
              type="range"
              min={0}
              max={0.8}
              step={0.02}
              value={noise.volume}
              onChange={(e) => noise.setVolume(Number.parseFloat(e.target.value))}
              aria-label="環境音音量"
              className="flex-1 max-w-[160px] accent-indigo-600"
            />

            <button
              type="button"
              onClick={noise.toggleNoise}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors shrink-0 ${
                noise.isActive
                  ? 'bg-emerald-500 text-white'
                  : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'
              }`}
            >
              {noise.isActive ? (
                <>
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>播放中</span>
                </>
              ) : (
                <>
                  <VolumeX className="w-3.5 h-3.5" />
                  <span>已關閉</span>
                </>
              )}
            </button>
          </div>

          {noisePickerOpen && (
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
              {NOISE_OPTIONS.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => noise.setNoiseType(n.id)}
                  className={`p-2 rounded-xl border text-left transition-all ${
                    noise.noiseType === n.id
                      ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'
                      : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800/50'
                  }`}
                >
                  <div className="text-xs font-semibold">{n.label}</div>
                  <div className="text-[10px] text-zinc-500 mt-0.5">{n.desc}</div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right Column: Prominent Today's Focus History */}
      <div className="lg:col-span-2">
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 shadow-2xs h-full">
          <h4 className="font-semibold text-sm mb-3">今日專注紀錄 ({reversedLogs.length})</h4>
          <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
            {reversedLogs.length === 0 ? (
              <p className="text-xs text-zinc-400 py-8 text-center">
                今天尚未完成專注時段
              </p>
            ) : (
              reversedLogs.map((l) => (
                <div
                  key={l.id}
                  className="flex items-center justify-between text-xs p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/60"
                >
                  <span className="font-medium truncate pr-2">{l.subject}</span>
                  <span className="font-semibold text-indigo-600 dark:text-indigo-400 shrink-0">
                    +{l.durationMinutes ?? l.minutes} 分鐘
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
