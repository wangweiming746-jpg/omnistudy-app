import { useCallback, useState } from 'react';
import { SUBJECTS } from '../types';

const CUSTOM_SUBJECTS_KEY = 'omnistudy_custom_subjects_v1';

function loadSubjects(): string[] {
  try {
    const raw = localStorage.getItem(CUSTOM_SUBJECTS_KEY);
    if (!raw) return [...SUBJECTS];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      const cleaned = parsed
        .filter((s): s is string => typeof s === 'string')
        .map((s) => s.trim())
        .filter(Boolean);
      if (cleaned.length > 0) return cleaned;
    }
  } catch {
    // Fallback to default subjects
  }
  return [...SUBJECTS];
}

export function useCustomSubjects() {
  const [subjects, setSubjects] = useState<string[]>(loadSubjects);

  const persist = useCallback((next: string[]) => {
    setSubjects(next);
    try {
      localStorage.setItem(CUSTOM_SUBJECTS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const addSubject = useCallback(
    (name: string): boolean => {
      const trimmed = name.trim();
      if (!trimmed) return false;
      if (subjects.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
        return false;
      }
      persist([...subjects, trimmed]);
      return true;
    },
    [subjects, persist]
  );

  const removeSubject = useCallback(
    (name: string) => {
      const remaining = subjects.filter((s) => s !== name);
      persist(remaining.length > 0 ? remaining : [...SUBJECTS]);
    },
    [subjects, persist]
  );

  return { subjects, addSubject, removeSubject };
}
