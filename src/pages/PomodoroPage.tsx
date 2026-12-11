import { useLiveQuery } from 'dexie-react-hooks';
import { Volume2, VolumeX } from 'lucide-react';
import { db, getTodayStr } from '../db';
import { formatTimerClock } from '../hooks';
import { SUBJECTS, type NoiseType, type TimerMode } from '../types';

interface PomodoroTimerController {
  mode: TimerMode;
  customMinutes: number;
  totalSeconds: number;
  remainingSeconds: number;
  isRunning: boolean;
  subject: string;
  setSubject: (subject: string) => void;
  setMode: (mode: TimerMode) => void;
  updateCustomMinutes: (minutes: number) => void;
  toggleTimer: () => void;
  resetTimer: () => void;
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
}

const TIMER_MODES: Array<{ id: TimerMode; label: string }> = [
  { id: 'pomodoro', label: '番茄鐘 25m' },
  { id: 'short', label: '短休息 5m' },
  { id: 'long', label: '長休息 15m' },
  { id: 'custom', label: '自訂' },
];

const NOISE_OPTIONS: Array<{ id: NoiseType; label: string; desc: string }> = [
  { id: 'white', label: '白噪音', desc: '純淨屏蔽' },
  { id: 'pink', label: '粉紅噪音', desc: '自然雨聲感' },
  { id: 'brown', label: '棕色噪音', desc: '低頻深沉' },
];

export function PomodoroPage({ timer, noise }: PomodoroPageProps) {
  const today = getTodayStr(0);
  const todayLogs = useLiveQuery(
    () => db.focusLogs.where('date').equals(today).toArray(),
    [today],
    []
  );

  const reversedLogs = [...todayLogs].reverse();
  const circumference = 2 * Math.PI * 110;
  const progress = timer.totalSeconds > 0 ? timer.remainingSeconds / timer.totalSeconds : 0;
  const dashOffset = circumference * (1 - progress);

  return (
    <div className="max-w-4xl mx-auto grid grid-cols-1 lg:grid-cols-5 gap-6 fade-in">
      {/* Timer Card */}
      <div className="lg:col-span-3 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 flex flex-col items-center shadow-2xs">
        {/* Mode Tabs */}
        <div className="flex flex-wrap justify-center gap-1.5 bg-zinc-100 dark:bg-zinc-800 p-1 rounded-xl mb-6">
          {TIMER_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => timer.setMode(m.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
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
          <div className="flex items-center gap-2 mb-4 text-xs">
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

        {/* Circular SVG Progress */}
        <div className="relative w-64 h-64 flex items-center justify-center my-2">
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
            <span className="text-5xl font-bold tracking-tight tabular-nums">
              {formatTimerClock(timer.remainingSeconds)}
            </span>
            <span className="text-xs text-zinc-400 mt-1.5">
              {timer.isRunning ? '專注進行中...' : '準備就緒'}
            </span>
          </div>
        </div>

        {/* Subject Selector */}
        <div className="w-full max-w-xs mt-4 mb-6">
          <label className="block text-xs text-zinc-500 mb-1.5 text-center">目前專注科目</label>
          <select
            value={timer.subject}
            onChange={(e) => timer.setSubject(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {SUBJECTS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={timer.toggleTimer}
            className="px-8 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm shadow-sm transition-all"
          >
            {timer.isRunning ? '暫停' : '開始專注'}
          </button>
          <button
            type="button"
            onClick={timer.resetTimer}
            className="px-4 py-3 rounded-xl border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-sm font-medium transition-colors"
          >
            重設
          </button>
        </div>
      </div>

      {/* Right Column: Ambient Sound & Today's Logs */}
      <div className="lg:col-span-2 space-y-6">
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h4 className="font-semibold text-sm">環境白噪音生成器</h4>
              <p className="text-[11px] text-zinc-500">純 Web Audio API 即時合成</p>
            </div>
            <button
              type="button"
              onClick={noise.toggleNoise}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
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

          <div className="grid grid-cols-3 gap-2 mb-4">
            {NOISE_OPTIONS.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => noise.setNoiseType(n.id)}
                className={`p-2.5 rounded-xl border text-left transition-all ${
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

          <div className="flex items-center gap-3">
            <span className="text-xs text-zinc-500 shrink-0">音量</span>
            <input
              type="range"
              min={0}
              max={0.8}
              step={0.02}
              value={noise.volume}
              onChange={(e) => noise.setVolume(Number.parseFloat(e.target.value))}
              className="w-full accent-indigo-600"
            />
          </div>
        </div>

        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 shadow-2xs">
          <h4 className="font-semibold text-sm mb-3">今日專注紀錄 ({reversedLogs.length})</h4>
          <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
            {reversedLogs.length === 0 ? (
              <p className="text-xs text-zinc-400 py-4 text-center">今天尚未完成專注時段</p>
            ) : (
              reversedLogs.map((l) => (
                <div
                  key={l.id}
                  className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/60"
                >
                  <span className="font-medium truncate">{l.subject}</span>
                  <span className="font-semibold text-indigo-600 dark:text-indigo-400 shrink-0">
                    +{l.minutes} 分鐘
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
