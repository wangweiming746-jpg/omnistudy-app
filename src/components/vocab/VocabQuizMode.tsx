import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Eye,
  Info,
  MessageSquareText,
  Mic,
  NotebookPen,
  Play,
  Ruler,
  Settings,
  Trophy,
  Turtle,
  Volume2,
} from 'lucide-react';
import { db, getTodayStr } from '../../db';
import { calculateVocabSM2 } from '../../hooks';
import type {
  AiSettings,
  SM2Quality,
  SpeechVoiceGender,
  ToastType,
  VocabBook,
  VocabWord,
} from '../../types';
import {
  findTargetWordSpan,
  isAnswerAccepted,
  isSpeechRecognitionSupported,
  speakSentence,
  splitChineseHighlight,
  startSpeechRecognition,
} from '../../utils/speech';
import { VocabQuizPanels, type QuizTabId } from './VocabQuizPanels';

interface VocabQuizModeProps {
  book: VocabBook;
  initialQueue: VocabWord[];
  aiSettings: AiSettings;
  onChangeVoiceGender: (gender: SpeechVoiceGender) => void;
  onOpenSettings: () => void;
  onExit: () => void;
  onNotify: (message: string, type?: ToastType) => void;
}

export function VocabQuizMode({
  book,
  initialQueue,
  aiSettings,
  onChangeVoiceGender,
  onOpenSettings,
  onExit,
  onNotify,
}: VocabQuizModeProps) {
  const [queue, setQueue] = useState<VocabWord[]>(initialQueue);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [userInput, setUserInput] = useState('');
  const [isRevealed, setIsRevealed] = useState(false);
  const [hadMistake, setHadMistake] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [showLengthHint, setShowLengthHint] = useState(false);
  const [isDictating, setIsDictating] = useState(false);
  const [capsuleExpanded, setCapsuleExpanded] = useState(true);
  const [activeTab, setActiveTab] = useState<QuizTabId | null>(null);
  const [completedSummary, setCompletedSummary] = useState(false);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const currentWord = queue[currentIndex];

  useEffect(() => {
    if (!isRevealed && !completedSummary) {
      inputRef.current?.focus();
    }
  }, [currentIndex, isRevealed, completedSummary]);

  const spanMatch = useMemo(() => {
    if (!currentWord) return null;
    return findTargetWordSpan(
      currentWord.mainExampleEn,
      currentWord.word,
      currentWord.forms
    );
  }, [currentWord]);

  const expectedBlankWord = spanMatch?.matched ?? currentWord?.word ?? '';

  const zhSegments = useMemo(() => {
    if (!currentWord) return [];
    return splitChineseHighlight(currentWord.mainExampleZh, currentWord.meaningZh);
  }, [currentWord]);

  const updateWordInQueue = (updated: VocabWord) => {
    setQueue((prev) => prev.map((w) => (w.id === updated.id ? updated : w)));
  };

  const resetForCard = () => {
    setUserInput('');
    setIsRevealed(false);
    setHadMistake(false);
    setFeedbackError(null);
    setShowLengthHint(false);
    setActiveTab(null);
    setCapsuleExpanded(true);
  };

  const handleSubmitAnswer = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!currentWord || isRevealed) return;
    const trimmed = userInput.trim();
    if (!trimmed) {
      onNotify('請先輸入拼寫或使用語音輸入', 'info');
      return;
    }

    if (isAnswerAccepted(trimmed, expectedBlankWord, currentWord.word, currentWord.forms)) {
      setIsRevealed(true);
      setFeedbackError(null);
      speakSentence(currentWord.mainExampleEn, {
        rate: 1.0,
        voiceGender: aiSettings.voiceGender,
      });
      return;
    }

    setHadMistake(true);
    setFeedbackError(
      `「${trimmed}」與正確拼寫不符（提示：${expectedBlankWord.length} 個字母），已記錄至錯題筆記，請再試一次或查看答案。`
    );

    const mistakeEntry = {
      id: `mn_${Date.now()}`,
      wrongInput: trimmed,
      note: `於例句測驗「${currentWord.mainExampleEn.slice(0, 42)}...」拼寫錯誤`,
      createdAt: getTodayStr(0),
    };
    const updatedNotes = [mistakeEntry, ...currentWord.mistakeNotes];
    await db.vocabWords.update(currentWord.id, { mistakeNotes: updatedNotes });
    updateWordInQueue({ ...currentWord, mistakeNotes: updatedNotes });
  };

  const handleRevealDirectly = () => {
    if (!currentWord) return;
    setHadMistake(true);
    setIsRevealed(true);
    setFeedbackError(null);
    speakSentence(currentWord.mainExampleEn, {
      rate: 1.0,
      voiceGender: aiSettings.voiceGender,
    });
  };

  const handleVoiceDictation = () => {
    if (!isSpeechRecognitionSupported()) {
      onNotify('目前瀏覽器不支援語音輸入（請使用 Chrome / Edge / Safari）', 'error');
      return;
    }
    setIsDictating(true);
    startSpeechRecognition({
      onResult: (transcript) => {
        const cleaned = transcript.replace(/[.,!?]/g, '').trim();
        setUserInput(cleaned);
        onNotify(`已語音填入：${cleaned}`);
      },
      onError: (msg) => {
        onNotify(msg, 'error');
      },
      onEnd: () => {
        setIsDictating(false);
      },
    });
  };

  const handleNextQuestion = async () => {
    if (!currentWord) return;
    const quality: SM2Quality = hadMistake ? 2 : 3;
    const nextSm2 = calculateVocabSM2(currentWord.sm2, quality);
    await db.transaction('rw', [db.vocabWords, db.studyActivities], async () => {
      await db.vocabWords.update(currentWord.id, { sm2: nextSm2 });
      await db.studyActivities.add({
        id: `act_vocab_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        date: getTodayStr(0),
        type: 'vocab',
        minutes: 0,
        count: 1,
        completedAt: new Date().toISOString(),
      });
    });
    updateWordInQueue({ ...currentWord, sm2: nextSm2 });

    if (currentIndex + 1 >= queue.length) {
      setCompletedSummary(true);
      onNotify('恭喜完成本次單字本學習！');
    } else {
      setCurrentIndex((i) => i + 1);
      resetForCard();
    }
  };

  if (completedSummary || !currentWord) {
    return (
      <div className="fixed inset-0 z-40 bg-gradient-to-b from-sky-100 via-sky-50 to-indigo-100 dark:from-slate-950 dark:via-indigo-950 dark:to-slate-900 flex items-center justify-center p-4">
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl max-w-md w-full p-8 text-center shadow-2xl space-y-5 fade-in">
          <div className="w-16 h-16 rounded-2xl bg-violet-100 dark:bg-violet-500/20 text-violet-600 dark:text-violet-300 flex items-center justify-center mx-auto">
            <Trophy className="w-8 h-8" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-xl font-bold">測驗完成！</h3>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              您已完成「{book.name}」共 {queue.length} 個單字的例句填空測驗，SM-2 複習排程已更新。
            </p>
          </div>
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setCurrentIndex(0);
                setCompletedSummary(false);
                resetForCard();
              }}
              className="flex-1 py-3 rounded-2xl border border-zinc-200 dark:border-zinc-700 text-sm font-semibold hover:bg-zinc-50 dark:hover:bg-zinc-800"
            >
              再練一次
            </button>
            <button
              type="button"
              onClick={onExit}
              className="flex-1 py-3 rounded-2xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold"
            >
              返回單字本
            </button>
          </div>
        </div>
      </div>
    );
  }

  const progressPct = Math.round(((currentIndex + 1) / queue.length) * 100);
  const lengthMask = `${expectedBlankWord.length} 個字母 · ${expectedBlankWord[0] ?? ''}${'_'.repeat(
    Math.max(0, expectedBlankWord.length - 1)
  )}`;

  const TAB_ITEMS: Array<{ id: QuizTabId; label: string; icon: typeof BookOpen; badge?: number }> = [
    { id: 'examples', label: '其他例句', icon: BookOpen },
    {
      id: 'mistakes',
      label: '錯題筆記',
      icon: NotebookPen,
      badge: currentWord.mistakeNotes.length,
    },
    { id: 'ai_qa', label: 'AI問答', icon: MessageSquareText },
    { id: 'details', label: '單字詳情', icon: Info },
    { id: 'pronunciation', label: '發音檢測', icon: Mic },
  ];

  return (
    <div className="fixed inset-0 z-40 bg-gradient-to-b from-sky-100 via-sky-50 to-indigo-100 dark:from-slate-950 dark:via-indigo-950 dark:to-slate-900 flex flex-col overflow-hidden">
      {/* Top Bar */}
      <header className="px-4 py-3 flex items-center justify-between gap-3 max-w-2xl w-full mx-auto shrink-0">
        <button
          type="button"
          onClick={onExit}
          className="p-2 rounded-xl bg-white/80 dark:bg-zinc-900/80 text-zinc-700 dark:text-zinc-200 shadow-xs hover:bg-white dark:hover:bg-zinc-900"
          aria-label="結束測驗"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center justify-between text-xs font-semibold text-zinc-700 dark:text-zinc-200">
            <span className="truncate pr-2">{book.name}</span>
            <span className="inline-flex items-center gap-1 shrink-0 text-amber-600 dark:text-amber-400">
              <Trophy className="w-3.5 h-3.5" />
              {currentIndex + 1}/{queue.length}
            </span>
          </div>
          <div className="w-full h-2 bg-white/70 dark:bg-zinc-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-violet-500 to-indigo-500 rounded-full transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          className="p-2 rounded-xl bg-white/80 dark:bg-zinc-900/80 text-zinc-700 dark:text-zinc-200 shadow-xs hover:bg-white dark:hover:bg-zinc-900"
          aria-label="AI 與語音設定"
        >
          <Settings className="w-5 h-5" />
        </button>
      </header>

      {/* Main Scrollable Stage */}
      <div className="flex-1 overflow-y-auto px-4 pb-4">
        <div className="max-w-2xl mx-auto space-y-3.5">
          {/* Before-answer Helper Controls */}
          {!isRevealed && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setShowLengthHint((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/90 dark:bg-zinc-900/90 text-xs font-semibold text-zinc-700 dark:text-zinc-200 shadow-2xs"
                >
                  <Ruler className="w-3.5 h-3.5 text-violet-500" />
                  {showLengthHint ? lengthMask : '查看長度'}
                </button>

                {userInput && (
                  <span className="px-3 py-1.5 rounded-full bg-violet-600 text-white text-xs font-bold tracking-wide shadow-xs">
                    {userInput}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={handleVoiceDictation}
                disabled={isDictating}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold shadow-2xs transition-colors ${
                  isDictating
                    ? 'bg-rose-600 text-white animate-pulse'
                    : 'bg-white/90 dark:bg-zinc-900/90 text-violet-700 dark:text-violet-300'
                }`}
              >
                <Mic className="w-3.5 h-3.5" />
                {isDictating ? '聆聽中...' : '語音模式'}
              </button>
            </div>
          )}

          {/* Main Example Card */}
          <form
            onSubmit={(e) => void handleSubmitAnswer(e)}
            className="bg-white dark:bg-zinc-900 rounded-3xl shadow-xl border border-white/80 dark:border-zinc-800 overflow-hidden"
          >
            {/* Upper Pale Slate-Blue Section (Chinese Sentence) */}
            <div className="bg-slate-50/90 dark:bg-slate-800/70 p-5 sm:p-6 space-y-3 border-b border-slate-100 dark:border-zinc-800">
              <div className="flex items-center justify-between gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-violet-100 dark:bg-violet-500/20 text-violet-700 dark:text-violet-300 text-[11px] font-bold">
                  {currentWord.levelTag || '自訂'}
                </span>
                <span className="text-[11px] font-medium text-zinc-400">
                  {currentWord.partOfSpeech}
                </span>
              </div>

              <p className="text-base sm:text-lg font-medium leading-relaxed text-zinc-800 dark:text-zinc-100">
                {isRevealed
                  ? zhSegments.map((seg, idx) =>
                      seg.highlight ? (
                        <span
                          key={idx}
                          className="bg-teal-100 text-teal-800 dark:bg-teal-500/25 dark:text-teal-200 px-1.5 py-0.5 rounded-md font-bold mx-0.5"
                        >
                          {seg.text}
                        </span>
                      ) : (
                        <span key={idx}>{seg.text}</span>
                      )
                    )
                  : currentWord.mainExampleZh || `提示釋義：${currentWord.meaningZh}`}
              </p>
            </div>

            {/* Lower Pure White Section (English Cloze / Highlighted Sentence) */}
            <div className="bg-white dark:bg-zinc-900 p-5 sm:p-6 space-y-4">
              <div className="text-lg sm:text-xl leading-relaxed font-medium text-zinc-900 dark:text-white">
                {spanMatch ? (
                  <>
                    <span>{spanMatch.before}</span>
                    {isRevealed ? (
                      <span className="bg-teal-100 text-teal-800 dark:bg-teal-500/25 dark:text-teal-200 px-2 py-0.5 rounded-lg font-bold mx-0.5">
                        {spanMatch.matched}
                      </span>
                    ) : (
                      <input
                        ref={inputRef}
                        type="text"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        value={userInput}
                        onChange={(e) => setUserInput(e.target.value)}
                        style={{
                          width: `${Math.max(8, expectedBlankWord.length + 2)}ch`,
                        }}
                        placeholder="_____"
                        className="inline-block mx-1 px-2.5 py-0.5 rounded-xl border-2 border-violet-400 bg-violet-50/70 dark:bg-violet-500/15 text-violet-700 dark:text-violet-200 font-bold text-center focus:outline-none focus:border-violet-600"
                      />
                    )}
                    <span>{spanMatch.after}</span>
                  </>
                ) : (
                  <div className="space-y-3">
                    <p>{currentWord.mainExampleEn}</p>
                    {!isRevealed ? (
                      <input
                        ref={inputRef}
                        type="text"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        value={userInput}
                        onChange={(e) => setUserInput(e.target.value)}
                        placeholder={`請拼寫「${currentWord.meaningZh}」...`}
                        className="w-full px-3.5 py-2 rounded-xl border-2 border-violet-400 bg-violet-50/70 dark:bg-violet-500/15 text-violet-700 dark:text-violet-200 font-bold text-base focus:outline-none"
                      />
                    ) : (
                      <span className="inline-block bg-teal-100 text-teal-800 dark:bg-teal-500/25 dark:text-teal-200 px-2.5 py-1 rounded-lg font-bold">
                        {currentWord.word}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {feedbackError && !isRevealed && (
                <div className="flex items-start gap-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 p-3 text-xs text-rose-600 dark:text-rose-300">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{feedbackError}</span>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-1">
                {!isRevealed ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold shadow-xs"
                    >
                      送出檢查
                    </button>
                    <button
                      type="button"
                      onClick={handleRevealDirectly}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-500"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      查看答案
                    </button>
                  </div>
                ) : (
                  <span className="text-xs font-semibold text-teal-600 dark:text-teal-400">
                    ✓ 已揭曉答案
                  </span>
                )}

                <span className="text-[11px] text-zinc-400">
                  [{currentWord.sourceTag || '精選詞彙'}]
                </span>
              </div>
            </div>
          </form>

          {/* Collapsible Violet Word Capsule after Reveal */}
          {isRevealed && (
            <div className="rounded-2xl bg-violet-600 text-white px-4 py-3 shadow-md fade-in">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 flex-wrap min-w-0">
                  <span className="text-lg font-bold tracking-tight">{currentWord.word}</span>
                  {currentWord.phonetic && (
                    <span className="text-xs font-mono text-violet-100">
                      {currentWord.phonetic}
                    </span>
                  )}
                  <span className="text-xs px-2 py-0.5 rounded-full bg-white/15 font-medium">
                    {currentWord.partOfSpeech} {currentWord.meaningZh}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setCapsuleExpanded((v) => !v)}
                  className="p-1.5 rounded-lg hover:bg-white/15 shrink-0"
                  aria-label="收合單字膠囊"
                >
                  {capsuleExpanded ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>
              </div>
              {capsuleExpanded && currentWord.explanationZh && (
                <p className="text-xs text-violet-100 mt-2 leading-relaxed border-t border-white/15 pt-2">
                  {currentWord.explanationZh}
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bottom White Two-Layer Control Panel */}
      <div className="bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md border-t border-zinc-200 dark:border-zinc-800 px-4 py-3 shrink-0 shadow-[0_-8px_30px_rgba(0,0,0,0.06)]">
        <div className="max-w-2xl mx-auto space-y-3">
          {/* Expandable Active Feature Panel */}
          {isRevealed && activeTab && (
            <div className="pb-1">
              <VocabQuizPanels
                activeTab={activeTab}
                word={currentWord}
                aiSettings={aiSettings}
                onWordUpdated={updateWordInQueue}
                onChangeVoiceGender={onChangeVoiceGender}
                onOpenAiSettings={onOpenSettings}
                onNotify={onNotify}
              />
            </div>
          )}

          {/* Layer 1: 5 Feature Icon Tabs */}
          {isRevealed && (
            <div className="grid grid-cols-5 gap-1.5">
              {TAB_ITEMS.map((tab) => {
                const Icon = tab.icon;
                const isSelected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab((prev) => (prev === tab.id ? null : tab.id))}
                    className={`relative flex flex-col items-center justify-center py-2 px-1 rounded-xl text-[11px] font-medium transition-colors ${
                      isSelected
                        ? 'bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300'
                        : 'text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                    }`}
                  >
                    <div className="relative">
                      <Icon className="w-4 h-4 mb-0.5" />
                      {tab.badge !== undefined && tab.badge > 0 && (
                        <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center">
                          {tab.badge}
                        </span>
                      )}
                    </div>
                    <span className="truncate max-w-full">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Layer 2: 3 Large Violet Control Buttons */}
          <div className="grid grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() =>
                speakSentence(currentWord.mainExampleEn, {
                  rate: 0.72,
                  voiceGender: aiSettings.voiceGender,
                })
              }
              className="flex flex-col sm:flex-row items-center justify-center gap-1.5 py-3 px-2 rounded-2xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold shadow-sm"
            >
              <Turtle className="w-4 h-4" />
              <span>聽力考試語速</span>
            </button>

            <button
              type="button"
              onClick={() =>
                speakSentence(currentWord.mainExampleEn, {
                  rate: 1.0,
                  voiceGender: aiSettings.voiceGender,
                })
              }
              className="flex flex-col sm:flex-row items-center justify-center gap-1.5 py-3 px-2 rounded-2xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold shadow-sm"
            >
              <Volume2 className="w-4 h-4" />
              <span>重聽</span>
            </button>

            <button
              type="button"
              onClick={() => void handleNextQuestion()}
              className="flex flex-col sm:flex-row items-center justify-center gap-1.5 py-3 px-2 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>下一題</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
