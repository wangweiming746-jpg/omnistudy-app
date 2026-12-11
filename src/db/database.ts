import Dexie, { type Table } from 'dexie';
import type {
  AppSetting,
  CornellNote,
  Deck,
  ErrorLog,
  FeynmanSheet,
  Flashcard,
  FocusLog,
  StudyTask,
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
  }
}

export const db = new OmniStudyDB();
