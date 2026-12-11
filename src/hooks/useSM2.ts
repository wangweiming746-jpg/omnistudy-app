import { useCallback, useEffect, useState } from 'react';
import { db, getTodayStr } from '../db';
import type { Flashcard, SM2Quality, ToastType } from '../types';

export function calculateSM2(card: Flashcard, quality: SM2Quality): Flashcard {
  const qMap: Record<SM2Quality, number> = { 1: 1, 2: 3, 3: 4, 4: 5 };
  const q = qMap[quality];

  let { interval, repetitions, easeFactor } = card;
  if (q < 3) {
    repetitions = 0;
    interval = 1;
  } else {
    if (repetitions === 0) interval = 1;
    else if (repetitions === 1) interval = 6;
    else interval = Math.round(interval * easeFactor);
    repetitions += 1;
  }

  easeFactor = Math.max(1.3, easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
  if (quality === 2) interval = Math.max(1, Math.round(interval * 0.8));
  if (quality === 4) interval = Math.round(interval * 1.3);

  return {
    ...card,
    interval,
    repetitions,
    easeFactor: Number.parseFloat(easeFactor.toFixed(2)),
    nextReview: getTodayStr(quality === 1 ? 0 : interval),
  };
}

export function useSM2Session(onNotify?: (message: string, type?: ToastType) => void) {
  const [selectedDeckId, setSelectedDeckId] = useState<string | null>(null);
  const [studyMode, setStudyMode] = useState(false);
  const [dueQueue, setDueQueue] = useState<Flashcard[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  const startStudyDeck = useCallback(
    async (deckId: string) => {
      const today = getTodayStr(0);
      const cards = await db.flashcards.where('deckId').equals(deckId).toArray();
      const due = cards.filter((c) => c.nextReview <= today);
      if (due.length === 0) {
        onNotify?.('此牌組今日已無到期閃卡！', 'info');
        return;
      }
      setSelectedDeckId(deckId);
      setDueQueue(due);
      setCurrentIndex(0);
      setIsFlipped(false);
      setStudyMode(true);
    },
    [onNotify]
  );

  const exitStudyMode = useCallback(() => {
    setStudyMode(false);
    setIsFlipped(false);
  }, []);

  const flipCard = useCallback(() => {
    setIsFlipped((prev) => !prev);
  }, []);

  const rateCard = useCallback(
    async (quality: SM2Quality) => {
      const currentCard = dueQueue[currentIndex];
      if (!currentCard) return;

      const updated = calculateSM2(currentCard, quality);
      await db.transaction('rw', [db.flashcards, db.studyActivities], async () => {
        await db.flashcards.put(updated);
        await db.studyActivities.add({
          id: `act_fc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          date: getTodayStr(0),
          type: 'flashcard',
          minutes: 0,
          count: 1,
          completedAt: new Date().toISOString(),
        });
      });

      const nextQueue = quality === 1 ? [...dueQueue, updated] : dueQueue;
      const nextIndex = currentIndex + 1;

      if (quality === 1) {
        setDueQueue(nextQueue);
      }

      setIsFlipped(false);
      if (nextIndex >= nextQueue.length) {
        setStudyMode(false);
        setCurrentIndex(0);
        onNotify?.('恭喜完成本次閃卡複習！', 'success');
      } else {
        setCurrentIndex(nextIndex);
      }
    },
    [dueQueue, currentIndex, onNotify]
  );

  useEffect(() => {
    if (!studyMode) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeTag = document.activeElement?.tagName ?? '';
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(activeTag)) return;

      if (e.code === 'Space') {
        e.preventDefault();
        flipCard();
      } else if (isFlipped && ['1', '2', '3', '4'].includes(e.key)) {
        void rateCard(Number.parseInt(e.key, 10) as SM2Quality);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [studyMode, isFlipped, flipCard, rateCard]);

  return {
    selectedDeckId,
    setSelectedDeckId,
    studyMode,
    dueQueue,
    currentIndex,
    isFlipped,
    startStudyDeck,
    exitStudyMode,
    flipCard,
    rateCard,
  };
}
