import { useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, getTodayStr } from '../db';
import { useSM2Session } from '../hooks';
import type { Flashcard, ToastType } from '../types';

interface FlashcardsPageProps {
  onNotify: (message: string, type?: ToastType) => void;
  onConfirm: (title: string, message: string, action: () => void) => void;
}

export function FlashcardsPage({ onNotify, onConfirm }: FlashcardsPageProps) {
  const decks = useLiveQuery(() => db.decks.toArray(), [], []);
  const flashcards = useLiveQuery(() => db.flashcards.toArray(), [], []);

  const sm2 = useSM2Session(onNotify);

  const [newDeckName, setNewDeckName] = useState('');
  const [newDeckDesc, setNewDeckDesc] = useState('');
  const [newCardFront, setNewCardFront] = useState('');
  const [newCardBack, setNewCardBack] = useState('');

  const today = getTodayStr(0);

  const cardsByDeck = new Map<string, Flashcard[]>();
  for (const card of flashcards) {
    const arr = cardsByDeck.get(card.deckId) ?? [];
    arr.push(card);
    cardsByDeck.set(card.deckId, arr);
  }

  const handleCreateDeck = async (e: FormEvent) => {
    e.preventDefault();
    const name = newDeckName.trim();
    if (!name) return;
    await db.decks.add({
      id: `deck_${Date.now()}`,
      name,
      description: newDeckDesc.trim() || '自訂學習牌組',
    });
    setNewDeckName('');
    setNewDeckDesc('');
    onNotify('已建立新牌組');
  };

  const handleDeleteDeck = (deckId: string) => {
    onConfirm('刪除牌組', '確定要刪除此牌組與其中的所有閃卡嗎？', () => {
      void (async () => {
        await db.transaction('rw', [db.decks, db.flashcards], async () => {
          await db.decks.delete(deckId);
          await db.flashcards.where('deckId').equals(deckId).delete();
        });
        if (sm2.selectedDeckId === deckId) {
          sm2.setSelectedDeckId(null);
        }
        onNotify('已刪除牌組', 'info');
      })();
    });
  };

  const handleAddCard = async (e: FormEvent, deckId: string) => {
    e.preventDefault();
    const front = newCardFront.trim();
    const back = newCardBack.trim();
    if (!front || !back) return;

    await db.flashcards.add({
      id: `card_${Date.now()}`,
      deckId,
      front,
      back,
      interval: 0,
      repetitions: 0,
      easeFactor: 2.5,
      nextReview: getTodayStr(0),
    });
    setNewCardFront('');
    setNewCardBack('');
    onNotify('已新增閃卡');
  };

  const handleDeleteCard = async (cardId: string) => {
    await db.flashcards.delete(cardId);
  };

  if (sm2.studyMode) {
    const card = sm2.dueQueue[sm2.currentIndex];
    const deck = decks.find((d) => d.id === sm2.selectedDeckId);

    if (!card) return null;

    return (
      <div className="max-w-2xl mx-auto fade-in">
        <div className="flex items-center justify-between mb-6">
          <button
            type="button"
            onClick={sm2.exitStudyMode}
            className="text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-white flex items-center gap-1"
          >
            ← 返回牌組列表
          </button>
          <span className="text-xs font-medium px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
            {deck?.name} · {sm2.currentIndex + 1} / {sm2.dueQueue.length}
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
            {/* Front */}
            <div className="absolute inset-0 backface-hidden bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-8 flex flex-col items-center justify-center text-center shadow-sm">
              <span className="text-[11px] uppercase tracking-wider text-zinc-400 mb-4">
                問題 (點擊或按空白鍵翻面)
              </span>
              <p className="text-xl font-semibold leading-relaxed whitespace-pre-line">
                {card.front}
              </p>
            </div>
            {/* Back */}
            <div className="absolute inset-0 backface-hidden rotate-y-180 bg-indigo-50/50 dark:bg-zinc-900 border-2 border-indigo-500/40 rounded-3xl p-8 flex flex-col items-center justify-center text-center shadow-sm">
              <span className="text-[11px] uppercase tracking-wider text-indigo-500 mb-4">解答</span>
              <p className="text-lg leading-relaxed whitespace-pre-line">{card.back}</p>
            </div>
          </div>
        </div>

        {/* SM-2 Rating Buttons */}
        <div
          className={`mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 transition-opacity duration-300 ${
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

  const activeDeck = decks.find((d) => d.id === sm2.selectedDeckId);
  const activeDeckCards = activeDeck ? (cardsByDeck.get(activeDeck.id) ?? []) : [];

  return (
    <div className="max-w-6xl mx-auto space-y-6 fade-in">
      {/* Deck Grid & Create Form */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {decks.map((deck) => {
          const deckCards = cardsByDeck.get(deck.id) ?? [];
          const dueCount = deckCards.filter((c) => c.nextReview <= today).length;
          return (
            <div
              key={deck.id}
              className={`bg-white dark:bg-zinc-900 border ${
                sm2.selectedDeckId === deck.id
                  ? 'border-indigo-500 ring-1 ring-indigo-500'
                  : 'border-zinc-200 dark:border-zinc-800'
              } rounded-2xl p-5 flex flex-col justify-between shadow-2xs`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h4 className="font-semibold text-base">{deck.name}</h4>
                  <button
                    type="button"
                    onClick={() => handleDeleteDeck(deck.id)}
                    className="text-zinc-400 hover:text-rose-500 text-xs"
                    title="刪除牌組"
                  >
                    ✕
                  </button>
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">{deck.description}</p>
              </div>
              <div className="mt-5 pt-4 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
                <div className="text-xs">
                  <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                    {dueCount} 張待複習
                  </span>
                  <span className="text-zinc-400"> / 共 {deckCards.length} 張</span>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => sm2.setSelectedDeckId(deck.id)}
                    className="px-2.5 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-medium"
                  >
                    管理
                  </button>
                  <button
                    type="button"
                    onClick={() => void sm2.startStudyDeck(deck.id)}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium"
                  >
                    開始複習
                  </button>
                </div>
              </div>
            </div>
          );
        })}

        {/* Add New Deck Form */}
        <form
          onSubmit={(e) => void handleCreateDeck(e)}
          className="bg-zinc-50 dark:bg-zinc-900/50 border border-dashed border-zinc-300 dark:border-zinc-700 rounded-2xl p-5 flex flex-col justify-between space-y-3"
        >
          <h4 className="font-semibold text-sm text-zinc-600 dark:text-zinc-300">+ 建立新牌組</h4>
          <input
            required
            value={newDeckName}
            onChange={(e) => setNewDeckName(e.target.value)}
            placeholder="牌組名稱（例：日文 N2 單字）"
            className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
          />
          <input
            value={newDeckDesc}
            onChange={(e) => setNewDeckDesc(e.target.value)}
            placeholder="簡短描述（選填）"
            className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
          />
          <button
            type="submit"
            className="w-full py-2 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium hover:opacity-90"
          >
            建立牌組
          </button>
        </form>
      </div>

      {/* Selected Deck Card Manager */}
      {activeDeck && (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-semibold text-sm">管理牌組：「{activeDeck.name}」</h4>
            <button
              type="button"
              onClick={() => sm2.setSelectedDeckId(null)}
              className="text-xs text-zinc-400 hover:text-zinc-700"
            >
              關閉管理
            </button>
          </div>
          <form
            onSubmit={(e) => void handleAddCard(e, activeDeck.id)}
            className="grid grid-cols-1 md:grid-cols-5 gap-3 bg-zinc-50 dark:bg-zinc-800/50 p-3.5 rounded-xl"
          >
            <input
              required
              value={newCardFront}
              onChange={(e) => setNewCardFront(e.target.value)}
              placeholder="正面：問題或單字"
              className="md:col-span-2 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
            />
            <input
              required
              value={newCardBack}
              onChange={(e) => setNewCardBack(e.target.value)}
              placeholder="背面：解答或解釋"
              className="md:col-span-2 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
            />
            <button
              type="submit"
              className="py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium"
            >
              新增閃卡
            </button>
          </form>
          <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {activeDeckCards.map((c) => (
              <div key={c.id} className="py-3 flex items-start justify-between gap-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 flex-1">
                  <div className="font-medium whitespace-pre-line">{c.front}</div>
                  <div className="text-zinc-500 dark:text-zinc-400 whitespace-pre-line">
                    {c.back}
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-[11px] text-zinc-400">下次：{c.nextReview}</span>
                  <button
                    type="button"
                    onClick={() => void handleDeleteCard(c.id)}
                    className="text-rose-500 hover:underline"
                  >
                    刪除
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
