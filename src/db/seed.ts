import { db } from './database';
import { seedVocabIfEmpty } from './vocabSeed';

export const DEMO_CLEANED_FLAG = 'omnistudy_demo_cleaned_v1';

const LEGACY_DEMO_SUBJECTS = new Set([
  '演算法與資料結構',
  '英文閱讀與寫作',
  '線性代數',
  '系統設計',
]);
const LEGACY_DEMO_DECK_IDS = new Set(['deck_cs', 'deck_en']);
const LEGACY_DEMO_CARD_IDS = new Set(['c1', 'c2', 'c3', 'c4', 'e1', 'e2', 'e3']);
const LEGACY_DEMO_TASK_IDS = new Set(['t1', 't2', 't3', 't4', 't5']);
const LEGACY_DEMO_NOTE_IDS = new Set(['note_1', 'note_2']);
const LEGACY_DEMO_FEYNMAN_IDS = new Set(['feyn_1']);
const LEGACY_DEMO_ERROR_IDS = new Set(['err_1', 'err_2', 'err_3']);

export function getTodayStr(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * One-time safe migration cleanup:
 * Removes legacy seeded mock focusLogs, decks, flashcards, tasks, notes, Feynman sheets,
 * and errorLogs from older app versions while strictly preserving vocabBooks and vocabWords.
 */
export async function cleanupLegacyDemoDataOnce(): Promise<void> {
  try {
    if (localStorage.getItem(DEMO_CLEANED_FLAG) === 'true') return;
  } catch {
    // Continue if localStorage read throws
  }

  await db.transaction(
    'rw',
    [
      db.focusLogs,
      db.decks,
      db.flashcards,
      db.tasks,
      db.notes,
      db.feynmanSheets,
      db.errorLogs,
    ],
    async () => {
      const [focusLogs, decks, flashcards, tasks, notes, feynmanSheets, errorLogs] =
        await Promise.all([
          db.focusLogs.toArray(),
          db.decks.toArray(),
          db.flashcards.toArray(),
          db.tasks.toArray(),
          db.notes.toArray(),
          db.feynmanSheets.toArray(),
          db.errorLogs.toArray(),
        ]);

      const mockLogIds = focusLogs
        .filter((l) => /^log_\d+_\d+$/.test(l.id) || LEGACY_DEMO_SUBJECTS.has(l.subject))
        .map((l) => l.id);
      if (mockLogIds.length) await db.focusLogs.bulkDelete(mockLogIds);

      const mockDeckIds = decks
        .filter((d) => LEGACY_DEMO_DECK_IDS.has(d.id))
        .map((d) => d.id);
      if (mockDeckIds.length) await db.decks.bulkDelete(mockDeckIds);

      const mockCardIds = flashcards
        .filter((c) => LEGACY_DEMO_CARD_IDS.has(c.id))
        .map((c) => c.id);
      if (mockCardIds.length) await db.flashcards.bulkDelete(mockCardIds);

      const mockTaskIds = tasks
        .filter((t) => LEGACY_DEMO_TASK_IDS.has(t.id))
        .map((t) => t.id);
      if (mockTaskIds.length) await db.tasks.bulkDelete(mockTaskIds);

      const mockNoteIds = notes
        .filter((n) => LEGACY_DEMO_NOTE_IDS.has(n.id))
        .map((n) => n.id);
      if (mockNoteIds.length) await db.notes.bulkDelete(mockNoteIds);

      const mockFeynIds = feynmanSheets
        .filter((f) => LEGACY_DEMO_FEYNMAN_IDS.has(f.id))
        .map((f) => f.id);
      if (mockFeynIds.length) await db.feynmanSheets.bulkDelete(mockFeynIds);

      const mockErrIds = errorLogs
        .filter((e) => LEGACY_DEMO_ERROR_IDS.has(e.id))
        .map((e) => e.id);
      if (mockErrIds.length) await db.errorLogs.bulkDelete(mockErrIds);
    }
  );

  try {
    localStorage.setItem(DEMO_CLEANED_FLAG, 'true');
  } catch {
    // Ignore storage failures
  }
}

let initPromise: Promise<void> | null = null;

/**
 * Initializes the database cleanly without inserting mock focusLogs, flashcards, tasks,
 * Cornell notes, Feynman sheets, or error logs. Runs one-time legacy demo cleanup and
 * seeds the demo vocab book only if the vocab store is completely empty.
 */
export function seedDatabaseIfEmpty(): Promise<void> {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    await cleanupLegacyDemoDataOnce();

    const themeSetting = await db.settings.get('theme');
    if (!themeSetting) {
      await db.settings.put({
        key: 'theme',
        value: localStorage.getItem('omnistudy_theme') === 'dark' ? 'dark' : 'light',
      });
    }

    await seedVocabIfEmpty();
  })();

  return initPromise;
}

/**
 * Clears study statistics (focusLogs, studyActivities, tasks, decks, flashcards)
 * while strictly preserving vocabBooks and vocabWords.
 */
export async function resetStudyStatsPreservingVocab(): Promise<void> {
  await db.transaction(
    'rw',
    [db.focusLogs, db.studyActivities, db.tasks, db.dailyTodos, db.decks, db.flashcards],
    async () => {
      await Promise.all([
        db.focusLogs.clear(),
        db.studyActivities.clear(),
        db.tasks.clear(),
        db.dailyTodos.clear(),
        db.decks.clear(),
        db.flashcards.clear(),
      ]);
    }
  );
  try {
    localStorage.setItem(DEMO_CLEANED_FLAG, 'true');
  } catch {
    // Ignore storage failures
  }
}
