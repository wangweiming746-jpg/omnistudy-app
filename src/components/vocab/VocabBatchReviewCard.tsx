import { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  PlusCircle,
  Volume2,
} from 'lucide-react';
import type { BatchReviewItem, SpeechVoiceGender, VocabBook } from '../../types';
import { playWordAudio } from '../../utils/speech';

interface VocabBatchReviewCardProps {
  item: BatchReviewItem;
  books: VocabBook[];
  voiceGender: SpeechVoiceGender;
  onChange: (uid: string, updater: (prev: BatchReviewItem) => BatchReviewItem) => void;
  onRequestCreateBookForCard: (uid: string) => void;
  onImportSingle: (uid: string) => Promise<void>;
}

const CREATE_BOOK_SENTINEL = '__create_new_book__';

export function VocabBatchReviewCard({
  item,
  books,
  voiceGender,
  onChange,
  onRequestCreateBookForCard,
  onImportSingle,
}: VocabBatchReviewCardProps) {
  const [editMeaningExpanded, setEditMeaningExpanded] = useState(false);
  const [isSavingSingle, setIsSavingSingle] = useState(false);

  const isImported = Boolean(item.importedToBookName);

  const handleSelectMeaning = (meaningId: string) => {
    const found = item.meanings.find((m) => m.id === meaningId);
    if (!found) return;
    onChange(item.uid, (prev) => ({
      ...prev,
      selectedMeaningId: found.id,
      customPartOfSpeech: found.partOfSpeech,
      customMeaningZh: found.meaningZh,
      customExplanationZh: found.explanationZh,
    }));
  };

  const handleSelectMainExample = (exId: string) => {
    onChange(item.uid, (prev) => ({
      ...prev,
      mainExampleId: exId,
      extraExampleIds: prev.extraExampleIds.filter((id) => id !== exId),
    }));
  };

  const handleToggleExtraExample = (exId: string) => {
    if (exId === item.mainExampleId) return;
    onChange(item.uid, (prev) => ({
      ...prev,
      extraExampleIds: prev.extraExampleIds.includes(exId)
        ? prev.extraExampleIds.filter((id) => id !== exId)
        : [...prev.extraExampleIds, exId],
    }));
  };

  const handleBookSelect = (value: string) => {
    if (value === CREATE_BOOK_SENTINEL) {
      onRequestCreateBookForCard(item.uid);
      return;
    }
    onChange(item.uid, (prev) => ({ ...prev, targetBookId: value }));
  };

  const handleSingleClick = async () => {
    setIsSavingSingle(true);
    try {
      await onImportSingle(item.uid);
    } finally {
      setIsSavingSingle(false);
    }
  };

  return (
    <div
      className={`rounded-2xl border p-4 sm:p-5 space-y-4 transition-colors shadow-2xs ${
        isImported
          ? 'bg-emerald-50/40 dark:bg-emerald-950/15 border-emerald-300 dark:border-emerald-800/60'
          : item.selected
            ? 'bg-white dark:bg-zinc-900 border-violet-300 dark:border-violet-700/70'
            : 'bg-zinc-50/70 dark:bg-zinc-900/50 border-zinc-200 dark:border-zinc-800 opacity-80'
      }`}
    >
      {/* Top Row: Checkbox + Word Header + Book Selector */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-zinc-100 dark:border-zinc-800">
        <div className="flex items-start gap-3 min-w-0">
          <input
            type="checkbox"
            disabled={isImported}
            checked={item.selected && !isImported}
            onChange={(e) =>
              onChange(item.uid, (prev) => ({ ...prev, selected: e.target.checked }))
            }
            className="mt-1.5 w-4 h-4 rounded accent-violet-600 shrink-0"
            aria-label={`勾選 ${item.word}`}
          />

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-lg font-bold text-zinc-900 dark:text-white">{item.word}</h4>
              {item.phonetic && (
                <span className="text-xs font-mono text-zinc-500">{item.phonetic}</span>
              )}
              {item.levelTag && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300">
                  {item.levelTag}
                </span>
              )}
              <button
                type="button"
                onClick={() => void playWordAudio(item.audioUrl, item.word, voiceGender)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-[11px] font-medium text-zinc-700 dark:text-zinc-200"
                title="試聽發音"
              >
                <Volume2 className="w-3.5 h-3.5 text-violet-500" />
                試聽
              </button>
              {isImported && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  已加入《{item.importedToBookName}》
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Individual Target Book Selector */}
        <div className="flex items-center gap-2 shrink-0">
          <label
            htmlFor={`book-select-${item.uid}`}
            className="inline-flex items-center gap-1 text-xs font-semibold text-violet-700 dark:text-violet-300 whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5" />
            加入至單字本：
          </label>
          <select
            id={`book-select-${item.uid}`}
            disabled={isImported}
            value={item.targetBookId}
            onChange={(e) => handleBookSelect(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-violet-300 dark:border-violet-700 bg-violet-50/50 dark:bg-violet-950/30 text-xs font-semibold text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500 disabled:opacity-60"
          >
            {books.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
            <option value={CREATE_BOOK_SENTINEL}>+ 建立新單字本...</option>
          </select>
        </div>
      </div>

      {/* Candidate Meanings */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
            自選釋義（單選）
          </span>
          <button
            type="button"
            disabled={isImported}
            onClick={() => setEditMeaningExpanded((v) => !v)}
            className="inline-flex items-center gap-1 text-[11px] text-violet-600 dark:text-violet-400 hover:underline disabled:opacity-50"
          >
            {editMeaningExpanded ? (
              <>
                收合微調 <ChevronUp className="w-3.5 h-3.5" />
              </>
            ) : (
              <>
                微調釋義文字 <ChevronDown className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {item.meanings.map((m) => {
            const active = item.selectedMeaningId === m.id;
            return (
              <button
                key={m.id}
                type="button"
                disabled={isImported}
                onClick={() => handleSelectMeaning(m.id)}
                className={`px-3 py-2 rounded-xl border text-left text-xs transition-all ${
                  active
                    ? 'border-violet-500 bg-violet-50 dark:bg-violet-500/15 ring-1 ring-violet-500'
                    : 'border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800/50'
                } disabled:opacity-70`}
              >
                <span className="font-semibold text-violet-700 dark:text-violet-300 mr-1.5">
                  {m.partOfSpeech}
                </span>
                <span className="font-bold text-zinc-900 dark:text-white">{m.meaningZh}</span>
                {m.definitionEn && (
                  <span className="block text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 line-clamp-1">
                    {m.definitionEn}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {editMeaningExpanded && (
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 bg-zinc-50 dark:bg-zinc-800/50 p-3 rounded-xl border border-zinc-200 dark:border-zinc-700">
            <input
              value={item.customPartOfSpeech}
              disabled={isImported}
              onChange={(e) =>
                onChange(item.uid, (prev) => ({ ...prev, customPartOfSpeech: e.target.value }))
              }
              placeholder="詞性"
              className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
            />
            <input
              value={item.customMeaningZh}
              disabled={isImported}
              onChange={(e) =>
                onChange(item.uid, (prev) => ({ ...prev, customMeaningZh: e.target.value }))
              }
              placeholder="中文核心釋義"
              className="sm:col-span-4 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
            />
            <input
              value={item.customExplanationZh}
              disabled={isImported}
              onChange={(e) =>
                onChange(item.uid, (prev) => ({ ...prev, customExplanationZh: e.target.value }))
              }
              placeholder="細節用法說明"
              className="sm:col-span-6 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
            />
          </div>
        )}
      </div>

      {/* Candidate Examples */}
      <div className="space-y-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 block">
          自選例句（單選主測驗填空句 ＋ 複選其他例句）
        </span>

        {item.examples.length === 0 ? (
          <p className="text-xs text-zinc-400">此單字尚未產生候選例句</p>
        ) : (
          <div className="space-y-2">
            {item.examples.map((ex) => {
              const isMain = item.mainExampleId === ex.id;
              const isExtra = item.extraExampleIds.includes(ex.id);
              return (
                <div
                  key={ex.id}
                  className={`rounded-xl border p-3 space-y-1.5 text-xs ${
                    isMain
                      ? 'border-violet-400 bg-violet-50/40 dark:bg-violet-500/10'
                      : isExtra
                        ? 'border-indigo-300 dark:border-indigo-700 bg-indigo-50/20 dark:bg-indigo-950/20'
                        : 'border-zinc-200 dark:border-zinc-800'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <label className="inline-flex items-center gap-1.5 font-semibold text-violet-700 dark:text-violet-300 cursor-pointer">
                        <input
                          type="radio"
                          disabled={isImported}
                          name={`main-ex-${item.uid}`}
                          checked={isMain}
                          onChange={() => handleSelectMainExample(ex.id)}
                          className="accent-violet-600"
                        />
                        主測驗例句
                      </label>
                      <label
                        className={`inline-flex items-center gap-1.5 cursor-pointer ${
                          isMain ? 'opacity-40 cursor-not-allowed' : 'text-zinc-600 dark:text-zinc-300'
                        }`}
                      >
                        <input
                          type="checkbox"
                          disabled={isImported || isMain}
                          checked={isExtra}
                          onChange={() => handleToggleExtraExample(ex.id)}
                          className="accent-indigo-600 rounded"
                        />
                        收入其他例句
                      </label>
                    </div>
                    <span className="text-[10px] text-zinc-400">
                      [{ex.sourceTag}] · {ex.contextHint}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-zinc-900 dark:text-white">{ex.en}</p>
                  <p className="text-zinc-500 dark:text-zinc-400">{ex.zh}</p>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Forms & Etymology + Single Import Footer */}
      <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="text-[11px] text-zinc-500 dark:text-zinc-400 space-y-0.5 min-w-0">
          {item.forms && (
            <div className="truncate">
              <strong className="text-zinc-600 dark:text-zinc-300">變化形式：</strong>
              {item.forms}
            </div>
          )}
          {item.etymology && (
            <div className="line-clamp-1">
              <strong className="text-zinc-600 dark:text-zinc-300">字源：</strong>
              {item.etymology}
            </div>
          )}
        </div>

        <button
          type="button"
          disabled={isImported || isSavingSingle}
          onClick={() => void handleSingleClick()}
          className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold shrink-0 transition-colors ${
            isImported
              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 cursor-default'
              : 'bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 text-white dark:text-zinc-900'
          }`}
        >
          {isImported ? (
            <>
              <CheckCircle2 className="w-4 h-4" />
              已加入《{item.importedToBookName}》
            </>
          ) : (
            <>
              <PlusCircle className="w-4 h-4" />
              {isSavingSingle ? '加入中...' : '單獨加入此字'}
            </>
          )}
        </button>
      </div>
    </div>
  );
}
