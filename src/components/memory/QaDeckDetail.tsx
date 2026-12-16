import { useState, type FormEvent } from 'react';
import { ArrowLeft, Play, Plus, Trash2 } from 'lucide-react';
import { db, getTodayStr } from '../../db';
import { useSM2Session } from '../../hooks';
import type { Deck, Flashcard, ToastType } from '../../types';

interface QaDeckDetailProps {
  deck: Deck;
  cards: Flashcard[];
  autoStartStudy?: boolean;
  onBack: () => void;
  onNotify: (message: string, type?: ToastType) => void;
}

export function QaDeckDetail({
  deck,
  cards,
  onBack,
  onNotify,
}: QaDeckDetailProps) {
  const sm2 = useSM2Session(onNotify);

  const [newCardFront, setNewCardFront] = useState('');
  const [newCardBack, setNewCardBack] = useState('');

  const handleAddCard = async (e: FormEvent) => {
    e.preventDefault();
    const front = newCardFront.trim();
    const back = newCardBack.trim();
    if (!front || !back) return;

    await db.flashcards.add({
      id: `card_${Date.now()}`,
      deckId: deck.id,
      front,
      back,
      interval: 0,
      repetitions: 0,
      easeFactor: 2.5,
      nextReview: getTodayStr(0),
    });
    setNewCardFront('');
    setNewCardBack('');
    onNotify('已新增問答卡');
  };

  const handleDeleteCard = async (cardId: string) => {
    await db.flashcards.delete(cardId);
    onNotify('已刪除問答卡', 'info');
  };

  if (sm2.studyMode) {
    const card = sm2.dueQueue[sm2.currentIndex];
    if (!card) return null;

    return (
      <div className="max-w-2xl mx-auto fade-in space-y-5">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={sm2.exitStudyMode}
            className="text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-white flex items-center gap-1"
          >
            ← 返回牌組
          </button>
          <span className="text-xs font-medium px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
            {deck.name} · {sm2.currentIndex + 1} / {sm2.dueQueue.length}
          </span>
        </div>

        {/* 3D Flip Card */}
        <div
          onClick={sm2.flipCard}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter') sm2.flipCard();
          }}
          className="perspective-1000 w-full h-80 cursor-pointer select-none"
        >
          <div
            className={`relative w-full h-full transition-transform duration-500 transform-style-3d ${
              sm2.isFlipped ? 'rotate-y-180' : ''
            }`}
          >
            <div className="absolute inset-0 backface-hidden bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-8 flex flex-col items-center justify-center text-center shadow-sm">
              <span className="text-[11px] uppercase tracking-wider text-zinc-400 mb-4">
                問題（點擊或按空白鍵翻面）
              </span>
              <p className="text-xl font-semibold leading-relaxed whitespace-pre-line">
                {card.front}
              </p>
            </div>
            <div className="absolute inset-0 backface-hidden rotate-y-180 bg-indigo-50/50 dark:bg-zinc-900 border-2 border-indigo-500/40 rounded-3xl p-8 flex flex-col items-center justify-center text-center shadow-sm">
              <span className="text-[11px] uppercase tracking-wider text-indigo-500 mb-4">
                解答
              </span>
              <p className="text-lg leading-relaxed whitespace-pre-line">{card.back}</p>
            </div>
          </div>
        </div>

        {/* SM-2 Rating Buttons */}
        <div
          className={`grid grid-cols-2 sm:grid-cols-4 gap-3 transition-opacity duration-300 ${
            sm2.isFlipped ? '' : 'opacity-0 pointer-events-none'
          }`}
        >
          <button
            type="button"
            onClick={() => void sm2.rateCard(1)}
            className="py-3 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/60 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 text-xs font-semibold border border-rose-200 dark:border-rose-800/50"
          >
            1 · 重來 <span className="block text-[10px] font-normal opacity-75 mt-0.5">馬上複習</span>
          </button>
          <button
            type="button"
            onClick={() => void sm2.rateCard(2)}
            className="py-3 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/60 dark:hover:bg-amber-900/60 text-amber-600 dark:text-amber-400 text-xs font-semibold border border-amber-200 dark:border-amber-800/50"
          >
            2 · 困難 <span className="block text-[10px] font-normal opacity-75 mt-0.5">縮短間隔</span>
          </button>
          <button
            type="button"
            onClick={() => void sm2.rateCard(3)}
            className="py-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 text-emerald-600 dark:text-emerald-400 text-xs font-semibold border border-emerald-200 dark:border-emerald-800/50"
          >
            3 · 良好 <span className="block text-[10px] font-normal opacity-75 mt-0.5">標準間隔</span>
          </button>
          <button
            type="button"
            onClick={() => void sm2.rateCard(4)}
            className="py-3 rounded-xl bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/60 text-indigo-600 dark:text-indigo-400 text-xs font-semibold border border-indigo-200 dark:border-indigo-800/50"
          >
            4 · 簡單 <span className="block text-[10px] font-normal opacity-75 mt-0.5">大幅拉長</span>
          </button>
        </div>
      </div>
    );
  }

  const today = getTodayStr(0);
  const dueCount = cards.filter((c) => c.nextReview <= today).length;

  return (
    <div className="space-y-4 pb-16 fade-in">
      {/* Top Bar */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="p-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700"
            aria-label="返回記憶庫"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h3 className="font-bold text-base">{deck.name}</h3>
            <p className="text-xs text-zinc-400">
              自訂問答卡 ・ {dueCount} 張待複習 / 共 {cards.length} 張
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void sm2.startStudyDeck(deck.id)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          開始今日複習 ({dueCount})
        </button>
      </div>

      {/* Add Q&A Card Form */}
      <form
        onSubmit={(e) => void handleAddCard(e)}
        className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 grid grid-cols-1 md:grid-cols-5 gap-3 shadow-2xs"
      >
        <input
          required
          value={newCardFront}
          onChange={(e) => setNewCardFront(e.target.value)}
          placeholder="正面：問題或概念"
          className="md:col-span-2 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-xs"
        />
        <input
          required
          value={newCardBack}
          onChange={(e) => setNewCardBack(e.target.value)}
          placeholder="背面：解答或重點說明"
          className="md:col-span-2 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-xs"
        />
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 py-2 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs"
        >
          <Plus className="w-4 h-4" />
          新增問答卡
        </button>
      </form>

      {/* Cards List */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 divide-y divide-zinc-100 dark:divide-zinc-800 shadow-2xs">
        {cards.length === 0 ? (
          <p className="text-xs text-zinc-400 text-center py-8">
            此牌組尚無問答卡，請由上方新增第一張卡片。
          </p>
        ) : (
          cards.map((c) => (
            <div key={c.id} className="py-3 flex items-start justify-between gap-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 flex-1">
                <div className="font-medium whitespace-pre-line">{c.front}</div>
                <div className="text-zinc-500 dark:text-zinc-400 whitespace-pre-line">{c.back}</div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="text-[11px] text-zinc-400">下次：{c.nextReview}</span>
                <button
                  type="button"
                  onClick={() => void handleDeleteCard(c.id)}
                  className="p-1 text-zinc-400 hover:text-rose-500"
                  title="刪除問答卡"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
