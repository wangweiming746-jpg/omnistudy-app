import type { VocabBook, VocabWord } from './vocab';

export const SUBJECTS = ['英文', '數學', '其他'] as const;

export type Subject = (typeof SUBJECTS)[number] | string;

export const ERROR_REASONS = ['觀念不清', '粗心大意', '邏輯跳躍', '時間不足'] as const;
export type ErrorReason = (typeof ERROR_REASONS)[number];

export const ERROR_STATUSES = ['未掌握', '複習中', '已攻克'] as const;
export type ErrorStatus = (typeof ERROR_STATUSES)[number];

export type ModuleId = 'dashboard' | 'memory' | 'pomodoro' | 'errors';

export interface NavItemMeta {
  id: ModuleId;
  label: string;
  shortLabel: string;
}

export const NAV_ITEMS_META: NavItemMeta[] = [
  { id: 'dashboard', label: '學習儀表板', shortLabel: '儀表板' },
  { id: 'memory', label: '記憶庫', shortLabel: '記憶庫' },
  { id: 'pomodoro', label: '專注番茄鐘', shortLabel: '番茄鐘' },
  { id: 'errors', label: '錯題復盤本', shortLabel: '錯題本' },
];

export type ThemeMode = 'light' | 'dark';

export interface FocusLog {
  id: string;
  date: string; // YYYY-MM-DD
  subject: string;
  minutes: number;
  durationMinutes?: number;
  completedAt?: string; // ISO timestamp
}

export type StudyActivityType = 'pomodoro' | 'vocab' | 'flashcard';

export interface StudyActivity {
  id: string;
  date: string; // YYYY-MM-DD
  type: StudyActivityType;
  minutes: number;
  count: number;
  completedAt: string; // ISO timestamp
}

export interface DailyTodo {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  completed: boolean;
  order: number;
}

export interface Deck {
  id: string;
  name: string;
  description: string;
}

export interface Flashcard {
  id: string;
  deckId: string;
  front: string;
  back: string;
  interval: number;
  repetitions: number;
  easeFactor: number;
  nextReview: string; // YYYY-MM-DD
}

export interface DeckWithCards extends Deck {
  cards: Flashcard[];
}

export interface CornellNote {
  id: string;
  title: string;
  subject: string;
  tags: string[];
  cues: string;
  content: string;
  summary: string;
  updatedAt: string; // YYYY-MM-DD
}

export interface FeynmanSheet {
  id: string;
  topic: string;
  simpleExplanation: string;
  gaps: string;
  analogy: string;
  rating: number; // 1..5
  createdAt: string; // YYYY-MM-DD
}

export type EisenhowerQuadrant = 'q1' | 'q2' | 'q3' | 'q4';

export interface StudyTask {
  id: string;
  title: string;
  subject: string;
  dueDate: string; // YYYY-MM-DD
  quadrant: EisenhowerQuadrant;
  completed: boolean;
}

export interface ErrorLog {
  id: string;
  subject: string;
  summary: string;
  wrongAttempt: string;
  reflection?: string;
  reason: ErrorReason;
  solution: string;
  status: ErrorStatus;
  date: string; // YYYY-MM-DD
  imageDataUrl?: string;
}

export interface AppSetting {
  key: string;
  value: string;
}

export interface BackupPayload {
  version?: number;
  exportedAt?: string;
  theme?: ThemeMode;
  focusLogs: FocusLog[];
  decks: Array<
    Deck & {
      cards: Array<Omit<Flashcard, 'deckId'> & { deckId?: string }>;
    }
  >;
  notes?: CornellNote[];
  feynmanSheets?: FeynmanSheet[];
  tasks?: StudyTask[];
  errorLogs: ErrorLog[];
  studyActivities?: StudyActivity[];
  vocabBooks?: VocabBook[];
  vocabWords?: VocabWord[];
  dailyTodos?: DailyTodo[];
}

export type ToastType = 'success' | 'error' | 'info';

export interface ToastItem {
  id: string;
  message: string;
  type: ToastType;
}

export type NoiseType = 'white' | 'pink' | 'brown';
export type TimerMode = 'pomodoro' | 'short' | 'long' | 'custom';
export type SM2Quality = 1 | 2 | 3 | 4;
