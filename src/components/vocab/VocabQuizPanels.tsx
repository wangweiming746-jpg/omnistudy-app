import { useState, type FormEvent } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Copy,
  Heart,
  Loader2,
  MessageSquareText,
  Mic,
  NotebookPen,
  Send,
  Star,
  Trash2,
  Turtle,
  Volume2,
} from 'lucide-react';
import { db, getTodayStr } from '../../db';
import type {
  AiSettings,
  SpeechVoiceGender,
  ToastType,
  VocabExtraExample,
  VocabMistakeNote,
  VocabQaItem,
  VocabWord,
} from '../../types';
import {
  computePronunciationSimilarity,
  isSpeechRecognitionSupported,
  speakSentence,
  startSpeechRecognition,
} from '../../utils/speech';
import { buildQaPrompt, callServerAiQa } from '../../utils/vocabAi';
import { VocabWordDetailView } from './VocabWordDetailView';

export type QuizTabId = 'examples' | 'mistakes' | 'ai_qa' | 'details' | 'pronunciation';

interface VocabQuizPanelsProps {
  activeTab: QuizTabId | null;
  word: VocabWord;
  aiSettings: AiSettings;
  onWordUpdated: (updated: VocabWord) => void;
  onChangeVoiceGender: (gender: SpeechVoiceGender) => void;
  onOpenAiSettings: () => void;
  onNotify: (message: string, type?: ToastType) => void;
}

const QUICK_QA_PROMPTS = [
  '這個單字有哪些常見近義詞？語氣有何差別？',
  '請拆解這句主例句的文法結構與重點片語。',
  '這個單字最常搭配哪些介系詞或動詞？',
  '有什麼好記的字根或聯想記憶技巧？',
];

export function VocabQuizPanels({
  activeTab,
  word,
  aiSettings,
  onWordUpdated,
  onChangeVoiceGender,
  onOpenAiSettings,
  onNotify,
}: VocabQuizPanelsProps) {
  // Mistake notes local state
  const [newNoteText, setNewNoteText] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteText, setEditingNoteText] = useState('');

  // AI QA local state
  const [questionInput, setQuestionInput] = useState('');
  const [routeAAnswerInput, setRouteAAnswerInput] = useState('');
  const [isAskingAi, setIsAskingAi] = useState(false);

  // Pronunciation test local state
  const [isRecording, setIsRecording] = useState(false);
  const [spokenText, setSpokenText] = useState('');
  const [similarityScore, setSimilarityScore] = useState<number | null>(null);
  const [pronunciationError, setPronunciationError] = useState<string | null>(null);

  if (!activeTab) return null;

  // 1. Extra Examples Panel
  if (activeTab === 'examples') {
    const toggleFavorite = async (exId: string) => {
      const updatedExamples = word.extraExamples.map((ex) =>
        ex.id === exId ? { ...ex, isFavorite: !ex.isFavorite } : ex
      );
      const next: VocabWord = { ...word, extraExamples: updatedExamples };
      await db.vocabWords.update(word.id, { extraExamples: updatedExamples });
      onWordUpdated(next);
    };

    const setAsMainExample = async (ex: VocabExtraExample) => {
      const remainingExtras = word.extraExamples.filter((item) => item.id !== ex.id);
      if (word.mainExampleEn.trim()) {
        remainingExtras.unshift({
          id: `ex_prev_${Date.now()}`,
          en: word.mainExampleEn,
          zh: word.mainExampleZh,
          contextHint: '原主測驗例句',
          isFavorite: false,
        });
      }
      const next: VocabWord = {
        ...word,
        mainExampleEn: ex.en,
        mainExampleZh: ex.zh,
        extraExamples: remainingExtras,
      };
      await db.vocabWords.update(word.id, {
        mainExampleEn: ex.en,
        mainExampleZh: ex.zh,
        extraExamples: remainingExtras,
      });
      onWordUpdated(next);
      onNotify('已將此例句設為主測驗例句！');
    };

    return (
      <div className="space-y-3 pt-3 border-t border-zinc-200 dark:border-zinc-800">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="text-xs font-bold text-zinc-700 dark:text-zinc-200 flex items-center gap-1.5">
            <BookOpen className="w-4 h-4 text-violet-500" />
            其他例句 ({word.extraExamples.length})
          </div>
          <div className="flex items-center gap-1 bg-zinc-100 dark:bg-zinc-800 p-0.5 rounded-lg text-[11px]">
            <button
              type="button"
              onClick={() => onChangeVoiceGender('female')}
              className={`px-2.5 py-1 rounded-md font-medium ${
                aiSettings.voiceGender === 'female'
                  ? 'bg-white dark:bg-zinc-900 text-violet-600 shadow-2xs'
                  : 'text-zinc-500'
              }`}
            >
              女聲
            </button>
            <button
              type="button"
              onClick={() => onChangeVoiceGender('male')}
              className={`px-2.5 py-1 rounded-md font-medium ${
                aiSettings.voiceGender === 'male'
                  ? 'bg-white dark:bg-zinc-900 text-violet-600 shadow-2xs'
                  : 'text-zinc-500'
              }`}
            >
              男聲
            </button>
          </div>
        </div>

        {word.extraExamples.length === 0 ? (
          <p className="text-xs text-zinc-400 py-4 text-center">此單字尚未收錄其他例句</p>
        ) : (
          <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
            {word.extraExamples.map((ex) => (
              <div
                key={ex.id}
                className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-800/40 p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-500">
                    {ex.contextHint || '延伸例句'}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        speakSentence(ex.en, { rate: 0.72, voiceGender: aiSettings.voiceGender })
                      }
                      className="p-1.5 rounded-lg bg-white dark:bg-zinc-900 text-violet-600 hover:bg-violet-50 border border-zinc-200 dark:border-zinc-700"
                      title="慢速朗讀 (0.72x)"
                    >
                      <Turtle className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        speakSentence(ex.en, { rate: 1.0, voiceGender: aiSettings.voiceGender })
                      }
                      className="p-1.5 rounded-lg bg-white dark:bg-zinc-900 text-indigo-600 hover:bg-indigo-50 border border-zinc-200 dark:border-zinc-700"
                      title="常速朗讀 (1.0x)"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void toggleFavorite(ex.id)}
                      className={`p-1.5 rounded-lg border ${
                        ex.isFavorite
                          ? 'bg-rose-50 border-rose-200 text-rose-500 dark:bg-rose-950/50 dark:border-rose-800'
                          : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-700 text-zinc-400'
                      }`}
                      title="收藏例句"
                    >
                      <Heart className={`w-3.5 h-3.5 ${ex.isFavorite ? 'fill-current' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => void setAsMainExample(ex)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-[10px] font-semibold"
                    >
                      <Star className="w-3 h-3" />
                      設為主測驗
                    </button>
                  </div>
                </div>
                <p className="text-xs font-medium text-zinc-900 dark:text-white leading-relaxed">
                  {ex.en}
                </p>
                {ex.zh && <p className="text-xs text-zinc-500 dark:text-zinc-400">{ex.zh}</p>}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // 2. Mistake Notes Panel
  if (activeTab === 'mistakes') {
    const handleAddNote = async (e: FormEvent) => {
      e.preventDefault();
      if (!newNoteText.trim()) return;
      const entry: VocabMistakeNote = {
        id: `mn_${Date.now()}`,
        wrongInput: '(手動筆記)',
        note: newNoteText.trim(),
        createdAt: getTodayStr(0),
      };
      const updatedNotes = [entry, ...word.mistakeNotes];
      await db.vocabWords.update(word.id, { mistakeNotes: updatedNotes });
      onWordUpdated({ ...word, mistakeNotes: updatedNotes });
      setNewNoteText('');
      onNotify('已新增錯題筆記');
    };

    const handleSaveEdit = async (id: string) => {
      const updatedNotes = word.mistakeNotes.map((n) =>
        n.id === id ? { ...n, note: editingNoteText.trim() || n.note } : n
      );
      await db.vocabWords.update(word.id, { mistakeNotes: updatedNotes });
      onWordUpdated({ ...word, mistakeNotes: updatedNotes });
      setEditingNoteId(null);
      onNotify('已更新錯題筆記');
    };

    const handleDeleteNote = async (id: string) => {
      const updatedNotes = word.mistakeNotes.filter((n) => n.id !== id);
      await db.vocabWords.update(word.id, { mistakeNotes: updatedNotes });
      onWordUpdated({ ...word, mistakeNotes: updatedNotes });
    };

    return (
      <div className="space-y-3 pt-3 border-t border-zinc-200 dark:border-zinc-800">
        <div className="text-xs font-bold text-zinc-700 dark:text-zinc-200 flex items-center gap-1.5">
          <NotebookPen className="w-4 h-4 text-rose-500" />
          錯題筆記 ({word.mistakeNotes.length})
        </div>

        <form onSubmit={(e) => void handleAddNote(e)} className="flex gap-2">
          <input
            value={newNoteText}
            onChange={(e) => setNewNoteText(e.target.value)}
            placeholder="寫下拼寫易錯點、詞形變化提醒..."
            className="flex-1 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-xs"
          />
          <button
            type="submit"
            className="px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold shrink-0"
          >
            新增筆記
          </button>
        </form>

        <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
          {word.mistakeNotes.length === 0 ? (
            <p className="text-xs text-zinc-400 text-center py-4">目前尚無錯題紀錄，表現很棒！</p>
          ) : (
            word.mistakeNotes.map((mn) => (
              <div
                key={mn.id}
                className="rounded-xl border border-rose-200/80 dark:border-rose-900/50 bg-rose-50/40 dark:bg-rose-950/20 p-3 text-xs space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-rose-600 dark:text-rose-400 font-semibold">
                    輸入紀錄：{mn.wrongInput}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-zinc-400">{mn.createdAt}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingNoteId(mn.id);
                        setEditingNoteText(mn.note);
                      }}
                      className="text-[11px] text-indigo-600 hover:underline"
                    >
                      編輯
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteNote(mn.id)}
                      className="text-zinc-400 hover:text-rose-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                {editingNoteId === mn.id ? (
                  <div className="flex gap-2">
                    <input
                      value={editingNoteText}
                      onChange={(e) => setEditingNoteText(e.target.value)}
                      className="flex-1 px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => void handleSaveEdit(mn.id)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold"
                    >
                      儲存
                    </button>
                  </div>
                ) : (
                  <p className="text-zinc-700 dark:text-zinc-300">{mn.note}</p>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  // 3. AI QA Panel
  if (activeTab === 'ai_qa') {
    const saveQaEntry = async (question: string, answer: string) => {
      const entry: VocabQaItem = {
        id: `qa_${Date.now()}`,
        question,
        answer,
        createdAt: getTodayStr(0),
      };
      const updatedQa = [entry, ...word.qaHistory];
      await db.vocabWords.update(word.id, { qaHistory: updatedQa });
      onWordUpdated({ ...word, qaHistory: updatedQa });
    };

    const handleAsk = async (promptQuestion?: string) => {
      const q = (promptQuestion ?? questionInput).trim();
      if (!q) return;

      if (aiSettings.mode === 'routeA') {
        try {
          await navigator.clipboard.writeText(buildQaPrompt(word, q));
          setQuestionInput(q);
          onNotify('已複製路線 A 提問指令！請貼給您的 Gemini 取得回覆後貼於下方保存');
        } catch {
          onNotify('複製失敗，請手動複製問題', 'error');
        }
        return;
      }

      setIsAskingAi(true);
      try {
        const answer = await callServerAiQa(word, q, aiSettings.pin);
        await saveQaEntry(q, answer);
        setQuestionInput('');
        onNotify('已取得 AI 回覆並存入我的問答！');
      } catch (err) {
        onNotify(
          err instanceof Error ? err.message : 'AI 問答失敗，可切換為路線 A 複製指令',
          'error'
        );
      } finally {
        setIsAskingAi(false);
      }
    };

    const handleSaveRouteAAnswer = async (e: FormEvent) => {
      e.preventDefault();
      if (!routeAAnswerInput.trim()) return;
      const q = questionInput.trim() || '單字與例句補充問答';
      await saveQaEntry(q, routeAAnswerInput.trim());
      setQuestionInput('');
      setRouteAAnswerInput('');
      onNotify('已將問答存入我的問答紀錄！');
    };

    return (
      <div className="space-y-3 pt-3 border-t border-zinc-200 dark:border-zinc-800">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="text-xs font-bold text-zinc-700 dark:text-zinc-200 flex items-center gap-1.5">
            <MessageSquareText className="w-4 h-4 text-violet-500" />
            AI 問答（{aiSettings.mode === 'routeB' ? '路線 B · Gemini API' : '路線 A · 免 API 複製指令'}）
          </div>
          <button
            type="button"
            onClick={onOpenAiSettings}
            className="text-[11px] text-violet-600 dark:text-violet-400 hover:underline"
          >
            切換路線 / PIN 設定
          </button>
        </div>

        {/* Quick Prompts */}
        <div className="space-y-1.5">
          <div className="text-[11px] text-zinc-400">常見考點快問：</div>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_QA_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={isAskingAi}
                onClick={() => void handleAsk(q)}
                className="px-2.5 py-1 rounded-full bg-violet-50 hover:bg-violet-100 dark:bg-violet-500/15 dark:hover:bg-violet-500/25 text-violet-700 dark:text-violet-300 text-[11px] font-medium"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        {/* Ask Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleAsk();
          }}
          className="flex gap-2"
        >
          <input
            value={questionInput}
            onChange={(e) => setQuestionInput(e.target.value)}
            placeholder={`針對「${word.word}」與當前例句提問...`}
            className="flex-1 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-xs"
          />
          <button
            type="submit"
            disabled={isAskingAi}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-xs font-semibold shrink-0"
          >
            {isAskingAi ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : aiSettings.mode === 'routeA' ? (
              <Copy className="w-3.5 h-3.5" />
            ) : (
              <Send className="w-3.5 h-3.5" />
            )}
            {aiSettings.mode === 'routeA' ? '複製指令' : '發送詢問'}
          </button>
        </form>

        {/* Route A Manual Paste Box */}
        {aiSettings.mode === 'routeA' && (
          <form
            onSubmit={(e) => void handleSaveRouteAAnswer(e)}
            className="rounded-xl bg-violet-50/50 dark:bg-violet-950/20 border border-violet-200/70 dark:border-violet-800/40 p-3 space-y-2"
          >
            <textarea
              rows={2}
              value={routeAAnswerInput}
              onChange={(e) => setRouteAAnswerInput(e.target.value)}
              placeholder="貼上 Gemini 回覆內容，即可存入「我的問答」..."
              className="w-full p-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!routeAAnswerInput.trim()}
                className="px-3 py-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 disabled:opacity-40 text-[11px] font-semibold"
              >
                存入我的問答
              </button>
            </div>
          </form>
        )}

        {/* Saved QA History */}
        <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
          <div className="text-[11px] font-semibold text-zinc-400">
            我的問答 ({word.qaHistory.length})
          </div>
          {word.qaHistory.length === 0 ? (
            <p className="text-xs text-zinc-400 py-3 text-center">尚無問答紀錄</p>
          ) : (
            word.qaHistory.map((qa) => (
              <div
                key={qa.id}
                className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-800/40 p-3 space-y-1.5 text-xs"
              >
                <div className="font-semibold text-violet-700 dark:text-violet-300">
                  Q：{qa.question}
                </div>
                <p className="text-zinc-700 dark:text-zinc-300 whitespace-pre-line leading-relaxed">
                  {qa.answer}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  // 4. Word Details Panel
  if (activeTab === 'details') {
    return (
      <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 max-h-72 overflow-y-auto pr-1">
        <VocabWordDetailView word={word} voiceGender={aiSettings.voiceGender} />
      </div>
    );
  }

  // 5. Pronunciation Check Panel
  const supported = isSpeechRecognitionSupported();

  const handleRecordPronunciation = () => {
    setPronunciationError(null);
    setIsRecording(true);
    startSpeechRecognition({
      onResult: (transcript) => {
        setSpokenText(transcript);
        setSimilarityScore(computePronunciationSimilarity(word.word, transcript));
      },
      onError: (msg) => {
        setPronunciationError(msg);
      },
      onEnd: () => {
        setIsRecording(false);
      },
    });
  };

  return (
    <div className="space-y-3 pt-3 border-t border-zinc-200 dark:border-zinc-800">
      <div className="flex items-center justify-between">
        <div className="text-xs font-bold text-zinc-700 dark:text-zinc-200 flex items-center gap-1.5">
          <Mic className="w-4 h-4 text-violet-500" />
          單字發音檢測：{word.word}
        </div>
        {word.phonetic && <span className="text-xs font-mono text-zinc-400">{word.phonetic}</span>}
      </div>

      {!supported ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 p-3 text-xs text-amber-700 dark:text-amber-300">
          目前瀏覽器不支援 Web Speech Recognition 錄音辨識，建議改用 Chrome、Edge 或最新版 Safari，或點擊下方「重聽」跟讀練習。
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3 py-2">
          <button
            type="button"
            disabled={isRecording}
            onClick={handleRecordPronunciation}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold shadow-sm transition-all ${
              isRecording
                ? 'bg-rose-600 text-white animate-pulse'
                : 'bg-violet-600 hover:bg-violet-700 text-white'
            }`}
          >
            <Mic className="w-4 h-4" />
            {isRecording ? '正在聆聽您的發音...' : `點擊唸出「${word.word}」`}
          </button>

          {pronunciationError && (
            <p className="text-xs text-rose-500 text-center">{pronunciationError}</p>
          )}

          {similarityScore !== null && (
            <div className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 p-3 text-center space-y-1">
              <div className="text-xs text-zinc-500">
                辨識結果：<span className="font-semibold text-zinc-900 dark:text-white">{spokenText}</span>
              </div>
              <div
                className={`text-sm font-bold flex items-center justify-center gap-1 ${
                  similarityScore >= 80
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : similarityScore >= 50
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                匹配度 {similarityScore}% ·{' '}
                {similarityScore >= 85
                  ? '發音非常標準！'
                  : similarityScore >= 60
                    ? '不錯，再微調重音會更自然！'
                    : '建議再聽一次示範發音後跟讀'}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
