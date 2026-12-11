import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowLeftRight,
  Edit3,
  Eye,
  Info,
  ListOrdered,
  Shuffle,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { db, getTodayStr } from '../../db';
import type { SpeechVoiceGender, ToastType, VocabBook, VocabWord } from '../../types';
import { playWordAudio } from '../../utils/speech';
import { VocabWordDetailView } from './VocabWordDetailView';

interface VocabBookDetailProps {
  book: VocabBook;
  words: VocabWord[];
  voiceGender: SpeechVoiceGender;
  onBack: () => void;
  onStartQuiz: (queue: VocabWord[], mode: 'sequential' | 'random') => void;
  onNotify: (message: string, type?: ToastType) => void;
}

type StatusFilter = 'all' | 'due' | 'mastered';

export function VocabBookDetail({
  book,
  words,
  voiceGender,
  onBack,
  onStartQuiz,
  onNotify,
}: VocabBookDetailProps) {
  const [showRecords, setShowRecords] = useState(true);
  const [displayMode, setDisplayMode] = useState<'zhFirst' | 'enFirst'>('zhFirst');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [editMode, setEditMode] = useState(false);

  const [revealedIds, setRevealedIds] = useState<Set<string>>(new Set());
  const [detailWord, setDetailWord] = useState<VocabWord | null>(null);
  const [orderModalOpen, setOrderModalOpen] = useState(false);

  const today = getTodayStr(0);

  const filteredWords = useMemo(() => {
    return words.filter((w) => {
      if (statusFilter === 'due') return w.sm2.nextReviewDate <= today && w.sm2.status !== 'mastered';
      if (statusFilter === 'mastered') return w.sm2.status === 'mastered';
      return true;
    });
  }, [words, statusFilter, today]);

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleDeleteWord = async (word: VocabWord) => {
    await db.vocabWords.delete(word.id);
    onNotify(`已移除「${word.word}」`, 'info');
  };

  const launchQuiz = (mode: 'sequential' | 'random') => {
    const pool = filteredWords.length > 0 ? [...filteredWords] : [...words];
    if (pool.length === 0) {
      onNotify('這個單字本還沒有單字，請先查字並新增！', 'info');
      setOrderModalOpen(false);
      return;
    }
    if (mode === 'random') {
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
    }
    setOrderModalOpen(false);
    onStartQuiz(pool, mode);
  };

  const statusBadge = (w: VocabWord) => {
    if (w.sm2.status === 'mastered') {
      return (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
          已熟記
        </span>
      );
    }
    if (w.sm2.status === 'learning') {
      return (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
          複習中
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
        新單字
      </span>
    );
  };

  return (
    <div className="space-y-4 pb-36 lg:pb-24">
      {/* Top Toolbar */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onBack}
              className="p-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700"
              aria-label="返回單字本列表"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h3 className="font-bold text-base">{book.name}</h3>
              <p className="text-xs text-zinc-400">共 {words.length} 個單字</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setEditMode((e) => !e)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
              editMode
                ? 'border-rose-500 bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400'
                : 'border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800'
            }`}
          >
            <Edit3 className="w-3.5 h-3.5" />
            {editMode ? '完成編輯' : '編輯'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => setShowRecords((v) => !v)}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
              showRecords
                ? 'border-violet-500 bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300'
                : 'border-zinc-200 dark:border-zinc-700 text-zinc-500'
            }`}
          >
            學習記錄 {showRecords ? 'ON' : 'OFF'}
          </button>

          <button
            type="button"
            onClick={() => {
              setDisplayMode((m) => (m === 'zhFirst' ? 'enFirst' : 'zhFirst'));
              setRevealedIds(new Set());
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-violet-500" />
            {displayMode === 'zhFirst' ? '先顯示中文' : '先顯示英文'}
          </button>

          <div className="flex bg-zinc-100 dark:bg-zinc-800 p-0.5 rounded-xl text-xs">
            {(
              [
                { id: 'all', label: '全部' },
                { id: 'due', label: '待複習' },
                { id: 'mastered', label: '已熟記' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className={`px-3 py-1 rounded-lg font-medium ${
                  statusFilter === f.id
                    ? 'bg-white dark:bg-zinc-900 text-violet-600 dark:text-violet-400 shadow-2xs'
                    : 'text-zinc-500'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Word Cards */}
      {filteredWords.length === 0 ? (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-10 text-center text-xs text-zinc-400">
          此篩選條件下尚無單字
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredWords.map((w) => {
            const isRevealed = revealedIds.has(w.id);

            return (
              <div
                key={w.id}
                className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3 shadow-2xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300">
                      {w.levelTag || '自訂'}
                    </span>
                    <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                      {w.partOfSpeech}
                    </span>
                    {showRecords && statusBadge(w)}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setDetailWord(w)}
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-violet-600 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                      title="單字詳情"
                    >
                      <Info className="w-4 h-4" />
                    </button>
                    {editMode && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteWord(w)}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        title="刪除單字"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {displayMode === 'zhFirst' ? (
                  <>
                    <div>
                      <div className="text-base font-bold text-zinc-900 dark:text-white">
                        {w.meaningZh}
                      </div>
                      {w.mainExampleZh && (
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 line-clamp-2">
                          {w.mainExampleZh}
                        </p>
                      )}
                    </div>

                    {isRevealed ? (
                      <div className="rounded-xl bg-violet-50/70 dark:bg-violet-500/10 border border-violet-200/80 dark:border-violet-800/40 p-3 flex items-center justify-between gap-2">
                        <div
                          onClick={() => toggleReveal(w.id)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') toggleReveal(w.id);
                          }}
                          className="cursor-pointer min-w-0 flex-1"
                        >
                          <div className="font-bold text-base text-violet-700 dark:text-violet-300">
                            {w.word}
                          </div>
                          {w.phonetic && (
                            <div className="text-[11px] font-mono text-zinc-500">{w.phonetic}</div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => void playWordAudio(w.audioUrl, w.word, voiceGender)}
                          className="p-2 rounded-lg bg-white dark:bg-zinc-900 text-violet-600 dark:text-violet-300 shadow-2xs"
                          title="聽發音"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => toggleReveal(w.id)}
                        className="w-full py-2.5 px-3 rounded-xl bg-zinc-200/80 hover:bg-zinc-300/80 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        點擊查看拼寫
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-lg font-bold text-zinc-900 dark:text-white">
                          {w.word}
                        </div>
                        {w.phonetic && (
                          <div className="text-xs font-mono text-zinc-500">{w.phonetic}</div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void playWordAudio(w.audioUrl, w.word, voiceGender)}
                        className="p-2 rounded-xl bg-violet-50 dark:bg-violet-500/15 text-violet-600 dark:text-violet-300"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                    </div>

                    {isRevealed ? (
                      <div
                        onClick={() => toggleReveal(w.id)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') toggleReveal(w.id);
                        }}
                        className="rounded-xl bg-zinc-50 dark:bg-zinc-800/60 p-3 cursor-pointer"
                      >
                        <div className="text-sm font-semibold">{w.meaningZh}</div>
                        {w.explanationZh && (
                          <p className="text-xs text-zinc-500 mt-1 line-clamp-2">
                            {w.explanationZh}
                          </p>
                        )}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => toggleReveal(w.id)}
                        className="w-full py-2.5 px-3 rounded-xl bg-zinc-200/80 hover:bg-zinc-300/80 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        點擊查看中文釋義
                      </button>
                    )}
                  </>
                )}

                {showRecords && (
                  <div className="flex items-center justify-between text-[11px] text-zinc-400 pt-1 border-t border-zinc-100 dark:border-zinc-800">
                    <span>複習次數：{w.sm2.repetition}</span>
                    <span>下次複習：{w.sm2.nextReviewDate}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Fixed Bottom Full-Width Violet Study CTA (via Portal to guarantee viewport anchoring) */}
      {createPortal(
        <div className="fixed inset-x-0 lg:left-64 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] lg:bottom-5 px-4 z-30 pointer-events-none">
          <div className="max-w-4xl mx-auto pointer-events-auto">
            <button
              type="button"
              onClick={() => setOrderModalOpen(true)}
              className="w-full py-3.5 px-6 rounded-2xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-bold shadow-xl transition-colors"
            >
              單獨學習這個單字本 ({filteredWords.length}個字)
            </button>
          </div>
        </div>,
        document.body
      )}

      {/* Study Order Modal */}
      {orderModalOpen &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4 fade-in">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold">設定學習順序</h3>
                <button
                  type="button"
                  onClick={() => setOrderModalOpen(false)}
                  className="text-zinc-400 hover:text-zinc-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                即將測驗「{book.name}」中的 {filteredWords.length || words.length} 個單字，請選擇出題方式：
              </p>
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => launchQuiz('sequential')}
                  className="w-full flex items-center gap-3 p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-700 hover:border-violet-500 hover:bg-violet-50/50 dark:hover:bg-violet-500/10 text-left transition-colors"
                >
                  <div className="w-9 h-9 rounded-xl bg-violet-100 dark:bg-violet-500/20 text-violet-600 dark:text-violet-300 flex items-center justify-center shrink-0">
                    <ListOrdered className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold">按順序學習</div>
                    <div className="text-[11px] text-zinc-400">依照單字本列表順序依序練習</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => launchQuiz('random')}
                  className="w-full flex items-center gap-3 p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-700 hover:border-violet-500 hover:bg-violet-50/50 dark:hover:bg-violet-500/10 text-left transition-colors"
                >
                  <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0">
                    <Shuffle className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold">隨機學習</div>
                    <div className="text-[11px] text-zinc-400">打亂順序強化主動提取記憶</div>
                  </div>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Detail Modal */}
      {detailWord &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl max-h-[88vh] overflow-y-auto fade-in">
              <div className="flex justify-end mb-2">
                <button
                  type="button"
                  onClick={() => setDetailWord(null)}
                  className="p-1 text-zinc-400 hover:text-zinc-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <VocabWordDetailView word={detailWord} voiceGender={voiceGender} />
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
