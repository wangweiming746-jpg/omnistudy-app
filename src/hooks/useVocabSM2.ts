import { getTodayStr } from '../db';
import type { SM2Quality, VocabSM2, VocabSM2Status } from '../types';

export function calculateVocabSM2(current: VocabSM2, quality: SM2Quality): VocabSM2 {
  const qMap: Record<SM2Quality, number> = { 1: 1, 2: 3, 3: 4, 4: 5 };
  const q = qMap[quality];

  let { interval, repetition, easeFactor } = current;
  if (q < 3) {
    repetition = 0;
    interval = 1;
  } else {
    if (repetition === 0) interval = 1;
    else if (repetition === 1) interval = 6;
    else interval = Math.round(interval * easeFactor);
    repetition += 1;
  }

  easeFactor = Math.max(1.3, easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
  if (quality === 2) interval = Math.max(1, Math.round(interval * 0.8));
  if (quality === 4) interval = Math.round(interval * 1.3);

  let status: VocabSM2Status = 'learning';
  if (quality === 1) status = 'learning';
  else if (repetition >= 2 && interval >= 6) status = 'mastered';

  return {
    interval,
    repetition,
    easeFactor: Number.parseFloat(easeFactor.toFixed(2)),
    nextReviewDate: getTodayStr(quality === 1 ? 0 : interval),
    status,
  };
}
