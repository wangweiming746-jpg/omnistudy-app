import { useCallback, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, LAST_BACKUP_KEY } from '../db';

const DISMISSED_KEY = 'omnistudy_backup_banner_dismissed_at';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const DISMISS_COOLDOWN_MS = 24 * 60 * 60 * 1000;

function readIsoMs(key: string): number | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const ms = Date.parse(raw);
    return Number.isFinite(ms) ? ms : null;
  } catch {
    return null;
  }
}

export function useBackupReminder() {
  const [lastBackupMs, setLastBackupMs] = useState<number | null>(() => readIsoMs(LAST_BACKUP_KEY));
  const [dismissedMs, setDismissedMs] = useState<number | null>(() => readIsoMs(DISMISSED_KEY));

  const recordCount = useLiveQuery(async () => {
    const [vocabCount, cardCount, focusCount, errCount] = await Promise.all([
      db.vocabWords.count(),
      db.flashcards.count(),
      db.focusLogs.count(),
      db.errorLogs.count(),
    ]);
    return vocabCount + cardCount + focusCount + errCount;
  }, [], 0);

  const { isOverdue, daysSinceBackup } = useMemo(() => {
    if (recordCount === 0) {
      return { isOverdue: false, daysSinceBackup: null as number | null };
    }
    if (lastBackupMs === null) {
      return { isOverdue: true, daysSinceBackup: null as number | null };
    }
    const diff = Date.now() - lastBackupMs;
    return {
      isOverdue: diff >= SEVEN_DAYS_MS,
      daysSinceBackup: Math.floor(diff / (24 * 60 * 60 * 1000)),
    };
  }, [recordCount, lastBackupMs]);

  const isTemporarilyDismissed =
    dismissedMs !== null && Date.now() - dismissedMs < DISMISS_COOLDOWN_MS;

  const showBanner = isOverdue && !isTemporarilyDismissed;

  const markBackedUp = useCallback(() => {
    const nowIso = new Date().toISOString();
    try {
      localStorage.setItem(LAST_BACKUP_KEY, nowIso);
      localStorage.removeItem(DISMISSED_KEY);
    } catch {
      // Ignore storage error
    }
    setLastBackupMs(Date.parse(nowIso));
    setDismissedMs(null);
  }, []);

  const dismissTemporarily = useCallback(() => {
    const nowIso = new Date().toISOString();
    try {
      localStorage.setItem(DISMISSED_KEY, nowIso);
    } catch {
      // Ignore storage error
    }
    setDismissedMs(Date.parse(nowIso));
  }, []);

  return {
    isOverdue,
    showBanner,
    daysSinceBackup,
    lastBackupMs,
    markBackedUp,
    dismissTemporarily,
  };
}
