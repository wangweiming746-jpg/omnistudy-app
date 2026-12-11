import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Copy,
  ExternalLink,
  History,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { db, getTodayStr } from '../../db';
import type {
  AiSettings,
  CandidateExample,
  CandidateMeaning,
  ToastType,
  VocabBook,
  VocabSearchHistoryItem,
  VocabWord,
  WordLookupResult,
} from '../../types';
import {
  getCambridgeUrl,
  getOxfordUrl,
  lookupFreeDictionary,
} from '../../utils/dictionaryApi';
import { playWordAudio } from '../../utils/speech';
import {
  buildEnrichWordPrompt,
  callServerAiEnrich,
  parseAiEnrichJson,
} from '../../utils/vocabAi';

const SEARCH_HISTORY_KEY = 'omnistudy_vocab_search_history_v1';

interface VocabSearchPanelProps {
  books: VocabBook[];
  words: VocabWord[];
  aiSettings: AiSettings;
  onNotify: (message: string, type?: ToastType) => void;
  onOpenAiSettings: () => void;
  onWordAdded?: (bookId: string) => void;
}

function loadHistory(): VocabSearchHistoryItem[] {
  try {
    const raw = localStorage.getItem(SEARCH_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function VocabSearchPanel({
  books,
  words,
  aiSettings,
  onNotify,
  onOpenAiSettings,
  onWordAdded,
}: VocabSearchPanelProps) {
  const [query, setQuery] = useState('');
  const [history, setHistory] = useState<VocabSearchHistoryItem[]>(loadHistory);
  const [isSearching, setIsSearching] = useState(false);
  const [isEnriching, setIsEnriching] = useState(false);
  const [showEnglishDef, setShowEnglishDef] = useState(true);

  const [lookupResult, setLookupResult] = useState<WordLookupResult | null>(null);
  const [selectedMeaningId, setSelectedMeaningId] = useState<string>('');
  const [mainExampleId, setMainExampleId] = useState<string>('');
  const [extraExampleIds, setExtraExampleIds] = useState<string[]>([]);

  // Editable fields for the selected meaning & word metadata
  const [levelTag, setLevelTag] = useState('自訂');
  const [sourceTag, setSourceTag] = useState('Dictionary API');
  const [forms, setForms] = useState('');
  const [etymology, setEtymology] = useState('');
  const [partOfSpeech, setPartOfSpeech] = useState('n.');
  const [meaningZh, setMeaningZh] = useState('');
  const [explanationZh, setExplanationZh] = useState('');

  // Inline manual candidate example
  const [manualExEn, setManualExEn] = useState('');
  const [manualExZh, setManualExZh] = useState('');
  const [manualExHint, setManualExHint] = useState('自訂例句');

  // Route A Batch / Enrich JSON Helper
  const [showRouteADrawer, setShowRouteADrawer] = useState(false);
  const [batchWordsInput, setBatchWordsInput] = useState('');
  const [routeAJsonInput, setRouteAJsonInput] = useState('');
  const [batchParsedWords, setBatchParsedWords] = useState<WordLookupResult[]>([]);

  // Book Picker Modal
  const [bookPickerOpen, setBookPickerOpen] = useState(false);
  const [newBookName, setNewBookName] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(history));
    } catch {
      // Ignore storage failures
    }
  }, [history]);

  const wordCountsByBook = useMemo(() => {
    const map = new Map<string, number>();
    for (const w of words) {
      map.set(w.bookId, (map.get(w.bookId) ?? 0) + 1);
    }
    return map;
  }, [words]);

  const activeMeaning: CandidateMeaning | undefined = useMemo(
    () => lookupResult?.meanings.find((m) => m.id === selectedMeaningId) ?? lookupResult?.meanings[0],
    [lookupResult, selectedMeaningId]
  );

  const applyLookupSelection = (result: WordLookupResult) => {
    setLookupResult(result);
    setLevelTag(result.levelTag || '自訂');
    setSourceTag(result.sourceTag || 'Dictionary API');
    setForms(result.forms || '');
    setEtymology(result.etymology || '');

    const firstM = result.meanings[0];
    if (firstM) {
      setSelectedMeaningId(firstM.id);
      setPartOfSpeech(firstM.partOfSpeech);
      setMeaningZh(firstM.meaningZh);
      setExplanationZh(firstM.explanationZh);
      const firstEx = firstM.examples[0];
      setMainExampleId(firstEx?.id ?? '');
      setExtraExampleIds(firstM.examples.slice(1).map((e) => e.id));
    } else {
      setSelectedMeaningId('');
      setPartOfSpeech('n.');
      setMeaningZh('');
      setExplanationZh('');
      setMainExampleId('');
      setExtraExampleIds([]);
    }
  };

  const pushHistory = (item: VocabSearchHistoryItem) => {
    setHistory((prev) => {
      const filtered = prev.filter((h) => h.word.toLowerCase() !== item.word.toLowerCase());
      return [item, ...filtered].slice(0, 15);
    });
  };

  const handleSearch = async (targetWord?: string) => {
    const clean = (targetWord ?? query).trim();
    if (!clean) return;
    setQuery(clean);
    setIsSearching(true);
    try {
      const result = await lookupFreeDictionary(clean);
      applyLookupSelection(result);
      pushHistory({
        word: result.word,
        phonetic: result.phonetic,
        meaningPreview: result.meanings[0]?.definitionEn?.slice(0, 48),
        searchedAt: getTodayStr(0),
      });
    } catch (err) {
      const fallback: WordLookupResult = {
        word: clean,
        phonetic: '',
        audioUrl: '',
        levelTag: '自訂',
        sourceTag: '手動建立',
        forms: '',
        etymology: '',
        meanings: [
          {
            id: `manual_m_${Date.now()}`,
            partOfSpeech: 'n.',
            meaningZh: '',
            explanationZh: '',
            definitionEn: '',
            synonyms: [],
            examples: [],
          },
        ],
      };
      applyLookupSelection(fallback);
      onNotify(err instanceof Error ? err.message : '查字失敗，已切換為手動／AI 建立模式', 'info');
    } finally {
      setIsSearching(false);
    }
  };

  const handleSelectMeaning = (meaning: CandidateMeaning) => {
    setSelectedMeaningId(meaning.id);
    setPartOfSpeech(meaning.partOfSpeech);
    setMeaningZh(meaning.meaningZh);
    setExplanationZh(meaning.explanationZh);
    const firstEx = meaning.examples[0];
    setMainExampleId(firstEx?.id ?? '');
    setExtraExampleIds(meaning.examples.slice(1).map((e) => e.id));
  };

  const mergeAiResultIntoCurrent = (aiRes: WordLookupResult) => {
    setLookupResult((prev) => {
      if (!prev) return aiRes;
      const mergedMeanings = [...aiRes.meanings, ...prev.meanings];
      return {
        ...prev,
        phonetic: prev.phonetic || aiRes.phonetic,
        levelTag: aiRes.levelTag || prev.levelTag,
        sourceTag: aiRes.sourceTag || prev.sourceTag,
        forms: aiRes.forms || prev.forms,
        etymology: aiRes.etymology || prev.etymology,
        meanings: mergedMeanings,
      };
    });

    if (aiRes.levelTag) setLevelTag(aiRes.levelTag);
    if (aiRes.sourceTag) setSourceTag(aiRes.sourceTag);
    if (aiRes.forms) setForms(aiRes.forms);
    if (aiRes.etymology) setEtymology(aiRes.etymology);

    const firstAiM = aiRes.meanings[0];
    if (firstAiM) {
      setSelectedMeaningId(firstAiM.id);
      setPartOfSpeech(firstAiM.partOfSpeech);
      setMeaningZh(firstAiM.meaningZh);
      setExplanationZh(firstAiM.explanationZh);
      const firstEx = firstAiM.examples[0];
      setMainExampleId(firstEx?.id ?? '');
      setExtraExampleIds(firstAiM.examples.slice(1).map((e) => e.id));
    }
  };

  const handleAiEnrich = async () => {
    const wordToEnrich = lookupResult?.word || query.trim();
    if (!wordToEnrich) {
      onNotify('請先輸入或搜尋一個英文單字', 'error');
      return;
    }

    if (aiSettings.mode === 'routeA') {
      setBatchWordsInput(wordToEnrich);
      setShowRouteADrawer(true);
      try {
        await navigator.clipboard.writeText(buildEnrichWordPrompt([wordToEnrich]));
        onNotify('已複製路線 A Prompt！請貼給您的 Gemini 取得 JSON 後貼回下方匯入');
      } catch {
        onNotify('已開啟路線 A 面板，請複製 Prompt 後貼回 JSON', 'info');
      }
      return;
    }

    setIsEnriching(true);
    try {
      const enriched = await callServerAiEnrich(wordToEnrich, aiSettings.pin);
      mergeAiResultIntoCurrent(enriched);
      onNotify(`AI 已成功補完「${enriched.word}」的多組釋義與中英例句！`);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'AI 補完失敗，請檢查設定或改用路線 A',
        'error'
      );
    } finally {
      setIsEnriching(false);
    }
  };

  const handleCopyBatchPrompt = async () => {
    const list = batchWordsInput
      .split(/[\s,，;；\n]+/)
      .map((w) => w.trim())
      .filter(Boolean);
    const wordsToUse = list.length > 0 ? list : [lookupResult?.word || query.trim()].filter(Boolean);
    if (wordsToUse.length === 0) {
      onNotify('請至少輸入一個英文單字', 'error');
      return;
    }
    try {
      await navigator.clipboard.writeText(buildEnrichWordPrompt(wordsToUse));
      onNotify(`已複製 ${wordsToUse.length} 個單字的結構化 Prompt！`);
    } catch {
      onNotify('複製失敗，請手動選取複製', 'error');
    }
  };

  const handleParseRouteAJson = () => {
    try {
      const results = parseAiEnrichJson(routeAJsonInput);
      setBatchParsedWords(results);
      if (results.length === 1 && lookupResult && results[0].word.toLowerCase() === lookupResult.word.toLowerCase()) {
        mergeAiResultIntoCurrent(results[0]);
        onNotify('已將 AI JSON 補完至目前單字，請挑選主釋義與例句！');
      } else {
        applyLookupSelection(results[0]);
        onNotify(`已成功解析 ${results.length} 個單字！請逐一點選挑選釋義與例句`);
      }
      setRouteAJsonInput('');
    } catch (err) {
      onNotify(err instanceof Error ? `JSON 解析失敗：${err.message}` : '無效的 JSON 格式', 'error');
    }
  };

  const handleAddManualExample = (e: FormEvent) => {
    e.preventDefault();
    if (!lookupResult || !activeMeaning || !manualExEn.trim()) return;

    const newEx: CandidateExample = {
      id: `manual_ex_${Date.now()}`,
      en: manualExEn.trim(),
      zh: manualExZh.trim(),
      contextHint: manualExHint.trim() || '自訂例句',
      origin: 'manual',
    };

    setLookupResult({
      ...lookupResult,
      meanings: lookupResult.meanings.map((m) =>
        m.id === activeMeaning.id ? { ...m, examples: [newEx, ...m.examples] } : m
      ),
    });

    if (!mainExampleId) {
      setMainExampleId(newEx.id);
    } else {
      setExtraExampleIds((prev) => [...prev, newEx.id]);
    }
    setManualExEn('');
    setManualExZh('');
    onNotify('已加入候選例句');
  };

  const handleUpdateCandidateExampleZh = (exId: string, zhValue: string) => {
    if (!lookupResult || !activeMeaning) return;
    setLookupResult({
      ...lookupResult,
      meanings: lookupResult.meanings.map((m) =>
        m.id === activeMeaning.id
          ? {
              ...m,
              examples: m.examples.map((ex) => (ex.id === exId ? { ...ex, zh: zhValue } : ex)),
            }
          : m
      ),
    });
  };

  const toggleExtraExample = (exId: string) => {
    if (exId === mainExampleId) return;
    setExtraExampleIds((prev) =>
      prev.includes(exId) ? prev.filter((id) => id !== exId) : [...prev, exId]
    );
  };

  const handleSelectMainExample = (exId: string) => {
    setMainExampleId(exId);
    setExtraExampleIds((prev) => prev.filter((id) => id !== exId));
  };

  const handleSaveWordToBook = async (bookId: string) => {
    if (!lookupResult) return;
    if (!meaningZh.trim()) {
      onNotify('請填寫中文釋義（或先點選 AI 補完）', 'error');
      return;
    }

    const candidates = activeMeaning?.examples ?? [];
    const mainEx = candidates.find((ex) => ex.id === mainExampleId) ?? candidates[0];
    if (!mainEx) {
      onNotify('請至少選擇或新增 1 句主測驗例句', 'error');
      return;
    }

    const extraList = candidates
      .filter((ex) => ex.id !== mainEx.id && extraExampleIds.includes(ex.id))
      .map((ex) => ({
        id: `extra_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        en: ex.en,
        zh: ex.zh,
        contextHint: ex.contextHint || '其他例句',
        isFavorite: false,
      }));

    const newWord: VocabWord = {
      id: `vword_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      bookId,
      word: lookupResult.word,
      phonetic: lookupResult.phonetic,
      audioUrl: lookupResult.audioUrl,
      levelTag: levelTag.trim() || '自訂',
      partOfSpeech: partOfSpeech.trim() || 'n.',
      meaningZh: meaningZh.trim(),
      explanationZh: explanationZh.trim(),
      definitionEn: activeMeaning?.definitionEn ?? '',
      mainExampleEn: mainEx.en,
      mainExampleZh: mainEx.zh,
      sourceTag: sourceTag.trim() || '自訂詞彙',
      extraExamples: extraList,
      forms: forms.trim(),
      etymology: etymology.trim(),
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

    await db.vocabWords.add(newWord);
    setBookPickerOpen(false);
    const targetBookName = books.find((b) => b.id === bookId)?.name ?? '單字本';
    onNotify(`已將「${newWord.word}」加入「${targetBookName}」！`);
    onWordAdded?.(bookId);
  };

  const handleCreateBookAndAdd = async (e: FormEvent) => {
    e.preventDefault();
    const name = newBookName.trim();
    if (!name) return;
    const newBook: VocabBook = {
      id: `vbook_${Date.now()}`,
      name,
      createdAt: getTodayStr(0),
      order: books.length + 1,
    };
    await db.vocabBooks.add(newBook);
    setNewBookName('');
    await handleSaveWordToBook(newBook.id);
  };

  return (
    <div className="space-y-5 pb-28 lg:pb-12 fade-in">
      {/* Search Bar & Batch Route A Toggle */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 sm:p-5 space-y-4 shadow-2xs">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSearch();
          }}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="輸入英文單字查字典（例如：resilient、fragments、eloquent）..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={isSearching}
              className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              {isSearching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              查詢單字
            </button>
            <button
              type="button"
              onClick={() => setShowRouteADrawer((v) => !v)}
              className={`px-3.5 py-2.5 rounded-xl border text-xs font-medium flex items-center gap-1.5 transition-colors ${
                showRouteADrawer
                  ? 'border-violet-500 bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300'
                  : 'border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800'
              }`}
            >
              <Sparkles className="w-4 h-4 text-violet-500" />
              路線 A 批次建卡
            </button>
          </div>
        </form>

        {/* Recent Searches */}
        {history.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-zinc-500">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <History className="w-3.5 h-3.5" />
                最近搜尋 ({history.length})
              </span>
              <button
                type="button"
                onClick={() => setHistory([])}
                className="text-rose-500 hover:underline text-[11px]"
              >
                全部刪除
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {history.map((item) => (
                <div
                  key={item.word}
                  className="inline-flex items-center gap-1 pl-2.5 pr-1.5 py-1 rounded-full bg-zinc-100 dark:bg-zinc-800 text-xs border border-zinc-200/70 dark:border-zinc-700/70"
                >
                  <button
                    type="button"
                    onClick={() => void handleSearch(item.word)}
                    className="font-medium text-zinc-700 dark:text-zinc-200 hover:text-violet-600 dark:hover:text-violet-400"
                  >
                    {item.word}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setHistory((prev) => prev.filter((h) => h.word !== item.word))
                    }
                    className="p-0.5 text-zinc-400 hover:text-rose-500 rounded-full"
                    aria-label={`刪除 ${item.word}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Route A Prompt & JSON Importer */}
        {showRouteADrawer && (
          <div className="rounded-2xl border border-violet-200 dark:border-violet-800/50 bg-violet-50/50 dark:bg-violet-950/20 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold text-violet-700 dark:text-violet-300">
                  路線 A · 免 API 批次建卡／AI 補完小幫手
                </h4>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                  輸入一或多個單字複製 Prompt 貼到您的 Gemini App，再將回傳的 JSON 貼回下方解析即可逐字自選匯入。
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRouteADrawer(false)}
                className="text-zinc-400 hover:text-zinc-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                value={batchWordsInput}
                onChange={(e) => setBatchWordsInput(e.target.value)}
                placeholder="輸入多個單字，以逗號或空白分隔（例：eloquent, mitigate, pragmatic）"
                className="flex-1 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
              />
              <button
                type="button"
                onClick={() => void handleCopyBatchPrompt()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold shrink-0"
              >
                <Copy className="w-3.5 h-3.5" />
                複製 JSON Prompt
              </button>
            </div>

            <div className="space-y-2">
              <textarea
                rows={4}
                value={routeAJsonInput}
                onChange={(e) => setRouteAJsonInput(e.target.value)}
                placeholder="將 Gemini 回傳的 JSON 貼到這裡..."
                className="w-full p-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-mono"
              />
              <div className="flex items-center justify-between gap-2">
                {batchParsedWords.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {batchParsedWords.map((bw) => (
                      <button
                        key={bw.word}
                        type="button"
                        onClick={() => applyLookupSelection(bw)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium border ${
                          lookupResult?.word === bw.word
                            ? 'bg-violet-600 text-white border-violet-600'
                            : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-700'
                        }`}
                      >
                        {bw.word}
                      </button>
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  onClick={handleParseRouteAJson}
                  disabled={!routeAJsonInput.trim()}
                  className="ml-auto px-4 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 disabled:opacity-40 text-xs font-semibold"
                >
                  解析並載入單字
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Word Lookup Result & Self-Select Editor */}
      {lookupResult && (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-5 shadow-2xs">
          {/* Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-zinc-200 dark:border-zinc-800">
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h3 className="text-2xl font-bold tracking-tight">{lookupResult.word}</h3>
                {lookupResult.phonetic && (
                  <span className="text-sm font-mono text-zinc-500">{lookupResult.phonetic}</span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 mt-2">
                <button
                  type="button"
                  onClick={() => setShowEnglishDef((v) => !v)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                    showEnglishDef
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300'
                      : 'border-zinc-200 dark:border-zinc-700 text-zinc-500'
                  }`}
                >
                  英英釋義 {showEnglishDef ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void playWordAudio(lookupResult.audioUrl, lookupResult.word, aiSettings.voiceGender)
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-violet-50 hover:bg-violet-100 dark:bg-violet-500/15 text-violet-700 dark:text-violet-300 text-[11px] font-semibold"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  聽發音
                </button>
                <a
                  href={getCambridgeUrl(lookupResult.word)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-[11px] font-medium"
                >
                  劍橋英漢雙解
                  <ExternalLink className="w-3 h-3" />
                </a>
                <a
                  href={getOxfordUrl(lookupResult.word)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-[11px] font-medium"
                >
                  牛津高階字典
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleAiEnrich()}
                disabled={isEnriching}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:opacity-95 disabled:opacity-50 text-white text-xs font-semibold shadow-xs"
              >
                {isEnriching ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                AI 補完中文釋義、多組中英例句、變化形式與字源
              </button>
              <button
                type="button"
                onClick={onOpenAiSettings}
                className="px-2.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-[11px] text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
              >
                目前：{aiSettings.mode === 'routeB' ? '路線 B (API)' : '路線 A (免 API)'}
              </button>
            </div>
          </div>

          {/* Step 1: Select Meaning Card */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-500">
              1. 挑選要加入單字本的釋義卡片 ({lookupResult.meanings.length})
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {lookupResult.meanings.map((m) => {
                const isSelected = activeMeaning?.id === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleSelectMeaning(m)}
                    className={`p-3.5 rounded-xl border text-left transition-all ${
                      isSelected
                        ? 'border-violet-500 bg-violet-50/70 dark:bg-violet-500/15 ring-1 ring-violet-500'
                        : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="px-2 py-0.5 rounded-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-[11px] font-semibold">
                        {m.partOfSpeech}
                      </span>
                      <span className="text-[11px] text-zinc-400">{m.examples.length} 句例句</span>
                    </div>
                    {m.meaningZh && (
                      <div className="text-sm font-bold text-zinc-900 dark:text-white">
                        {m.meaningZh}
                      </div>
                    )}
                    {showEnglishDef && m.definitionEn && (
                      <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-1 line-clamp-2">
                        {m.definitionEn}
                      </p>
                    )}
                    {m.synonyms.length > 0 && (
                      <div className="text-[11px] text-indigo-600 dark:text-indigo-400 mt-1.5">
                        同義詞：{m.synonyms.join(', ')}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Edit Selected Meaning & Word Metadata */}
          <div className="rounded-2xl bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-200/80 dark:border-zinc-800 p-4 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-500">
              2. 自訂中文釋義、細節說明與詞彙屬性
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-zinc-500 mb-1">詞性</label>
                <input
                  value={partOfSpeech}
                  onChange={(e) => setPartOfSpeech(e.target.value)}
                  placeholder="n. / v. / adj."
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-500 mb-1">等級標籤</label>
                <input
                  value={levelTag}
                  onChange={(e) => setLevelTag(e.target.value)}
                  placeholder="20級 / CEFR B2 / 自訂"
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-500 mb-1">詞彙來源 (sourceTag)</label>
                <input
                  value={sourceTag}
                  onChange={(e) => setSourceTag(e.target.value)}
                  placeholder="如：多益核心、學測高頻"
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-zinc-500 mb-1">中文核心釋義 *</label>
                <input
                  value={meaningZh}
                  onChange={(e) => setMeaningZh(e.target.value)}
                  placeholder="例：碎片、片段（或點上方 AI 補完自動填入）"
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-500 mb-1">變化形式</label>
                <input
                  value={forms}
                  onChange={(e) => setForms(e.target.value)}
                  placeholder="複數 / 過去式 / 衍生詞..."
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-zinc-500 mb-1">細節用法說明</label>
                <textarea
                  rows={2}
                  value={explanationZh}
                  onChange={(e) => setExplanationZh(e.target.value)}
                  placeholder="補充詞義差異、常見搭配詞..."
                  className="w-full p-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-500 mb-1">字源與記憶法</label>
                <textarea
                  rows={2}
                  value={etymology}
                  onChange={(e) => setEtymology(e.target.value)}
                  placeholder="字根字首拆解與聯想記憶..."
                  className="w-full p-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
                />
              </div>
            </div>
          </div>

          {/* Step 3: Self-Select Main Example & Extra Examples */}
          <div className="space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                3. 挑選主測驗例句（單選）與其他例句（複選）
              </h4>
              <span className="text-[11px] text-zinc-400">
                已選其他例句：{extraExampleIds.length} 句
              </span>
            </div>

            <div className="space-y-2.5">
              {(activeMeaning?.examples ?? []).map((ex) => {
                const isMain = mainExampleId === ex.id;
                const isExtra = extraExampleIds.includes(ex.id);
                return (
                  <div
                    key={ex.id}
                    className={`rounded-xl border p-3.5 space-y-2 transition-colors ${
                      isMain
                        ? 'border-violet-500 bg-violet-50/50 dark:bg-violet-500/10'
                        : isExtra
                          ? 'border-indigo-300 dark:border-indigo-700 bg-indigo-50/30 dark:bg-indigo-950/20'
                          : 'border-zinc-200 dark:border-zinc-800'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-700 dark:text-violet-300 cursor-pointer">
                          <input
                            type="radio"
                            name="main-example"
                            checked={isMain}
                            onChange={() => handleSelectMainExample(ex.id)}
                            className="accent-violet-600"
                          />
                          設為主測驗例句
                        </label>
                        <label
                          className={`inline-flex items-center gap-1.5 text-xs cursor-pointer ${
                            isMain ? 'opacity-40 cursor-not-allowed' : 'text-zinc-600 dark:text-zinc-300'
                          }`}
                        >
                          <input
                            type="checkbox"
                            disabled={isMain}
                            checked={isExtra}
                            onChange={() => toggleExtraExample(ex.id)}
                            className="accent-indigo-600 rounded"
                          />
                          收入其他例句
                        </label>
                      </div>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-500">
                        {ex.contextHint}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-zinc-900 dark:text-white">{ex.en}</p>
                    <input
                      value={ex.zh}
                      onChange={(e) => handleUpdateCandidateExampleZh(ex.id, e.target.value)}
                      placeholder="輸入或編輯這句例句的繁體中文翻譯..."
                      className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
                    />
                  </div>
                );
              })}
            </div>

            {/* Manual Add Example */}
            <form
              onSubmit={handleAddManualExample}
              className="grid grid-cols-1 md:grid-cols-12 gap-2 bg-zinc-50 dark:bg-zinc-800/40 p-3 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700"
            >
              <input
                value={manualExEn}
                onChange={(e) => setManualExEn(e.target.value)}
                placeholder="手動新增英文例句..."
                className="md:col-span-5 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
              />
              <input
                value={manualExZh}
                onChange={(e) => setManualExZh(e.target.value)}
                placeholder="中文翻譯..."
                className="md:col-span-4 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
              />
              <input
                value={manualExHint}
                onChange={(e) => setManualExHint(e.target.value)}
                placeholder="語境標籤"
                className="md:col-span-2 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
              />
              <button
                type="submit"
                className="md:col-span-1 py-2 px-3 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium flex items-center justify-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                加入
              </button>
            </form>
          </div>

          {/* Add to Book Action */}
          <div className="flex justify-end pt-2 border-t border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setBookPickerOpen(true)}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold shadow-sm"
            >
              <Plus className="w-4 h-4" />
              新增到單字本
            </button>
          </div>
        </div>
      )}

      {/* Book Picker Modal */}
      {bookPickerOpen &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 fade-in">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold">選擇要加入的單字本</h3>
                <button
                  type="button"
                  onClick={() => setBookPickerOpen(false)}
                  className="p-1 text-zinc-400 hover:text-zinc-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {books.map((book) => (
                  <button
                    key={book.id}
                    type="button"
                    onClick={() => void handleSaveWordToBook(book.id)}
                    className="w-full flex items-center justify-between p-3 rounded-xl border border-zinc-200 dark:border-zinc-700 hover:border-violet-500 hover:bg-violet-50/50 dark:hover:bg-violet-500/10 text-left transition-colors"
                  >
                    <div>
                      <div className="font-semibold text-sm">{book.name}</div>
                      <div className="text-xs text-zinc-400">
                        目前 {wordCountsByBook.get(book.id) ?? 0} 個單字
                      </div>
                    </div>
                    <Check className="w-4 h-4 text-violet-600" />
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => void handleCreateBookAndAdd(e)}
                className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex gap-2"
              >
                <input
                  value={newBookName}
                  onChange={(e) => setNewBookName(e.target.value)}
                  placeholder="或輸入新單字本名稱直接建立並加入..."
                  className="flex-1 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-xs"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold shrink-0"
                >
                  建立並加入
                </button>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
