import Dexie, { type Table } from 'dexie';
import type {
  AppSetting,
  CornellNote,
  Deck,
  ErrorLog,
  FeynmanSheet,
  Flashcard,
  FocusLog,
  StudyActivity,
  StudyTask,
  VocabBook,
  VocabWord,
} from '../types';

export class OmniStudyDB extends Dexie {
  focusLogs!: Table<FocusLog, string>;
  decks!: Table<Deck, string>;
  flashcards!: Table<Flashcard, string>;
  notes!: Table<CornellNote, string>;
  feynmanSheets!: Table<FeynmanSheet, string>;
  tasks!: Table<StudyTask, string>;
  errorLogs!: Table<ErrorLog, string>;
  settings!: Table<AppSetting, string>;
  vocabBooks!: Table<VocabBook, string>;
  vocabWords!: Table<VocabWord, string>;
  studyActivities!: Table<StudyActivity, string>;

  constructor() {
    super('OmniStudyDB');
    this.version(1).stores({
      focusLogs: 'id, date, subject',
      decks: 'id, name',
      flashcards: 'id, deckId, nextReview',
      notes: 'id, subject, updatedAt',
      feynmanSheets: 'id, createdAt',
      tasks: 'id, quadrant, completed, dueDate',
      errorLogs: 'id, subject, reason, status, date',
      settings: 'key',
    });
    this.version(2).stores({
      focusLogs: 'id, date, subject',
      decks: 'id, name',
      flashcards: 'id, deckId, nextReview',
      notes: 'id, subject, updatedAt',
      feynmanSheets: 'id, createdAt',
      tasks: 'id, quadrant, completed, dueDate',
      errorLogs: 'id, subject, reason, status, date',
      settings: 'key',
      vocabBooks: 'id, name, createdAt, order',
      vocabWords: 'id, bookId, word, levelTag',
    });
    this.version(3).stores({
      focusLogs: 'id, date, subject',
      decks: 'id, name',
      flashcards: 'id, deckId, nextReview',
      notes: 'id, subject, updatedAt',
      feynmanSheets: 'id, createdAt',
      tasks: 'id, quadrant, completed, dueDate',
      errorLogs: 'id, subject, reason, status, date',
      settings: 'key',
      vocabBooks: 'id, name, createdAt, order',
      vocabWords: 'id, bookId, word, levelTag',
      studyActivities: 'id, date, type, completedAt',
    });
  }
}

export const db = new OmniStudyDB();
