import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { BookMarked, Search } from 'lucide-react';
import { VocabBookDetail } from '../components/vocab/VocabBookDetail';
import { VocabBooksOverview } from '../components/vocab/VocabBooksOverview';
import { VocabQuizMode } from '../components/vocab/VocabQuizMode';
import { VocabSearchPanel } from '../components/vocab/VocabSearchPanel';
import { db } from '../db';
import type { AiSettings, SpeechVoiceGender, ToastType, VocabWord } from '../types';

interface VocabPageProps {
  aiSettings: AiSettings;
  onChangeVoiceGender: (gender: SpeechVoiceGender) => void;
  onOpenAiSettings: () => void;
  onNotify: (message: string, type?: ToastType) => void;
  onConfirm: (title: string, message: string, action: () => void) => void;
}

export function VocabPage({
  aiSettings,
  onChangeVoiceGender,
  onOpenAiSettings,
  onNotify,
  onConfirm,
}: VocabPageProps) {
  const books = useLiveQuery(() => db.vocabBooks.orderBy('order').toArray(), [], []);
  const words = useLiveQuery(() => db.vocabWords.toArray(), [], []);

  const [activeSubTab, setActiveSubTab] = useState<'books' | 'search'>('books');
  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  const [quizSession, setQuizSession] = useState<{
    bookId: string;
    queue: VocabWord[];
  } | null>(null);

  const selectedBook = useMemo(
    () => books.find((b) => b.id === selectedBookId) ?? null,
    [books, selectedBookId]
  );

  const selectedBookWords = useMemo(
    () => words.filter((w) => w.bookId === selectedBookId),
    [words, selectedBookId]
  );

  if (quizSession) {
    const quizBook = books.find((b) => b.id === quizSession.bookId) ?? {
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

  return (
    <div className="max-w-6xl mx-auto space-y-5 fade-in">
      {/* Top Sub-Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex bg-zinc-100 dark:bg-zinc-800 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => {
              setActiveSubTab('books');
            }}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
              activeSubTab === 'books'
                ? 'bg-white dark:bg-zinc-900 text-violet-600 dark:text-violet-400 shadow-xs'
                : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
            }`}
          >
            <BookMarked className="w-4 h-4" />
            我的單字本 ({books.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('search')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
              activeSubTab === 'search'
                ? 'bg-white dark:bg-zinc-900 text-violet-600 dark:text-violet-400 shadow-xs'
                : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
            }`}
          >
            <Search className="w-4 h-4" />
            搜尋單字與新增
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenAiSettings}
          className="text-xs px-3 py-1.5 rounded-full border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 hover:border-violet-400"
        >
          AI 模式：{aiSettings.mode === 'routeB' ? '路線 B (Gemini API)' : '路線 A (免 API)'}
        </button>
      </div>

      {activeSubTab === 'search' ? (
        <VocabSearchPanel
          books={books}
          words={words}
          aiSettings={aiSettings}
          onNotify={onNotify}
          onOpenAiSettings={onOpenAiSettings}
          onWordAdded={(bookId) => {
            setSelectedBookId(bookId);
          }}
        />
      ) : selectedBook ? (
        <VocabBookDetail
          book={selectedBook}
          words={selectedBookWords}
          voiceGender={aiSettings.voiceGender}
          onBack={() => setSelectedBookId(null)}
          onStartQuiz={(queue) => {
            setQuizSession({ bookId: selectedBook.id, queue });
          }}
          onNotify={onNotify}
        />
      ) : (
        <VocabBooksOverview
          books={books}
          words={words}
          onSelectBook={(bookId) => setSelectedBookId(bookId)}
          onNotify={onNotify}
          onConfirm={onConfirm}
        />
      )}
    </div>
  );
}
