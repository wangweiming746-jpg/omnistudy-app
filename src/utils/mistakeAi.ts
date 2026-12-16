import type { ErrorReason } from '../types';
import { ERROR_REASONS } from '../types';

export interface AnalyzedMistakeResult {
  questionText: string;
  subject: string;
  errorReason: ErrorReason;
  solutionHint: string;
}

interface AnalyzeMistakeResponse {
  ok: boolean;
  code?: string;
  message?: string;
  data?: {
    questionText?: string;
    subject?: string;
    errorReason?: string;
    solutionHint?: string;
  };
}

export async function callServerAnalyzeMistake(
  imageDataUrl: string,
  pin: string
): Promise<AnalyzedMistakeResult> {
  const res = await fetch('/api/ai', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-app-ai-pin': pin.trim(),
    },
    body: JSON.stringify({
      action: 'analyze_mistake',
      imageBase64: imageDataUrl,
      mimeType: 'image/jpeg',
    }),
  });

  const payload = (await res.json().catch(() => null)) as AnalyzeMistakeResponse | null;
  if (!res.ok || !payload?.ok || !payload.data) {
    throw new Error(
      payload?.message ||
        '目前未啟用雲端 AI 解析或 PIN 驗證未通過，您仍可直接手動填寫題幹與反思並儲存。'
    );
  }

  const rawReason = payload.data.errorReason?.trim() ?? '';
  const validReason = ERROR_REASONS.includes(rawReason as ErrorReason)
    ? (rawReason as ErrorReason)
    : '觀念不清';

  return {
    questionText: (payload.data.questionText || '').trim(),
    subject: (payload.data.subject || '其他').trim(),
    errorReason: validReason,
    solutionHint: (payload.data.solutionHint || '').trim(),
  };
}
