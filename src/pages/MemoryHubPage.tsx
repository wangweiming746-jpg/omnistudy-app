import { useMemo, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { BookMarked, BookOpen, Edit3, Layers, Plus, Search, Trash2, Wand2, X } from 'lucide-react';
import { QaDeckDetail } from '../components/memory/QaDeckDetail';
import { VocabBatchAiPanel } from '../components/vocab/VocabBatchAiPanel';
import { VocabBookDetail } from '../components/vocab/VocabBookDetail';
import { VocabQuizMode } from '../components/vocab/VocabQuizMode';
import { VocabSearchPanel } from '../components/vocab/VocabSearchPanel';
import { db, getTodayStr } from '../db';
import type {
  AiSettings,
  Deck,
  SpeechVoiceGender,
  ToastType,
  VocabBook,
  VocabWord,
} from '../types';

interface MemoryHubPageProps {
  aiSettings: AiSettings;
  onChangeVoiceGender: (gender: SpeechVoiceGender) => void;
  onOpenAiSettings: () => void;
  onNotify: (message: string, type?: ToastType) => void;
  onConfirm: (title: string, message: string, action: () => void) => void;
}

type DeckKindFilter = 'all' | 'vocab' | 'qa';
type ActiveSelection = { kind: 'vocab'; id: string } | { kind: 'qa'; id: string } | null;

export function MemoryHubPage({
  aiSettings,
  onChangeVoiceGender,
  onOpenAiSettings,
  onNotify,
  onConfirm,
}: MemoryHubPageProps) {
  const vocabBooks = useLiveQuery(() => db.vocabBooks.orderBy('order').toArray(), [], []);
  const vocabWords = useLiveQuery(() => db.vocabWords.toArray(), [], []);
  const qaDecks = useLiveQuery(() => db.decks.toArray(), [], []);
  const qaCards = useLiveQuery(() => db.flashcards.toArray(), [], []);

  const [activeSubTab, setActiveSubTab] = useState<'decks' | 'search' | 'batch'>('decks');
  const [kindFilter, setKindFilter] = useState<DeckKindFilter>('all');
  const [selectedDeck, setSelectedDeck] = useState<ActiveSelection>(null);
  const [quizSession, setQuizSession] = useState<{
    bookId: string;
    queue: VocabWord[];
  } | null>(null);

  // Unified Create / Rename Deck Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newDeckKind, setNewDeckKind] = useState<'vocab' | 'qa'>('vocab');
  const [newDeckName, setNewDeckName] = useState('');
  const [newDeckDesc, setNewDeckDesc] = useState('');
  const [renaming, setRenaming] = useState<{
    kind: 'vocab' | 'qa';
    id: string;
    name: string;
  } | null>(null);

  const today = getTodayStr(0);

  const vocabStats = useMemo(() => {
    const map = new Map<string, { total: number; due: number; mastered: number }>();
    for (const w of vocabWords) {
      const cur = map.get(w.bookId) ?? { total: 0, due: 0, mastered: 0 };
      cur.total++;
      if (w.sm2.nextReviewDate <= today) cur.due++;
      if (w.sm2.status === 'mastered') cur.mastered++;
      map.set(w.bookId, cur);
    }
    return map;
  }, [vocabWords, today]);

  const qaStats = useMemo(() => {
    const map = new Map<string, { total: number; due: number }>();
    for (const c of qaCards) {
      const cur = map.get(c.deckId) ?? { total: 0, due: 0 };
      cur.total++;
      if (c.nextReview <= today) cur.due++;
      map.set(c.deckId, cur);
    }
    return map;
  }, [qaCards, today]);

  const activeVocabBook = useMemo(
    () =>
      selectedDeck?.kind === 'vocab'
        ? vocabBooks.find((b) => b.id === selectedDeck.id) ?? null
        : null,
    [selectedDeck, vocabBooks]
  );

  const activeQaDeck = useMemo(
    () =>
      selectedDeck?.kind === 'qa'
        ? qaDecks.find((d) => d.id === selectedDeck.id) ?? null
        : null,
    [selectedDeck, qaDecks]
  );

  const handleCreateDeck = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newDeckName.trim();
    if (!trimmed) return;

    if (newDeckKind === 'vocab') {
      await db.vocabBooks.add({
        id: `vbook_${Date.now()}`,
        name: trimmed,
        createdAt: today,
        order: vocabBooks.length + 1,
      });
    } else {
      await db.decks.add({
        id: `deck_${Date.now()}`,
        name: trimmed,
        description: newDeckDesc.trim() || '自訂問答卡學習牌組',
      });
    }

    setNewDeckName('');
    setNewDeckDesc('');
    setCreateOpen(false);
    onNotify(`已建立「${trimmed}」`);
  };

  const handleRenameSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!renaming) return;
    const trimmed = renaming.name.trim();
    if (!trimmed) return;

    if (renaming.kind === 'vocab') {
      await db.vocabBooks.update(renaming.id, { name: trimmed });
    } else {
      await db.decks.update(renaming.id, { name: trimmed });
    }
    setRenaming(null);
    onNotify('已更新牌組名稱');
  };

  const handleDeleteVocabBook = (book: VocabBook) => {
    onConfirm(
      '刪除牌組',
      `確定要刪除「${book.name}」與其中所有英文單字嗎？此操作無法復原。`,
      () => {
        void (async () => {
          await db.transaction('rw', [db.vocabBooks, db.vocabWords], async () => {
            await db.vocabBooks.delete(book.id);
            await db.vocabWords.where('bookId').equals(book.id).delete();
          });
          onNotify(`已刪除「${book.name}」`, 'info');
        })();
      }
    );
  };

  const handleDeleteQaDeck = (deck: Deck) => {
    onConfirm(
      '刪除問答牌組',
      `確定要刪除「${deck.name}」與其中的所有問答卡嗎？`,
      () => {
        void (async () => {
          await db.transaction('rw', [db.decks, db.flashcards], async () => {
            await db.decks.delete(deck.id);
            await db.flashcards.where('deckId').equals(deck.id).delete();
          });
          onNotify(`已刪除「${deck.name}」`, 'info');
        })();
      }
    );
  };

  if (quizSession) {
    const quizBook = vocabBooks.find((b) => b.id === quizSession.bookId) ?? {
      id: quizSession.bookId,
      name: '單字學習測驗',
      createdAt: '',
      order: 1,
    };

    return (
      <VocabQuizMode
        book={quizBook}
        initialQueue={quizSession.queue}
        aiSettings={aiSettings}
        onChangeVoiceGender={onChangeVoiceGender}
        onOpenSettings={onOpenAiSettings}
        onExit={() => setQuizSession(null)}
        onNotify={onNotify}
      />
    );
  }

  const totalDeckCount = vocabBooks.length + qaDecks.length;

  return (
    <div className="max-w-6xl mx-auto space-y-5 fade-in">
      {/* Top 3-Tab Navigation (Clean User-Friendly Labels) */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex w-full sm:w-auto bg-zinc-100 dark:bg-zinc-800 p-1 rounded-xl gap-0.5">
          <button
            type="button"
            onClick={() => setActiveSubTab('decks')}
            className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 sm:px-4 py-2 rounded-lg text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-all ${
              activeSubTab === 'decks'
                ? 'bg-white dark:bg-zinc-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
            }`}
          >
            <BookMarked className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span>我的牌組 ({totalDeckCount})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('search')}
            className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 sm:px-4 py-2 rounded-lg text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-all ${
              activeSubTab === 'search'
                ? 'bg-white dark:bg-zinc-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
            }`}
          >
            <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span>離線字典查詢</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('batch')}
            className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 sm:px-4 py-2 rounded-lg text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-all ${
              activeSubTab === 'batch'
                ? 'bg-white dark:bg-zinc-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
            }`}
          >
            <Wand2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span>AI 智慧生成</span>
          </button>
        </div>
      </div>

      {activeSubTab === 'batch' ? (
        <VocabBatchAiPanel
          books={vocabBooks}
          words={vocabWords}
          aiSettings={aiSettings}
          onNotify={onNotify}
          onOpenAiSettings={onOpenAiSettings}
          onOpenBookForStudy={(bookId) => {
            setSelectedDeck({ kind: 'vocab', id: bookId });
            setActiveSubTab('decks');
          }}
        />
      ) : activeSubTab === 'search' ? (
        <VocabSearchPanel
          books={vocabBooks}
          words={vocabWords}
          aiSettings={aiSettings}
          onNotify={onNotify}
          onWordAdded={(bookId) => {
            setSelectedDeck({ kind: 'vocab', id: bookId });
          }}
        />
      ) : activeVocabBook ? (
        <VocabBookDetail
          book={activeVocabBook}
          words={vocabWords.filter((w) => w.bookId === activeVocabBook.id)}
          voiceGender={aiSettings.voiceGender}
          onBack={() => setSelectedDeck(null)}
          onStartQuiz={(queue) => {
            setQuizSession({ bookId: activeVocabBook.id, queue });
          }}
          onNotify={onNotify}
        />
      ) : activeQaDeck ? (
        <QaDeckDetail
          deck={activeQaDeck}
          cards={qaCards.filter((c) => c.deckId === activeQaDeck.id)}
          onBack={() => setSelectedDeck(null)}
          onNotify={onNotify}
        />
      ) : (
        <div className="space-y-4 pb-36 md:pb-24">
          {/* Deck Type Filter Pills */}
          <div className="flex items-center gap-2">
            {(
              [
                { id: 'all', label: `全部 (${totalDeckCount})` },
                { id: 'vocab', label: `英文單字 (${vocabBooks.length})` },
                { id: 'qa', label: `自訂問答卡 (${qaDecks.length})` },
              ] as const
            ).map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setKindFilter(pill.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  kindFilter === pill.id
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:border-indigo-400'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>

          {totalDeckCount === 0 ? (
            <div className="bg-white dark:bg-zinc-900 border border-dashed border-zinc-300 dark:border-zinc-700 rounded-2xl p-10 text-center text-sm text-zinc-500">
              目前尚未建立任何牌組，點擊右下角「+ 建立新牌組」即可開始！
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {kindFilter !== 'qa' &&
                vocabBooks.map((book) => {
                  const stat = vocabStats.get(book.id) ?? { total: 0, due: 0, mastered: 0 };
                  return (
                    <div
                      key={`vocab-${book.id}`}
                      className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 flex flex-col justify-between shadow-2xs hover:border-indigo-400 dark:hover:border-indigo-600 transition-colors"
                    >
                      <div
                        onClick={() => setSelectedDeck({ kind: 'vocab', id: book.id })}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') setSelectedDeck({ kind: 'vocab', id: book.id });
                        }}
                        className="cursor-pointer space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-9 h-9 rounded-xl bg-violet-100 dark:bg-violet-500/20 text-violet-600 dark:text-violet-300 flex items-center justify-center shrink-0">
                              <BookOpen className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <h4 className="font-bold text-base truncate">{book.name}</h4>
                              <span className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full bg-violet-50 dark:bg-violet-500/15 text-violet-700 dark:text-violet-300">
                                英文單字
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400 pt-1">
                          <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                            {stat.total} 個單字
                          </span>
                          <span>待複習 {stat.due}</span>
                          <span>已熟記 {stat.mastered}</span>
                        </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setRenaming({ kind: 'vocab', id: book.id, name: book.name })
                            }
                            className="p-2 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                            title="重新命名"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteVocabBook(book)}
                            className="p-2 rounded-lg text-zinc-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            title="刪除牌組"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedDeck({ kind: 'vocab', id: book.id })}
                          className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs shrink-0"
                        >
                          開啟牌組
                        </button>
                      </div>
                    </div>
                  );
                })}

              {kindFilter !== 'vocab' &&
                qaDecks.map((deck) => {
                  const stat = qaStats.get(deck.id) ?? { total: 0, due: 0 };
                  return (
                    <div
                      key={`qa-${deck.id}`}
                      className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 flex flex-col justify-between shadow-2xs hover:border-indigo-400 dark:hover:border-indigo-600 transition-colors"
                    >
                      <div
                        onClick={() => setSelectedDeck({ kind: 'qa', id: deck.id })}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') setSelectedDeck({ kind: 'qa', id: deck.id });
                        }}
                        className="cursor-pointer space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0">
                              <Layers className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <h4 className="font-bold text-base truncate">{deck.name}</h4>
                              <span className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300">
                                自訂問答卡
                              </span>
                            </div>
                          </div>
                        </div>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 line-clamp-1">
                          {deck.description}
                        </p>
                        <div className="flex items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400">
                          <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                            {stat.total} 張卡片
                          </span>
                          <span>待複習 {stat.due}</span>
                        </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setRenaming({ kind: 'qa', id: deck.id, name: deck.name })
                            }
                            className="p-2 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                            title="重新命名"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteQaDeck(deck)}
                            className="p-2 rounded-lg text-zinc-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            title="刪除牌組"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedDeck({ kind: 'qa', id: deck.id })}
                          className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs shrink-0"
                        >
                          開啟牌組
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}

          {/* Floating Create Deck CTA (via Portal) */}
          {createPortal(
            <div className="fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] md:right-8 lg:bottom-8 z-30">
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-lg transition-transform hover:scale-105"
              >
                <Plus className="w-4 h-4" />
                建立新牌組
              </button>
            </div>,
            document.body
          )}
        </div>
      )}

      {/* Create Deck Modal (Choose Type: 英文單字 / 自訂問答卡) */}
      {createOpen &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
            <form
              onSubmit={(e) => void handleCreateDeck(e)}
              className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 fade-in"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold">建立新記憶牌組</h3>
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="text-zinc-400 hover:text-zinc-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setNewDeckKind('vocab')}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    newDeckKind === 'vocab'
                      ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-500/15 ring-1 ring-indigo-500'
                      : 'border-zinc-200 dark:border-zinc-700'
                  }`}
                >
                  <div className="text-xs font-bold">英文單字本</div>
                  <div className="text-[11px] text-zinc-500 mt-0.5">
                    例句填空、發音與 AI 問答
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setNewDeckKind('qa')}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    newDeckKind === 'qa'
                      ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-500/15 ring-1 ring-indigo-500'
                      : 'border-zinc-200 dark:border-zinc-700'
                  }`}
                >
                  <div className="text-xs font-bold">自訂問答卡</div>
                  <div className="text-[11px] text-zinc-500 mt-0.5">
                    通用正反面翻卡記憶
                  </div>
                </button>
              </div>

              <input
                required
                autoFocus
                value={newDeckName}
                onChange={(e) => setNewDeckName(e.target.value)}
                placeholder={
                  newDeckKind === 'vocab'
                    ? '牌組名稱（例：多益金色證書核心字）'
                    : '牌組名稱（例：統計學公式與觀念）'
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm"
              />

              {newDeckKind === 'qa' && (
                <input
                  value={newDeckDesc}
                  onChange={(e) => setNewDeckDesc(e.target.value)}
                  placeholder="簡短描述（選填）"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm"
                />
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs"
                >
                  建立牌組
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}

      {/* Rename Deck Modal */}
      {renaming &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
            <form
              onSubmit={(e) => void handleRenameSubmit(e)}
              className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4 fade-in"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold">重新命名牌組</h3>
                <button
                  type="button"
                  onClick={() => setRenaming(null)}
                  className="text-zinc-400 hover:text-zinc-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <input
                required
                autoFocus
                value={renaming.name}
                onChange={(e) => setRenaming({ ...renaming, name: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRenaming(null)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs"
                >
                  儲存
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}
    </div>
  );
}
