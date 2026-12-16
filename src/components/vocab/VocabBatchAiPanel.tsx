import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Copy,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  Square,
  Wand2,
  X,
} from 'lucide-react';
import { db, getTodayStr } from '../../db';
import type {
  AiSettings,
  BatchGeneratedWord,
  BatchReviewItem,
  ToastType,
  VocabBook,
  VocabWord,
} from '../../types';
import { fetchWordAudioQuietly } from '../../utils/dictionaryApi';
import {
  buildBatchAiPrompt,
  callServerBatchAiEnrich,
  parseBatchAiJson,
} from '../../utils/vocabAi';
import { VocabBatchReviewCard } from './VocabBatchReviewCard';

interface VocabBatchAiPanelProps {
  books: VocabBook[];
  words: VocabWord[];
  aiSettings: AiSettings;
  onNotify: (message: string, type?: ToastType) => void;
  onOpenAiSettings: () => void;
  onOpenBookForStudy: (bookId: string) => void;
}

const CHUNK_SIZE = 5;
const RECOMMENDED_MAX_WORDS = 30;

function parseInputWords(raw: string): string[] {
  const tokens = raw
    .split(/[\n,，;；]+/)
    .map((t) => t.trim().replace(/\s+/g, ' '))
    .filter(Boolean);

  const seen = new Set<string>();
  const unique: string[] = [];
  for (const token of tokens) {
    const key = token.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(token);
    }
  }
  return unique;
}

export function VocabBatchAiPanel({
  books,
  words,
  aiSettings,
  onNotify,
  onOpenAiSettings,
  onOpenBookForStudy,
}: VocabBatchAiPanelProps) {
  // Stage 1: Input & Deduplication
  const [rawInput, setRawInput] = useState('');
  const [parsedWords, setParsedWords] = useState<string[]>([]);
  const [skipExisting, setSkipExisting] = useState(true);

  // Stage 2: Route B chunking & Route A JSON
  const [isGenerating, setIsGenerating] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{ current: number; total: number } | null>(
    null
  );
  const [failedWords, setFailedWords] = useState<string[]>([]);
  const [routeAJson, setRouteAJson] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  // Stage 3: Review & Per-word Distribution
  const [reviewItems, setReviewItems] = useState<BatchReviewItem[]>([]);
  const [defaultBookId, setDefaultBookId] = useState<string>('');

  // Quick Create Book Modal
  const [createBookModalOpen, setCreateBookModalOpen] = useState(false);
  const [createBookForUid, setCreateBookForUid] = useState<string | null>(null);
  const [newBookName, setNewBookName] = useState('');

  // Stage 4: Result Summary
  const [isBatchImporting, setIsBatchImporting] = useState(false);
  const [importSummary, setImportSummary] = useState<Array<{
    bookId: string;
    bookName: string;
    count: number;
  }> | null>(null);

  useEffect(() => {
    if (!defaultBookId && books.length > 0) {
      setDefaultBookId(books[0].id);
    }
  }, [books, defaultBookId]);

  useEffect(() => {
    setParsedWords(parseInputWords(rawInput));
  }, [rawInput]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const bookNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const b of books) map.set(b.id, b.name);
    return map;
  }, [books]);

  const existingWordMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const w of words) {
      const key = w.word.trim().toLowerCase();
      if (!map.has(key)) {
        map.set(key, bookNameMap.get(w.bookId) ?? '既有單字本');
      }
    }
    return map;
  }, [words, bookNameMap]);

  const wordsToGenerate = useMemo(() => {
    if (!skipExisting) return parsedWords;
    return parsedWords.filter((w) => !existingWordMap.has(w.toLowerCase()));
  }, [parsedWords, skipExisting, existingWordMap]);

  const handleRemoveParsedWord = (wordToRemove: string) => {
    const remaining = parsedWords.filter(
      (w) => w.toLowerCase() !== wordToRemove.toLowerCase()
    );
    setRawInput(remaining.join('\n'));
  };

  const toReviewItem = (gen: BatchGeneratedWord, fallbackBookId: string): BatchReviewItem => {
    const firstMeaning = gen.meanings[0];
    const firstEx = gen.examples[0];
    return {
      ...gen,
      uid: `rev_${gen.word.toLowerCase()}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      selected: true,
      targetBookId: fallbackBookId,
      selectedMeaningId: firstMeaning?.id ?? '',
      customPartOfSpeech: firstMeaning?.partOfSpeech ?? 'n.',
      customMeaningZh: firstMeaning?.meaningZh ?? '',
      customExplanationZh: firstMeaning?.explanationZh ?? '',
      mainExampleId: firstEx?.id ?? '',
      extraExampleIds: gen.examples.slice(1).map((e) => e.id),
      importedToBookName: null,
    };
  };

  const enrichAudioInBackground = (items: BatchReviewItem[]) => {
    for (const item of items) {
      void fetchWordAudioQuietly(item.word).then(({ audioUrl, phonetic }) => {
        if (!audioUrl && !phonetic) return;
        setReviewItems((prev) =>
          prev.map((cur) =>
            cur.uid === item.uid
              ? {
                  ...cur,
                  audioUrl: cur.audioUrl || audioUrl,
                  phonetic: cur.phonetic || phonetic,
                }
              : cur
          )
        );
      });
    }
  };

  const ensureTargetBookId = async (): Promise<string> => {
    if (defaultBookId && books.some((b) => b.id === defaultBookId)) return defaultBookId;
    if (books.length > 0) return books[0].id;
    const autoBook: VocabBook = {
      id: `vbook_${Date.now()}`,
      name: '我的 AI 單字本',
      createdAt: getTodayStr(0),
      order: 1,
    };
    await db.vocabBooks.add(autoBook);
    setDefaultBookId(autoBook.id);
    return autoBook.id;
  };

  const runRouteBGeneration = async (targetList: string[], appendToExisting = false) => {
    if (targetList.length === 0) {
      onNotify('沒有需要生成的單字（可能皆已存在或尚未輸入）', 'info');
      return;
    }

    const fallbackBookId = await ensureTargetBookId();
    const chunks: string[][] = [];
    for (let i = 0; i < targetList.length; i += CHUNK_SIZE) {
      chunks.push(targetList.slice(i, i + CHUNK_SIZE));
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setIsGenerating(true);
    setImportSummary(null);
    if (!appendToExisting) {
      setReviewItems([]);
    }
    setFailedWords([]);
    setBatchProgress({ current: 0, total: chunks.length });

    const newFailures: string[] = [];

    for (let idx = 0; idx < chunks.length; idx++) {
      if (controller.signal.aborted) {
        newFailures.push(...chunks.slice(idx).flat());
        break;
      }

      const chunk = chunks[idx];
      setBatchProgress({ current: idx + 1, total: chunks.length });

      try {
        const generated = await callServerBatchAiEnrich(
          chunk,
          aiSettings.pin,
          controller.signal
        );
        const mapped = generated.map((g) => toReviewItem(g, fallbackBookId));
        setReviewItems((prev) => [...prev, ...mapped]);
        enrichAudioInBackground(mapped);
      } catch (err) {
        if (controller.signal.aborted) {
          newFailures.push(...chunks.slice(idx).flat());
          break;
        }
        newFailures.push(...chunk);
        onNotify(
          err instanceof Error ? `第 ${idx + 1} 批失敗：${err.message}` : `第 ${idx + 1} 批生成失敗`,
          'error'
        );
      }
    }

    setFailedWords(newFailures);
    setIsGenerating(false);
    setBatchProgress(null);
    abortRef.current = null;

    if (newFailures.length === 0) {
      onNotify(`已完成 ${targetList.length} 個單字的批次 AI 生成！`);
    } else {
      onNotify(`已完成可處理批次，另有 ${newFailures.length} 個單字可點擊重試`, 'info');
    }
  };

  const handleCancelGeneration = () => {
    abortRef.current?.abort();
    onNotify('已中止後續批次請求，保留已生成之單字', 'info');
  };

  const handleCopyRouteAPrompt = async () => {
    if (wordsToGenerate.length === 0) {
      onNotify('請先輸入至少一個單字', 'error');
      return;
    }
    try {
      await navigator.clipboard.writeText(buildBatchAiPrompt(wordsToGenerate));
      onNotify(`已複製 ${wordsToGenerate.length} 個單字的批次生成 Prompt！`);
    } catch {
      onNotify('複製失敗，請檢查瀏覽器剪貼簿權限', 'error');
    }
  };

  const handleParseRouteAJson = async () => {
    try {
      const parsed = parseBatchAiJson(routeAJson);
      const fallbackBookId = await ensureTargetBookId();
      const mapped = parsed.map((g) => toReviewItem(g, fallbackBookId));
      setReviewItems((prev) => [...prev, ...mapped]);
      setImportSummary(null);
      setRouteAJson('');
      enrichAudioInBackground(mapped);
      onNotify(`已成功解析 ${mapped.length} 個單字，請在下方審核與指定單字本！`);
    } catch (err) {
      onNotify(
        err instanceof Error ? `JSON 解析失敗：${err.message}` : '無效的 JSON 格式',
        'error'
      );
    }
  };

  const handleUpdateCard = (
    uid: string,
    updater: (prev: BatchReviewItem) => BatchReviewItem
  ) => {
    setReviewItems((prev) => prev.map((item) => (item.uid === uid ? updater(item) : item)));
  };

  const unimportedItems = useMemo(
    () => reviewItems.filter((item) => !item.importedToBookName),
    [reviewItems]
  );

  const selectedUnimportedItems = useMemo(
    () => unimportedItems.filter((item) => item.selected),
    [unimportedItems]
  );

  const allUnimportedSelected =
    unimportedItems.length > 0 && unimportedItems.every((item) => item.selected);

  const handleToggleAll = () => {
    const nextVal = !allUnimportedSelected;
    setReviewItems((prev) =>
      prev.map((item) => (item.importedToBookName ? item : { ...item, selected: nextVal }))
    );
  };

  const handleApplyDefaultBookToAll = () => {
    if (!defaultBookId) return;
    setReviewItems((prev) =>
      prev.map((item) =>
        item.importedToBookName ? item : { ...item, targetBookId: defaultBookId }
      )
    );
    const name = bookNameMap.get(defaultBookId) ?? '指定單字本';
    onNotify(`已將所有待匯入單字套用至《${name}》`);
  };

  const buildVocabWordRecord = (item: BatchReviewItem): VocabWord => {
    const selectedMeaning = item.meanings.find((m) => m.id === item.selectedMeaningId);
    const mainEx =
      item.examples.find((e) => e.id === item.mainExampleId) ?? item.examples[0];
    const extraExamples = item.examples
      .filter((e) => e.id !== mainEx?.id && item.extraExampleIds.includes(e.id))
      .map((e) => ({
        id: `extra_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        en: e.en,
        zh: e.zh,
        contextHint: e.contextHint || '實用情境',
        isFavorite: false,
      }));

    return {
      id: `vword_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      bookId: item.targetBookId,
      word: item.word,
      phonetic: item.phonetic,
      audioUrl: item.audioUrl,
      levelTag: item.levelTag || '高頻',
      partOfSpeech: item.customPartOfSpeech.trim() || selectedMeaning?.partOfSpeech || 'n.',
      meaningZh: item.customMeaningZh.trim() || selectedMeaning?.meaningZh || '待補充釋義',
      explanationZh:
        item.customExplanationZh.trim() || selectedMeaning?.explanationZh || '',
      definitionEn: selectedMeaning?.definitionEn || '',
      mainExampleEn: mainEx?.en ?? '',
      mainExampleZh: mainEx?.zh ?? '',
      sourceTag: mainEx?.sourceTag || '批次 AI 生成',
      extraExamples,
      forms: item.forms,
      etymology: item.etymology,
      mistakeNotes: [],
      qaHistory: [],
      sm2: {
        interval: 0,
        repetition: 0,
        easeFactor: 2.5,
        nextReviewDate: getTodayStr(0),
        status: 'new',
      },
    };
  };

  const handleImportSingle = async (uid: string) => {
    const item = reviewItems.find((r) => r.uid === uid);
    if (!item || item.importedToBookName) return;
    const record = buildVocabWordRecord(item);
    await db.vocabWords.add(record);
    const targetName = bookNameMap.get(item.targetBookId) ?? '單字本';
    setReviewItems((prev) =>
      prev.map((r) =>
        r.uid === uid ? { ...r, importedToBookName: targetName, selected: false } : r
      )
    );
    onNotify(`已將「${item.word}」加入《${targetName}》`);
  };

  const distributionStats = useMemo(() => {
    const countMap = new Map<string, number>();
    for (const item of selectedUnimportedItems) {
      countMap.set(item.targetBookId, (countMap.get(item.targetBookId) ?? 0) + 1);
    }
    return {
      totalWords: selectedUnimportedItems.length,
      bookCount: countMap.size,
      breakdown: [...countMap.entries()].map(([bookId, count]) => ({
        bookId,
        bookName: bookNameMap.get(bookId) ?? '單字本',
        count,
      })),
    };
  }, [selectedUnimportedItems, bookNameMap]);

  const handleBatchImportAll = async () => {
    if (selectedUnimportedItems.length === 0) return;
    setIsBatchImporting(true);
    try {
      const records = selectedUnimportedItems.map(buildVocabWordRecord);
      await db.transaction('rw', db.vocabWords, async () => {
        await db.vocabWords.bulkAdd(records);
      });

      const breakdown = distributionStats.breakdown;
      const importedUids = new Set(selectedUnimportedItems.map((i) => i.uid));

      setReviewItems((prev) =>
        prev.map((item) =>
          importedUids.has(item.uid)
            ? {
                ...item,
                importedToBookName: bookNameMap.get(item.targetBookId) ?? '單字本',
                selected: false,
              }
            : item
        )
      );
      setImportSummary(breakdown);
      onNotify(`成功分別匯入 ${records.length} 個單字至 ${breakdown.length} 本單字本！`);
    } catch {
      onNotify('批次寫入 IndexedDB 失敗，請再試一次', 'error');
    } finally {
      setIsBatchImporting(false);
    }
  };

  const handleCreateQuickBook = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newBookName.trim();
    if (!trimmed) return;
    const created: VocabBook = {
      id: `vbook_${Date.now()}`,
      name: trimmed,
      createdAt: getTodayStr(0),
      order: books.length + 1,
    };
    await db.vocabBooks.add(created);
    if (createBookForUid) {
      setReviewItems((prev) =>
        prev.map((item) =>
          item.uid === createBookForUid ? { ...item, targetBookId: created.id } : item
        )
      );
    } else {
      setDefaultBookId(created.id);
    }
    setNewBookName('');
    setCreateBookForUid(null);
    setCreateBookModalOpen(false);
    onNotify(`已建立新單字本《${created.name}》`);
  };

  const showFloatingImportBar = selectedUnimportedItems.length > 0;

  return (
    <div className="space-y-5 pb-36 md:pb-28">
      {/* Stage 1 & 2: Batch Input + Target Book Selector + Duplicate Check */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 sm:p-5 space-y-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-base flex items-center gap-2">
              <Wand2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              AI 智慧生成與單字分發
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              一次貼入多個單字（支援換行、逗號、分號分隔），建議單次上限 {RECOMMENDED_MAX_WORDS} 個單字。
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAiSettings}
            className="text-[11px] px-3 py-1.5 rounded-full border border-zinc-200 dark:border-zinc-700 hover:border-indigo-400 text-zinc-600 dark:text-zinc-300"
          >
            AI 設定
          </button>
        </div>

        {/* Target Deck / Book Selector ABOVE Word Input */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200/80 dark:border-zinc-700/70 p-3">
          <label
            htmlFor="batch-target-book"
            className="text-xs font-semibold text-zinc-700 dark:text-zinc-200 whitespace-nowrap"
          >
            選擇目標單字本／牌組：
          </label>
          <div className="flex items-center gap-2 flex-1">
            <select
              id="batch-target-book"
              value={defaultBookId}
              onChange={(e) => setDefaultBookId(e.target.value)}
              className="flex-1 sm:max-w-xs px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-semibold"
            >
              {books.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                setCreateBookForUid(null);
                setCreateBookModalOpen(true);
              }}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 text-xs font-semibold shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              新建牌組
            </button>
          </div>
        </div>

        <textarea
          rows={4}
          value={rawInput}
          onChange={(e) => setRawInput(e.target.value)}
          placeholder="貼入或輸入英文單字，例如：&#10;eloquent, pragmatic, mitigate&#10;ubiquitous；ephemeral"
          className="w-full p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />

        {/* Parsed Preview Tags & Duplicate Detection */}
        {parsedWords.length > 0 && (
          <div className="space-y-2.5 rounded-xl bg-zinc-50/80 dark:bg-zinc-800/40 border border-zinc-200/70 dark:border-zinc-800 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-zinc-700 dark:text-zinc-200">
                  已解析 {parsedWords.length} 個單字（待生成 {wordsToGenerate.length} 個）
                </span>
                {parsedWords.length > RECOMMENDED_MAX_WORDS && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 text-[11px] font-medium">
                    <AlertTriangle className="w-3 h-3" />
                    超過建議上限 {RECOMMENDED_MAX_WORDS} 字，將分批處理
                  </span>
                )}
              </div>

              <label className="inline-flex items-center gap-1.5 cursor-pointer text-xs text-zinc-600 dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={skipExisting}
                  onChange={(e) => setSkipExisting(e.target.checked)}
                  className="accent-violet-600 rounded"
                />
                略過已存在單字
              </label>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {parsedWords.map((w) => {
                const existingBook = existingWordMap.get(w.toLowerCase());
                return (
                  <span
                    key={w}
                    className={`inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-full text-xs border ${
                      existingBook
                        ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-300'
                        : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200'
                    }`}
                  >
                    <span className="font-medium">{w}</span>
                    {existingBook && (
                      <span className="text-[10px] opacity-80">已存在於《{existingBook}》</span>
                    )}
                    <button
                      type="button"
                      onClick={() => handleRemoveParsedWord(w)}
                      className="p-0.5 rounded-full text-zinc-400 hover:text-rose-500"
                      aria-label={`移除 ${w}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {/* Dual-Track Action Area */}
        {aiSettings.mode === 'routeB' ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={isGenerating || wordsToGenerate.length === 0}
                onClick={() => void runRouteBGeneration(wordsToGenerate, false)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:opacity-95 disabled:opacity-50 text-white text-xs font-semibold shadow-sm"
              >
                {isGenerating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                {isGenerating
                  ? '批次生成中...'
                  : `開始批次 AI 生成 (${wordsToGenerate.length} 字)`}
              </button>

              {isGenerating && (
                <button
                  type="button"
                  onClick={handleCancelGeneration}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/50 text-rose-600 dark:text-rose-300 text-xs font-semibold border border-rose-200 dark:border-rose-800"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  取消
                </button>
              )}

              {!isGenerating && failedWords.length > 0 && (
                <button
                  type="button"
                  onClick={() => void runRouteBGeneration(failedWords, true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-xs font-semibold border border-amber-200 dark:border-amber-800"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  重試失敗單字 ({failedWords.length})
                </button>
              )}
            </div>

            {batchProgress && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-violet-700 dark:text-violet-300 font-medium">
                  <span>
                    第 {batchProgress.current} / {batchProgress.total} 批生成中（每批最多 {CHUNK_SIZE} 字）...
                  </span>
                  <span>
                    {Math.round((batchProgress.current / batchProgress.total) * 100)}%
                  </span>
                </div>
                <div className="w-full h-2 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-violet-500 to-indigo-500 rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.round((batchProgress.current / batchProgress.total) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-2xl border border-indigo-200 dark:border-indigo-800/50 bg-indigo-50/40 dark:bg-indigo-950/20 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-zinc-600 dark:text-zinc-300">
                <strong>免金鑰批次生成：</strong>複製指令給您的 Gemini App 產出資料，再貼回下方即可進入審核分發。
              </div>
              <button
                type="button"
                disabled={wordsToGenerate.length === 0}
                onClick={() => void handleCopyRouteAPrompt()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-semibold shrink-0"
              >
                <Copy className="w-3.5 h-3.5" />
                一鍵複製批次指令 ({wordsToGenerate.length})
              </button>
            </div>

            <textarea
              rows={4}
              value={routeAJson}
              onChange={(e) => setRouteAJson(e.target.value)}
              placeholder="貼上 AI 回傳的結果內容..."
              className="w-full p-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-mono"
            />

            <div className="flex justify-end">
              <button
                type="button"
                disabled={!routeAJson.trim()}
                onClick={() => void handleParseRouteAJson()}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-40 text-xs font-semibold"
              >
                解析內容並進入審核
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Stage 4 Import Result Summary */}
      {importSummary && importSummary.length > 0 && (
        <div className="rounded-2xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-bold text-sm">
            <CheckCircle2 className="w-5 h-5" />
            匯入完成！各單字本新增統計：
          </div>
          <div className="flex flex-wrap gap-2">
            {importSummary.map((entry) => (
              <button
                key={entry.bookId}
                type="button"
                onClick={() => onOpenBookForStudy(entry.bookId)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-zinc-800 dark:text-zinc-100 hover:border-violet-500 shadow-2xs"
              >
                <span>
                  《{entry.bookName}》+{entry.count} 字
                </span>
                <span className="inline-flex items-center gap-0.5 text-violet-600 dark:text-violet-400">
                  前往測驗
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Stage 3: Review & Per-Word Book Distribution */}
      {reviewItems.length > 0 && (
        <div className="space-y-4">
          {/* Batch Shortcut Control Bar */}
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={allUnimportedSelected}
                  onChange={handleToggleAll}
                  className="w-4 h-4 rounded accent-violet-600"
                />
                全選 / 取消全選 ({selectedUnimportedItems.length}/{unimportedItems.length})
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-zinc-500">統一預設單字本：</span>
              <select
                value={defaultBookId}
                onChange={(e) => setDefaultBookId(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-xs font-medium"
              >
                {books.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleApplyDefaultBookToAll}
                className="px-3 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-xs font-semibold"
              >
                套用到全部單字
              </button>
              <button
                type="button"
                onClick={() => {
                  setCreateBookForUid(null);
                  setCreateBookModalOpen(true);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-violet-300 dark:border-violet-700 text-violet-700 dark:text-violet-300 hover:bg-violet-50 dark:hover:bg-violet-950/30 text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                新建單字本
              </button>
            </div>
          </div>

          {/* Individual Word Review Cards */}
          <div className="space-y-4">
            {reviewItems.map((item) => (
              <VocabBatchReviewCard
                key={item.uid}
                item={item}
                books={books}
                voiceGender={aiSettings.voiceGender}
                onChange={handleUpdateCard}
                onRequestCreateBookForCard={(uid) => {
                  setCreateBookForUid(uid);
                  setCreateBookModalOpen(true);
                }}
                onImportSingle={handleImportSingle}
              />
            ))}
          </div>
        </div>
      )}

      {/* Stage 4: Fixed Bottom Batch Import Bar (via Portal) */}
      {showFloatingImportBar &&
        createPortal(
          <div className="fixed inset-x-0 lg:left-64 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] lg:bottom-5 px-4 z-30 pointer-events-none">
            <div className="max-w-4xl mx-auto pointer-events-auto bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md border border-violet-200 dark:border-violet-800 rounded-2xl p-3 sm:p-4 shadow-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                共 {distributionStats.totalWords} 字 → 分別加入 {distributionStats.bookCount} 本單字本
              </div>
              <button
                type="button"
                disabled={isBatchImporting}
                onClick={() => void handleBatchImportAll()}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-xs sm:text-sm font-bold shadow-sm"
              >
                {isBatchImporting
                  ? '正在寫入資料庫...'
                  : `確認分別匯入已勾選單字 (${distributionStats.totalWords})`}
              </button>
            </div>
          </div>,
          document.body
        )}

      {/* Quick Create Book Modal (via Portal) */}
      {createBookModalOpen &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
            <form
              onSubmit={(e) => void handleCreateQuickBook(e)}
              className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4 fade-in"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold">建立新單字本</h3>
                <button
                  type="button"
                  onClick={() => setCreateBookModalOpen(false)}
                  className="text-zinc-400 hover:text-zinc-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <input
                required
                autoFocus
                value={newBookName}
                onChange={(e) => setNewBookName(e.target.value)}
                placeholder="輸入新單字本名稱..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreateBookModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold"
                >
                  建立並套用
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}
    </div>
  );
}
