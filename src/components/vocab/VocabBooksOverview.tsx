import { useMemo, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, Edit3, Plus, Trash2, X } from 'lucide-react';
import { db, getTodayStr } from '../../db';
import type { ToastType, VocabBook, VocabWord } from '../../types';

interface VocabBooksOverviewProps {
  books: VocabBook[];
  words: VocabWord[];
  onSelectBook: (bookId: string) => void;
  onNotify: (message: string, type?: ToastType) => void;
  onConfirm: (title: string, message: string, action: () => void) => void;
}

export function VocabBooksOverview({
  books,
  words,
  onSelectBook,
  onNotify,
  onConfirm,
}: VocabBooksOverviewProps) {
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [editingBook, setEditingBook] = useState<VocabBook | null>(null);
  const [editName, setEditName] = useState('');

  const today = getTodayStr(0);

  const statsByBook = useMemo(() => {
    const map = new Map<string, { total: number; due: number; mastered: number }>();
    for (const w of words) {
      const cur = map.get(w.bookId) ?? { total: 0, due: 0, mastered: 0 };
      cur.total++;
      if (w.sm2.nextReviewDate <= today) cur.due++;
      if (w.sm2.status === 'mastered') cur.mastered++;
      map.set(w.bookId, cur);
    }
    return map;
  }, [words, today]);

  const handleCreateBook = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    await db.vocabBooks.add({
      id: `vbook_${Date.now()}`,
      name: trimmed,
      createdAt: getTodayStr(0),
      order: books.length + 1,
    });
    setNewName('');
    setCreateOpen(false);
    onNotify(`已建立單字本「${trimmed}」`);
  };

  const handleRenameBook = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingBook) return;
    const trimmed = editName.trim();
    if (!trimmed) return;
    await db.vocabBooks.update(editingBook.id, { name: trimmed });
    setEditingBook(null);
    onNotify('已更新單字本名稱');
  };

  const handleDeleteBook = (book: VocabBook) => {
    onConfirm(
      '刪除單字本',
      `確定要刪除「${book.name}」與其中所有單字嗎？此操作無法復原。`,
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

  return (
    <div className="space-y-5 pb-36 md:pb-24">
      {books.length === 0 ? (
        <div className="bg-white dark:bg-zinc-900 border border-dashed border-zinc-300 dark:border-zinc-700 rounded-2xl p-10 text-center space-y-3">
          <p className="text-sm text-zinc-500">目前尚未建立任何單字本，點擊右下角立即建立！</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {books.map((book) => {
            const stat = statsByBook.get(book.id) ?? { total: 0, due: 0, mastered: 0 };
            return (
              <div
                key={book.id}
                className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 flex flex-col justify-between shadow-2xs hover:border-violet-400 dark:hover:border-violet-600 transition-colors"
              >
                <div
                  onClick={() => onSelectBook(book.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') onSelectBook(book.id);
                  }}
                  className="cursor-pointer space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-violet-100 dark:bg-violet-500/20 text-violet-600 dark:text-violet-300 flex items-center justify-center shrink-0">
                        <BookOpen className="w-4 h-4" />
                      </div>
                      <h4 className="font-bold text-base truncate">{book.name}</h4>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400 pt-1">
                    <span className="font-semibold text-violet-600 dark:text-violet-400">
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
                      onClick={() => {
                        setEditingBook(book);
                        setEditName(book.name);
                      }}
                      className="p-2 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                      title="重新命名"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteBook(book)}
                      className="p-2 rounded-lg text-zinc-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      title="刪除單字本"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectBook(book.id)}
                    className="px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold shrink-0"
                  >
                    開啟單字本
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Bottom-Right Viewport-Fixed Create Button (via Portal to avoid transform containing blocks) */}
      {createPortal(
        <div className="fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] md:right-8 lg:bottom-8 z-30">
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold shadow-lg transition-transform hover:scale-105"
          >
            <Plus className="w-4 h-4" />
            建立新單字本
          </button>
        </div>,
        document.body
      )}

      {/* Create Modal */}
      {createOpen &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
            <form
              onSubmit={(e) => void handleCreateBook(e)}
              className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4 fade-in"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold">建立新單字本</h3>
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="text-zinc-400 hover:text-zinc-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <input
                required
                autoFocus
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="輸入單字本名稱（例：多益金色證書核心字）"
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold"
                >
                  建立
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}

      {/* Rename Modal */}
      {editingBook &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
            <form
              onSubmit={(e) => void handleRenameBook(e)}
              className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4 fade-in"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold">重新命名單字本</h3>
                <button
                  type="button"
                  onClick={() => setEditingBook(null)}
                  className="text-zinc-400 hover:text-zinc-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <input
                required
                autoFocus
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingBook(null)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold"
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
