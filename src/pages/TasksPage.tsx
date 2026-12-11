import { useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, getTodayStr } from '../db';
import { SUBJECTS, type EisenhowerQuadrant, type StudyTask, type ToastType } from '../types';

interface TasksPageProps {
  onNotify: (message: string, type?: ToastType) => void;
}

const QUADRANTS: Array<{
  id: EisenhowerQuadrant;
  title: string;
  sub: string;
  color: string;
  badge: string;
}> = [
  {
    id: 'q1',
    title: '重要且緊急',
    sub: '立即執行 (Do First)',
    color: 'border-rose-200 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20',
    badge: 'text-rose-600 dark:text-rose-400',
  },
  {
    id: 'q2',
    title: '重要不緊急',
    sub: '排程規劃 (Schedule)',
    color: 'border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/40 dark:bg-indigo-950/20',
    badge: 'text-indigo-600 dark:text-indigo-400',
  },
  {
    id: 'q3',
    title: '緊急不重要',
    sub: '快速處理 (Delegate)',
    color: 'border-amber-200 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/20',
    badge: 'text-amber-600 dark:text-amber-400',
  },
  {
    id: 'q4',
    title: '不重要不緊急',
    sub: '減少或刪除 (Eliminate)',
    color: 'border-zinc-200 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-900/60',
    badge: 'text-zinc-500',
  },
];

export function TasksPage({ onNotify }: TasksPageProps) {
  const tasks = useLiveQuery(() => db.tasks.toArray(), [], []);
  const orderedTasks = [...tasks].reverse();

  const [viewMode, setViewMode] = useState<'matrix' | 'list'>('matrix');
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState<string>(SUBJECTS[0]);
  const [dueDate, setDueDate] = useState(getTodayStr(0));
  const [quadrant, setQuadrant] = useState<EisenhowerQuadrant>('q1');

  const handleAddTask = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    await db.tasks.add({
      id: `t_${Date.now()}`,
      title: trimmed,
      subject,
      dueDate: dueDate || getTodayStr(0),
      quadrant,
      completed: false,
    });
    setTitle('');
    onNotify('已新增學習任務');
  };

  const handleToggleTask = async (task: StudyTask) => {
    await db.tasks.update(task.id, { completed: !task.completed });
  };

  const handleDeleteTask = async (id: string) => {
    await db.tasks.delete(id);
  };

  const renderTaskItem = (t: StudyTask) => (
    <div
      key={t.id}
      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 shadow-2xs"
    >
      <label className="flex items-start gap-2.5 cursor-pointer flex-1 min-w-0">
        <input
          type="checkbox"
          checked={t.completed}
          onChange={() => void handleToggleTask(t)}
          className="mt-0.5 rounded accent-indigo-600"
        />
        <div className="min-w-0">
          <div
            className={`text-xs font-medium truncate ${
              t.completed ? 'line-through text-zinc-400' : ''
            }`}
          >
            {t.title}
          </div>
          <div className="text-[10px] text-zinc-400 mt-0.5">
            {t.subject} · 截止 {t.dueDate}
          </div>
        </div>
      </label>
      <button
        type="button"
        onClick={() => void handleDeleteTask(t.id)}
        className="text-zinc-400 hover:text-rose-500 text-xs px-1"
      >
        ✕
      </button>
    </div>
  );

  return (
    <div className="max-w-6xl mx-auto space-y-5 fade-in">
      {/* Add Task Form & View Toggle */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 shadow-2xs space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-sm">新增學習任務</h3>
          <div className="flex bg-zinc-100 dark:bg-zinc-800 p-0.5 rounded-lg text-xs">
            <button
              type="button"
              onClick={() => setViewMode('matrix')}
              className={`px-3 py-1 rounded-md font-medium ${
                viewMode === 'matrix'
                  ? 'bg-white dark:bg-zinc-900 shadow-2xs text-indigo-600'
                  : 'text-zinc-500'
              }`}
            >
              艾森豪矩陣
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`px-3 py-1 rounded-md font-medium ${
                viewMode === 'list'
                  ? 'bg-white dark:bg-zinc-900 shadow-2xs text-indigo-600'
                  : 'text-zinc-500'
              }`}
            >
              清單檢視
            </button>
          </div>
        </div>

        <form
          onSubmit={(e) => void handleAddTask(e)}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5"
        >
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="輸入任務內容..."
            className="lg:col-span-4 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-xs"
          />
          <select
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="lg:col-span-2 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-xs"
          >
            {SUBJECTS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="lg:col-span-2 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-xs"
          />
          <select
            value={quadrant}
            onChange={(e) => setQuadrant(e.target.value as EisenhowerQuadrant)}
            className="lg:col-span-2 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-xs"
          >
            {QUADRANTS.map((q) => (
              <option key={q.id} value={q.id}>
                {q.title}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="lg:col-span-2 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
          >
            加入任務
          </button>
        </form>
      </div>

      {viewMode === 'matrix' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {QUADRANTS.map((q) => {
            const items = orderedTasks.filter((t) => t.quadrant === q.id);
            return (
              <div key={q.id} className={`border rounded-2xl p-4 ${q.color} min-h-[220px] flex flex-col`}>
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h4 className={`font-bold text-sm ${q.badge}`}>{q.title}</h4>
                    <p className="text-[11px] text-zinc-500">{q.sub}</p>
                  </div>
                  <span className="text-xs font-semibold text-zinc-400">{items.length}</span>
                </div>
                <div className="space-y-2 flex-1">
                  {items.length === 0 ? (
                    <p className="text-xs text-zinc-400 text-center py-6">此象限目前無任務</p>
                  ) : (
                    items.map(renderTaskItem)
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-2">
          {orderedTasks.length === 0 ? (
            <p className="text-xs text-zinc-400 text-center py-8">目前尚無任務</p>
          ) : (
            orderedTasks.map(renderTaskItem)
          )}
        </div>
      )}
    </div>
  );
}
