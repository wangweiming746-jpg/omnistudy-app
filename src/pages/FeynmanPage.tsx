import { useMemo, useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, getTodayStr } from '../db';
import type { ToastType } from '../types';

interface FeynmanPageProps {
  onNotify: (message: string, type?: ToastType) => void;
}

export function FeynmanPage({ onNotify }: FeynmanPageProps) {
  const sheets = useLiveQuery(() => db.feynmanSheets.toArray(), [], []);

  const [topic, setTopic] = useState('');
  const [simpleExplanation, setSimpleExplanation] = useState('');
  const [gaps, setGaps] = useState('');
  const [analogy, setAnalogy] = useState('');
  const [rating, setRating] = useState(4);
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const ordered = [...sheets].reverse();
    const q = search.trim().toLowerCase();
    if (!q) return ordered;
    return ordered.filter((f) =>
      `${f.topic}\n${f.simpleExplanation}\n${f.analogy}`.toLowerCase().includes(q)
    );
  }, [sheets, search]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!topic.trim() || !simpleExplanation.trim()) {
      onNotify('請至少填寫學習主題與白話解釋', 'error');
      return;
    }

    await db.feynmanSheets.add({
      id: `feyn_${Date.now()}`,
      topic: topic.trim(),
      simpleExplanation: simpleExplanation.trim(),
      gaps: gaps.trim(),
      analogy: analogy.trim(),
      rating,
      createdAt: getTodayStr(0),
    });

    setTopic('');
    setSimpleExplanation('');
    setGaps('');
    setAnalogy('');
    setRating(4);
    onNotify('已儲存費曼學習單！');
  };

  const handleDelete = async (id: string) => {
    await db.feynmanSheets.delete(id);
  };

  return (
    <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 fade-in">
      {/* 4-Step Studio Form */}
      <form
        onSubmit={(e) => void handleSave(e)}
        className="lg:col-span-7 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-5 shadow-2xs"
      >
        <div>
          <h3 className="font-bold text-base">費曼學習法 4 步驟引導工作坊</h3>
          <p className="text-xs text-zinc-500 mt-0.5">
            「如果你無法簡單地解釋一件事，代表你還不夠了解它。」
          </p>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-indigo-600 dark:text-indigo-400 mb-1.5">
              步驟 1 · 設定學習主題
            </label>
            <input
              required
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="例如：什麼是區塊鏈的共識機制？"
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-indigo-600 dark:text-indigo-400 mb-1.5">
              步驟 2 · 用最白話的語言解釋（想像你在教一位 12 歲小孩）
            </label>
            <textarea
              required
              rows={4}
              value={simpleExplanation}
              onChange={(e) => setSimpleExplanation(e.target.value)}
              placeholder="避免使用艱深術語，直接說出核心運作原理..."
              className="w-full p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-amber-600 dark:text-amber-400 mb-1.5">
              步驟 3 · 標記卡關與知識盲區
            </label>
            <textarea
              rows={2}
              value={gaps}
              onChange={(e) => setGaps(e.target.value)}
              placeholder="剛剛解釋時，哪個環節覺得模糊、說不清楚？"
              className="w-full p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-emerald-600 dark:text-emerald-400 mb-1.5">
              步驟 4 · 精煉生活類比與掌握度評分
            </label>
            <input
              value={analogy}
              onChange={(e) => setAnalogy(e.target.value)}
              placeholder="用一句生活化的比喻總結（例：就像圖書館的索引卡片...）"
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm mb-3 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-zinc-500 mr-1">掌握度：</span>
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    className={`text-lg transition-transform hover:scale-110 ${
                      star <= rating ? 'text-amber-400' : 'text-zinc-300 dark:text-zinc-700'
                    }`}
                  >
                    ★
                  </button>
                ))}
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs"
              >
                儲存學習單
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* History List */}
      <div className="lg:col-span-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h4 className="font-semibold text-sm">歷史費曼學習單 ({filtered.length})</h4>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜尋主題..."
            className="px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs w-40"
          />
        </div>
        <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
          {filtered.map((f) => (
            <div
              key={f.id}
              className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-2.5 shadow-2xs"
            >
              <div className="flex items-start justify-between gap-2">
                <h5 className="font-semibold text-sm">{f.topic}</h5>
                <button
                  type="button"
                  onClick={() => void handleDelete(f.id)}
                  className="text-zinc-400 hover:text-rose-500 text-xs"
                >
                  ✕
                </button>
              </div>
              <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                {f.simpleExplanation}
              </p>
              {f.gaps && (
                <div className="text-[11px] bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 p-2 rounded-lg">
                  <strong>盲區：</strong>
                  {f.gaps}
                </div>
              )}
              {f.analogy && (
                <div className="text-[11px] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 p-2 rounded-lg">
                  <strong>類比：</strong>
                  {f.analogy}
                </div>
              )}
              <div className="flex items-center justify-between pt-1 text-[11px] text-zinc-400">
                <span className="text-amber-400">
                  {'★'.repeat(f.rating)}
                  {'☆'.repeat(5 - f.rating)}
                </span>
                <span>{f.createdAt}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
