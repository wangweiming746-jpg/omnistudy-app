import type { SpeechVoiceGender } from '../types';

function pickEnglishVoice(gender: SpeechVoiceGender): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  const enVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  if (enVoices.length === 0) return null;

  const femaleHints = ['female', 'samantha', 'victoria', 'karen', 'zira', 'aria', 'jenny', 'aria', 'google us english'];
  const maleHints = ['male', 'alex', 'daniel', 'david', 'mark', 'guy', 'ryan', 'arthur', 'george'];
  const hints = gender === 'male' ? maleHints : femaleHints;

  const matched = enVoices.find((v) => {
    const lower = v.name.toLowerCase();
    return hints.some((h) => lower.includes(h));
  });
  return matched ?? enVoices.find((v) => v.lang === 'en-US') ?? enVoices[0];
}

export function speakSentence(
  text: string,
  options: { rate?: number; voiceGender?: SpeechVoiceGender } = {}
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) {
    return;
  }
  const { rate = 1.0, voiceGender = 'female' } = options;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = rate;
    const voice = pickEnglishVoice(voiceGender);
    if (voice) utterance.voice = voice;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore speech synthesis errors on restricted browsers
  }
}

export async function playWordAudio(
  audioUrl: string | undefined,
  word: string,
  voiceGender: SpeechVoiceGender = 'female'
): Promise<void> {
  if (audioUrl && audioUrl.trim()) {
    try {
      const audio = new Audio(audioUrl);
      await audio.play();
      return;
    } catch {
      // Fallback to Web Speech API
    }
  }
  speakSentence(word, { rate: 0.95, voiceGender });
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error?: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export function startSpeechRecognition(callbacks: {
  onResult: (transcript: string) => void;
  onError: (message: string) => void;
  onEnd?: () => void;
}): (() => void) | null {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    callbacks.onError('目前瀏覽器不支援語音辨識（建議使用 Chrome / Edge / Safari 最新版）');
    callbacks.onEnd?.();
    return null;
  }

  try {
    const recognition = new Ctor();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim() ?? '';
      if (transcript) {
        callbacks.onResult(transcript);
      } else {
        callbacks.onError('未辨識到清楚語音，請再試一次');
      }
    };

    recognition.onerror = (event) => {
      const errCode = event.error || 'unknown';
      if (errCode === 'not-allowed') {
        callbacks.onError('麥克風權限被拒絕，請允許瀏覽器使用麥克風');
      } else if (errCode === 'no-speech') {
        callbacks.onError('沒有偵測到語音輸入，請靠近麥克風再試一次');
      } else {
        callbacks.onError(`語音辨識失敗 (${errCode})`);
      }
    };

    recognition.onend = () => {
      callbacks.onEnd?.();
    };

    recognition.start();
    return () => {
      try {
        recognition.stop();
      } catch {
        // Ignore stop error
      }
    };
  } catch {
    callbacks.onError('無法啟動麥克風語音辨識');
    callbacks.onEnd?.();
    return null;
  }
}

function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

export function computePronunciationSimilarity(expected: string, spoken: string): number {
  const normA = expected.toLowerCase().replace(/[^a-z]/g, '');
  const normB = spoken.toLowerCase().replace(/[^a-z]/g, '');
  if (!normA || !normB) return 0;
  if (normA === normB) return 100;
  const maxLen = Math.max(normA.length, normB.length);
  const dist = levenshteinDistance(normA, normB);
  return Math.max(0, Math.round(((maxLen - dist) / maxLen) * 100));
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function getAcceptableForms(targetWord: string, formsText = ''): string[] {
  const base = targetWord.trim().toLowerCase();
  if (!base) return [];
  const candidates = new Set<string>([base]);

  // Extract ASCII words from forms description
  for (const token of formsText.match(/[a-zA-Z-]+/g) ?? []) {
    const clean = token.toLowerCase();
    if (clean.length >= 2) candidates.add(clean);
  }

  // Common inflections
  candidates.add(`${base}s`);
  candidates.add(`${base}es`);
  candidates.add(`${base}ed`);
  candidates.add(`${base}d`);
  candidates.add(`${base}ing`);
  if (base.endsWith('e') && base.length > 2) {
    candidates.add(`${base.slice(0, -1)}ing`);
  }
  if (base.endsWith('y') && base.length > 2) {
    candidates.add(`${base.slice(0, -1)}ies`);
    candidates.add(`${base.slice(0, -1)}ied`);
  }
  if (base.endsWith('s') && base.length > 3) {
    candidates.add(base.slice(0, -1));
  }

  return [...candidates].sort((a, b) => b.length - a.length);
}

export interface WordSpanMatch {
  before: string;
  matched: string;
  after: string;
}

export function findTargetWordSpan(
  sentence: string,
  targetWord: string,
  formsText = ''
): WordSpanMatch | null {
  if (!sentence || !targetWord) return null;
  const variants = getAcceptableForms(targetWord, formsText);
  if (variants.length === 0) return null;

  const pattern = new RegExp(`\\b(${variants.map(escapeRegExp).join('|')})\\b`, 'i');
  const match = sentence.match(pattern);
  if (!match || match.index === undefined) return null;

  return {
    before: sentence.slice(0, match.index),
    matched: match[0],
    after: sentence.slice(match.index + match[0].length),
  };
}

export function isAnswerAccepted(
  input: string,
  expectedMatchedWord: string,
  targetWord: string,
  formsText = ''
): boolean {
  const clean = input.trim().toLowerCase();
  if (!clean) return false;
  if (clean === expectedMatchedWord.toLowerCase()) return true;
  if (clean === targetWord.trim().toLowerCase()) return true;
  return getAcceptableForms(targetWord, formsText).includes(clean);
}

export function splitChineseHighlight(
  sentenceZh: string,
  meaningZh: string
): Array<{ text: string; highlight: boolean }> {
  if (!sentenceZh) return [];
  const terms = meaningZh
    .split(/[、，,;/；()\s]+/)
    .map((t) => t.trim().replace(/的$/g, ''))
    .filter((t) => t.length >= 2);

  for (const term of terms) {
    const idx = sentenceZh.indexOf(term);
    if (idx !== -1) {
      return [
        { text: sentenceZh.slice(0, idx), highlight: false },
        { text: term, highlight: true },
        { text: sentenceZh.slice(idx + term.length), highlight: false },
      ].filter((p) => p.text.length > 0);
    }
  }

  return [{ text: sentenceZh, highlight: false }];
}
