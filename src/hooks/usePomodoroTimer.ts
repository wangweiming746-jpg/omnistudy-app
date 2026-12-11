import { useCallback, useEffect, useRef, useState } from 'react';
import { db, getTodayStr } from '../db';
import { SUBJECTS, type TimerMode, type ToastType } from '../types';

export function formatTimerClock(sec: number): string {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export function usePomodoroTimer(onNotify?: (message: string, type?: ToastType) => void) {
  const [mode, setModeState] = useState<TimerMode>('pomodoro');
  const [customMinutes, setCustomMinutesState] = useState<number>(40);
  const [totalSeconds, setTotalSeconds] = useState<number>(25 * 60);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(25 * 60);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [subject, setSubject] = useState<string>(() => {
    try {
      const raw = localStorage.getItem('omnistudy_custom_subjects_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && typeof parsed[0] === 'string' && parsed[0].trim()) {
          return parsed[0].trim();
        }
      }
    } catch {
      // Fallback
    }
    return SUBJECTS[0];
  });

  const modeRef = useRef(mode);
  const totalSecondsRef = useRef(totalSeconds);
  const remainingSecondsRef = useRef(remainingSeconds);
  const subjectRef = useRef(subject);
  modeRef.current = mode;
  totalSecondsRef.current = totalSeconds;
  remainingSecondsRef.current = remainingSeconds;
  subjectRef.current = subject;

  const recordFocusMinutes = useCallback(
    async (minsLogged: number, subj: string) => {
      const today = getTodayStr(0);
      const completedAt = new Date().toISOString();
      const idSuffix = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

      await db.transaction('rw', [db.focusLogs, db.studyActivities], async () => {
        await db.focusLogs.add({
          id: `focus_${idSuffix}`,
          date: today,
          subject: subj,
          minutes: minsLogged,
          durationMinutes: minsLogged,
          completedAt,
        });
        await db.studyActivities.add({
          id: `act_pomo_${idSuffix}`,
          date: today,
          type: 'pomodoro',
          minutes: minsLogged,
          count: 1,
          completedAt,
        });
      });
    },
    []
  );

  const completeSession = useCallback(async () => {
    setIsRunning(false);
    const currentMode = modeRef.current;
    const currentTotal = totalSecondsRef.current;
    const currentSubject = subjectRef.current;
    const minsLogged = Math.max(1, Math.round(currentTotal / 60));

    if (currentMode === 'pomodoro' || currentMode === 'custom') {
      try {
        await recordFocusMinutes(minsLogged, currentSubject);
        onNotify?.(`太棒了！已完成 ${minsLogged} 分鐘「${currentSubject}」專注！`, 'success');
      } catch {
        onNotify?.('專注紀錄寫入失敗', 'error');
      }
    } else {
      onNotify?.('休息結束，準備開始下一輪專注！', 'info');
    }

    setRemainingSeconds(currentTotal);
  }, [onNotify, recordFocusMinutes]);

  useEffect(() => {
    if (!isRunning) return;
    const interval = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          void completeSession();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isRunning, completeSession]);

  const setMode = useCallback(
    (nextMode: TimerMode, overrideCustom?: number) => {
      setIsRunning(false);
      setModeState(nextMode);
      let mins = 25;
      if (nextMode === 'short') mins = 5;
      else if (nextMode === 'long') mins = 15;
      else if (nextMode === 'custom') mins = overrideCustom ?? customMinutes;

      const secs = mins * 60;
      setTotalSeconds(secs);
      setRemainingSeconds(secs);
    },
    [customMinutes]
  );

  const updateCustomMinutes = useCallback(
    (val: number) => {
      const clamped = Math.max(1, Math.min(180, Number.isFinite(val) ? Math.round(val) : 25));
      setCustomMinutesState(clamped);
      if (modeRef.current === 'custom') {
        setMode('custom', clamped);
      }
    },
    [setMode]
  );

  const toggleTimer = useCallback(() => {
    setIsRunning((prev) => !prev);
  }, []);

  const resetTimer = useCallback(() => {
    setIsRunning(false);
    setRemainingSeconds(totalSecondsRef.current);
  }, []);

  const finishAndRecordEarly = useCallback(async () => {
    const elapsedSeconds = totalSecondsRef.current - remainingSecondsRef.current;
    const minsLogged = Math.floor(elapsedSeconds / 60);
    setIsRunning(false);
    setRemainingSeconds(totalSecondsRef.current);

    if (modeRef.current !== 'pomodoro' && modeRef.current !== 'custom') {
      onNotify?.('休息計時不計入專注時數', 'info');
      return;
    }
    if (minsLogged < 1) {
      onNotify?.('累計專注需達 1 分鐘以上才能記錄', 'info');
      return;
    }

    try {
      await recordFocusMinutes(minsLogged, subjectRef.current);
      onNotify?.(`已記錄 ${minsLogged} 分鐘「${subjectRef.current}」專注！`, 'success');
    } catch {
      onNotify?.('專注紀錄寫入失敗', 'error');
    }
  }, [onNotify, recordFocusMinutes]);

  const elapsedSeconds = Math.max(0, totalSeconds - remainingSeconds);

  return {
    mode,
    customMinutes,
    totalSeconds,
    remainingSeconds,
    elapsedSeconds,
    isRunning,
    subject,
    setSubject,
    setMode,
    updateCustomMinutes,
    toggleTimer,
    resetTimer,
    finishAndRecordEarly,
  };
}
