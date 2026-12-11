import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, getTodayStr } from '../db';
import type { ModuleId } from '../types';

interface DashboardPageProps {
  onNavigate: (moduleId: ModuleId) => void;
}

export function DashboardPage({ onNavigate }: DashboardPageProps) {
  const focusLogs = useLiveQuery(() => db.focusLogs.toArray(), [], []);
  const studyActivities = useLiveQuery(() => db.studyActivities.toArray(), [], []);
  const flashcards = useLiveQuery(() => db.flashcards.toArray(), [], []);
  const vocabWords = useLiveQuery(() => db.vocabWords.toArray(), [], []);
  const tasks = useLiveQuery(() => db.tasks.toArray(), [], []);

  const [selectedCell, setSelectedCell] = useState<{
    date: string;
    mins: number;
    reviews: number;
  } | null>(null);

  const today = getTodayStr(0);

  const stats = useMemo(() => {
    const activeDates = new Set<string>();
    for (const l of focusLogs) activeDates.add(l.date);
    for (const a of studyActivities) activeDates.add(a.date);

    let streak = 0;
    let offset = 0;
    while (true) {
      const d = getTodayStr(-offset);
      if (activeDates.has(d)) {
        streak++;
        offset++;
      } else if (offset === 0) {
        offset++;
      } else {
        break;
      }
    }

    const todayMins = focusLogs
      .filter((l) => l.date === today)
      .reduce((sum, l) => sum + (l.durationMinutes ?? l.minutes), 0);

    const dueFlashcardsCount = flashcards.filter((c) => c.nextReview <= today).length;
    const dueVocabCount = vocabWords.filter((w) => w.sm2.nextReviewDate <= today).length;
    const totalDue = dueFlashcardsCount + dueVocabCount;

    const totalTasks = tasks.length;
    const doneTasks = tasks.filter((t) => t.completed).length;
    const taskRate = totalTasks ? Math.round((doneTasks / totalTasks) * 100) : 0;

    const dayMinutesMap: Record<string, number> = {};
    for (const l of focusLogs) {
      dayMinutesMap[l.date] = (dayMinutesMap[l.date] || 0) + (l.durationMinutes ?? l.minutes);
    }

    const dayReviewsMap: Record<string, number> = {};
    for (const a of studyActivities) {
      if (a.type === 'vocab' || a.type === 'flashcard') {
        dayReviewsMap[a.date] = (dayReviewsMap[a.date] || 0) + a.count;
      }
    }

    const heatmapCells = [];
    for (let i = 83; i >= 0; i--) {
      const d = getTodayStr(-i);
      const mins = dayMinutesMap[d] || 0;
      const reviews = dayReviewsMap[d] || 0;
      let levelClass = 'bg-zinc-200 dark:bg-zinc-800';
      if (mins >= 120) levelClass = 'bg-indigo-600 dark:bg-indigo-500';
      else if (mins >= 60) levelClass = 'bg-indigo-500 dark:bg-indigo-600/90';
      else if (mins >= 25) levelClass = 'bg-indigo-400 dark:bg-indigo-700';
      else if (mins >= 1 || reviews > 0) levelClass = 'bg-indigo-200 dark:bg-indigo-900';

      heatmapCells.push({ date: d, mins, reviews, levelClass });
    }

    const weekDates = new Set<string>();
    for (let i = 0; i < 7; i++) weekDates.add(getTodayStr(-i));
    const subjectTotals: Record<string, number> = {};
    for (const l of focusLogs) {
      if (weekDates.has(l.date)) {
        const mins = l.durationMinutes ?? l.minutes;
        subjectTotals[l.subject] = (subjectTotals[l.subject] || 0) + mins;
      }
    }
    const chartEntries = Object.entries(subjectTotals).sort((a, b) => b[1] - a[1]);
    const maxMins = Math.max(60, ...chartEntries.map((e) => e[1]));

    return {
      streak,
      todayMins,
      dueFlashcardsCount,
      dueVocabCount,
      totalDue,
      totalTasks,
      doneTasks,
      taskRate,
      heatmapCells,
      chartEntries,
      maxMins,
    };
  }, [focusLogs, studyActivities, flashcards, vocabWords, tasks, today]);

  const handleReviewShortcut = () => {
    if (stats.dueVocabCount === 0 && stats.dueFlashcardsCount > 0) {
      onNavigate('flashcards');
    } else {
      onNavigate('vocab');
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6 fade-in">
      {/* Welcome & Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-xl font-bold tracking-tight">歡迎回來，今天也要保持專注！</h3>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            所有統計數據皆即時同步自您的本機 IndexedDB 真實學習紀錄。
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onNavigate('pomodoro')}
            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium flex items-center gap-1.5 shadow-xs transition-colors"
          >
            <span>⏱️</span> 開始番茄鐘
          </button>
          <button
            type="button"
            onClick={handleReviewShortcut}
            className="px-3.5 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs font-medium flex items-center gap-1.5 transition-colors"
          >
            <span>🗂️</span> 複習待複習 ({stats.totalDue})
          </button>
          <button
            type="button"
            onClick={() => onNavigate('cornell')}
            className="px-3.5 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs font-medium flex items-center gap-1.5 transition-colors"
          >
            <span>📝</span> 新增筆記
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 shadow-2xs">
          <div className="flex items-center justify-between text-zinc-500 dark:text-zinc-400 text-xs font-medium mb-2">
            <span>連續學習天數 (Streak)</span>
            <span className="text-amber-500 text-base">🔥</span>
          </div>
          <div className="text-3xl font-bold tracking-tight">
            {stats.streak} <span className="text-sm font-normal text-zinc-500">天</span>
          </div>
        </div>

        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 shadow-2xs">
          <div className="flex items-center justify-between text-zinc-500 dark:text-zinc-400 text-xs font-medium mb-2">
            <span>今日專注分鐘數</span>
            <span className="text-indigo-500 text-base">⏳</span>
          </div>
          <div className="text-3xl font-bold tracking-tight">
            {stats.todayMins} <span className="text-sm font-normal text-zinc-500">分鐘</span>
          </div>
        </div>

        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 shadow-2xs">
          <div className="flex items-center justify-between text-zinc-500 dark:text-zinc-400 text-xs font-medium mb-2">
            <span>待複習閃卡數</span>
            <span className="text-violet-500 text-base">🧠</span>
          </div>
          <div className="text-3xl font-bold tracking-tight">
            {stats.totalDue} <span className="text-sm font-normal text-zinc-500">項</span>
          </div>
          <div className="text-[11px] text-zinc-400 mt-1">
            單字 {stats.dueVocabCount} ・ 閃卡 {stats.dueFlashcardsCount}
          </div>
        </div>

        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 shadow-2xs">
          <div className="flex items-center justify-between text-zinc-500 dark:text-zinc-400 text-xs font-medium mb-2">
            <span>任務完成率</span>
            <span className="text-emerald-500 text-base">✅</span>
          </div>
          <div className="text-3xl font-bold tracking-tight">
            {stats.taskRate}
            <span className="text-lg font-medium text-zinc-500">%</span>{' '}
            <span className="text-xs font-normal text-zinc-400">
              ({stats.doneTasks}/{stats.totalTasks})
            </span>
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 12-Week Study Activity Heatmap */}
        <div className="lg:col-span-2 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h4 className="font-semibold text-sm">近 12 週學習活躍度熱力圖</h4>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                每日累計專注時間分佈（點擊或懸停查看單日詳情）
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
              <span>少</span>
              <span className="w-3 h-3 rounded-xs bg-zinc-200 dark:bg-zinc-800" />
              <span className="w-3 h-3 rounded-xs bg-indigo-200 dark:bg-indigo-900" />
              <span className="w-3 h-3 rounded-xs bg-indigo-400 dark:bg-indigo-700" />
              <span className="w-3 h-3 rounded-xs bg-indigo-500 dark:bg-indigo-600/90" />
              <span className="w-3 h-3 rounded-xs bg-indigo-600 dark:bg-indigo-500" />
              <span>多</span>
            </div>
          </div>
          <div className="overflow-x-auto pb-2">
            <div className="grid grid-flow-col grid-rows-7 gap-1.5 min-w-[460px]">
              {stats.heatmapCells.map((cell) => {
                const isSelected = selectedCell?.date === cell.date;
                return (
                  <button
                    key={cell.date}
                    type="button"
                    onClick={() => setSelectedCell(cell)}
                    title={`${cell.date}：${cell.mins} 分鐘`}
                    className={`heatmap-cell relative w-full aspect-square max-w-[20px] rounded-xs ${cell.levelClass} ${
                      isSelected ? 'ring-2 ring-violet-500 ring-offset-1' : ''
                    } transition-transform hover:scale-125 cursor-pointer`}
                  >
                    <div className="heatmap-tooltip hidden absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 px-2 py-1 rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-[10px] font-medium whitespace-nowrap z-20 shadow-md pointer-events-none">
                      {cell.date}：{cell.mins} 分鐘
                      {cell.reviews > 0 ? `（複習 ${cell.reviews} 題）` : ''}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
          {selectedCell && (
            <div className="mt-2 pt-2 border-t border-zinc-100 dark:border-zinc-800 text-xs text-zinc-600 dark:text-zinc-300 flex items-center justify-between">
              <span>
                <strong>{selectedCell.date}</strong>：累計專注 {selectedCell.mins} 分鐘
                {selectedCell.reviews > 0 ? `・完成 ${selectedCell.reviews} 次單字／閃卡複習` : ''}
              </span>
              <button
                type="button"
                onClick={() => setSelectedCell(null)}
                className="text-[11px] text-zinc-400 hover:text-zinc-700"
              >
                清除選取
              </button>
            </div>
          )}
        </div>

        {/* Weekly Study Hours Bar Chart by Subject */}
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 shadow-2xs flex flex-col">
          <div className="mb-4">
            <h4 className="font-semibold text-sm">本週各科專注時數分佈</h4>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">過去 7 天累計分鐘數</p>
          </div>
          <div className="flex-1 flex flex-col justify-center space-y-3.5">
            {stats.chartEntries.length === 0 ? (
              <p className="text-xs text-zinc-400 text-center py-8 leading-relaxed">
                過去 7 天尚無專注紀錄，點上方開始番茄鐘累積第一筆數據
              </p>
            ) : (
              stats.chartEntries.map(([subj, mins]) => {
                const pct = Math.round((mins / stats.maxMins) * 100);
                const hrs = (mins / 60).toFixed(1);
                return (
                  <div key={subj}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-medium truncate pr-2">{subj}</span>
                      <span className="text-zinc-500 dark:text-zinc-400 shrink-0">
                        {mins} 分 ({hrs}h)
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-indigo-500 to-violet-500 rounded-full transition-all duration-700"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
