import { db } from './database';
import { getTodayStr } from './seed';
import type { BackupPayload, Deck, Flashcard, ThemeMode } from '../types';

export const LAST_BACKUP_KEY = 'omnistudy_last_backup_at';

export async function exportBackupJSON(): Promise<void> {
  const [
    focusLogs,
    decks,
    flashcards,
    notes,
    feynmanSheets,
    tasks,
    errorLogs,
    studyActivities,
    vocabBooks,
    vocabWords,
    dailyTodos,
    themeSetting,
  ] = await Promise.all([
    db.focusLogs.toArray(),
    db.decks.toArray(),
    db.flashcards.toArray(),
    db.notes.toArray(),
    db.feynmanSheets.toArray(),
    db.tasks.toArray(),
    db.errorLogs.toArray(),
    db.studyActivities.toArray(),
    db.vocabBooks.toArray(),
    db.vocabWords.toArray(),
    db.dailyTodos.toArray(),
    db.settings.get('theme'),
  ]);

  const cardsByDeck = new Map<string, Flashcard[]>();
  for (const card of flashcards) {
    const arr = cardsByDeck.get(card.deckId) ?? [];
    arr.push(card);
    cardsByDeck.set(card.deckId, arr);
  }

  const payload: BackupPayload = {
    version: 4,
    exportedAt: new Date().toISOString(),
    theme: (themeSetting?.value as ThemeMode) || 'light',
    focusLogs,
    decks: decks.map((d) => ({
      ...d,
      cards: cardsByDeck.get(d.id) ?? [],
    })),
    notes,
    feynmanSheets,
    tasks,
    errorLogs,
    studyActivities,
    vocabBooks,
    vocabWords,
    dailyTodos,
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `OmniStudy_Backup_${getTodayStr(0)}.json`;
  a.click();
  URL.revokeObjectURL(url);

  try {
    localStorage.setItem(LAST_BACKUP_KEY, new Date().toISOString());
  } catch {
    // Ignore storage error
  }
}

export async function importBackupJSON(jsonText: string): Promise<ThemeMode | undefined> {
  const parsed = JSON.parse(jsonText) as Partial<BackupPayload> & {
    flashcards?: Flashcard[];
  };

  const hasValidStructure =
    Array.isArray(parsed.decks) ||
    Array.isArray(parsed.vocabBooks) ||
    Array.isArray(parsed.focusLogs) ||
    Array.isArray(parsed.errorLogs);

  if (!hasValidStructure) {
    throw new Error('無效的備份檔案格式');
  }

  const decks: Deck[] = [];
  const flashcards: Flashcard[] = [];

  if (Array.isArray(parsed.decks)) {
    for (const rawDeck of parsed.decks) {
      decks.push({
        id: rawDeck.id,
        name: rawDeck.name,
        description: rawDeck.description || '',
      });
      if (Array.isArray(rawDeck.cards)) {
        for (const c of rawDeck.cards) {
          flashcards.push({
            ...c,
            deckId: c.deckId || rawDeck.id,
          });
        }
      }
    }
  }

  if (Array.isArray(parsed.flashcards)) {
    for (const c of parsed.flashcards) {
      if (!flashcards.some((existing) => existing.id === c.id)) {
        flashcards.push(c);
      }
    }
  }

  const focusLogs = Array.isArray(parsed.focusLogs) ? parsed.focusLogs : [];
  const notes = Array.isArray(parsed.notes) ? parsed.notes : [];
  const feynmanSheets = Array.isArray(parsed.feynmanSheets) ? parsed.feynmanSheets : [];
  const tasks = Array.isArray(parsed.tasks) ? parsed.tasks : [];
  const errorLogs = Array.isArray(parsed.errorLogs) ? parsed.errorLogs : [];
  const studyActivities = Array.isArray(parsed.studyActivities) ? parsed.studyActivities : [];
  const dailyTodos = Array.isArray(parsed.dailyTodos) ? parsed.dailyTodos : [];
  const hasVocabInBackup =
    Array.isArray(parsed.vocabBooks) || Array.isArray(parsed.vocabWords);
  const vocabBooks = Array.isArray(parsed.vocabBooks) ? parsed.vocabBooks : [];
  const vocabWords = Array.isArray(parsed.vocabWords) ? parsed.vocabWords : [];

  const importedTheme: ThemeMode | undefined =
    parsed.theme === 'dark' || parsed.theme === 'light' ? parsed.theme : undefined;

  await db.transaction(
    'rw',
    [
      db.focusLogs,
      db.decks,
      db.flashcards,
      db.notes,
      db.feynmanSheets,
      db.tasks,
      db.errorLogs,
      db.studyActivities,
      db.dailyTodos,
      db.vocabBooks,
      db.vocabWords,
      db.settings,
    ],
    async () => {
      await Promise.all([
        db.focusLogs.clear(),
        db.decks.clear(),
        db.flashcards.clear(),
        db.notes.clear(),
        db.feynmanSheets.clear(),
        db.tasks.clear(),
        db.errorLogs.clear(),
        db.studyActivities.clear(),
        db.dailyTodos.clear(),
        ...(hasVocabInBackup ? [db.vocabBooks.clear(), db.vocabWords.clear()] : []),
      ]);

      if (focusLogs.length) await db.focusLogs.bulkPut(focusLogs);
      if (decks.length) await db.decks.bulkPut(decks);
      if (flashcards.length) await db.flashcards.bulkPut(flashcards);
      if (notes.length) await db.notes.bulkPut(notes);
      if (feynmanSheets.length) await db.feynmanSheets.bulkPut(feynmanSheets);
      if (tasks.length) await db.tasks.bulkPut(tasks);
      if (errorLogs.length) await db.errorLogs.bulkPut(errorLogs);
      if (studyActivities.length) await db.studyActivities.bulkPut(studyActivities);
      if (dailyTodos.length) await db.dailyTodos.bulkPut(dailyTodos);
      if (hasVocabInBackup) {
        if (vocabBooks.length) await db.vocabBooks.bulkPut(vocabBooks);
        if (vocabWords.length) await db.vocabWords.bulkPut(vocabWords);
        await db.settings.put({ key: 'vocab_seeded', value: 'true' });
      }
      if (importedTheme) {
        await db.settings.put({ key: 'theme', value: importedTheme });
      }
    }
  );

  return importedTheme;
}
