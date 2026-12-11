import type {
  BatchCandidateExample,
  BatchCandidateMeaning,
  BatchGeneratedWord,
  CandidateMeaning,
  VocabWord,
  WordLookupResult,
} from '../types';

interface RawAiExample {
  en?: string;
  zh?: string;
  contextHint?: string;
}

interface RawAiMeaning {
  partOfSpeech?: string;
  meaningZh?: string;
  explanationZh?: string;
  definitionEn?: string;
  synonyms?: string[];
  examples?: RawAiExample[];
}

interface RawAiWordPayload {
  word?: string;
  phonetic?: string;
  levelTag?: string;
  sourceTag?: string;
  forms?: string;
  etymology?: string;
  meanings?: RawAiMeaning[];
}

export function buildEnrichWordPrompt(words: string[]): string {
  const listText = words.map((w) => w.trim()).filter(Boolean).join(', ');
  const isSingle = words.length <= 1;

  return `你是一位專業英語詞彙與台灣繁體中文教學編輯。請針對以下英文單字產出嚴格符合格式的 JSON（不要輸出多餘解釋文字）：
目標單字：${listText}

請回傳${isSingle ? '單一 JSON 物件' : 'JSON 陣列（每個單字一個物件）'}，欄位格式如下：
${isSingle ? '' : '[\n'}  {
    "word": "英文單字",
    "phonetic": "/IPA音標/",
    "levelTag": "建議難度（如：20級、15級、CEFR B2）",
    "sourceTag": "建議詞彙來源（如：學測高頻、多益商務、日常口語）",
    "forms": "詞性與變化形式",
    "etymology": "繁體中文字根字首記憶法",
    "meanings": [
      {
        "partOfSpeech": "n. / v. / adj.",
        "meaningZh": "簡明繁體中文核心釋義",
        "explanationZh": "詳細中文用法與語境解說",
        "definitionEn": "Concise English definition",
        "synonyms": ["synonym1", "synonym2"],
        "examples": [
          {
            "en": "Natural English example sentence containing the target word.",
            "zh": "自然流暢的繁體中文翻譯。",
            "contextHint": "語境標籤（如：日常生活、職場）"
          }
        ]
      }
    ]
  }${isSingle ? '' : '\n]'}

要求：每個單字至少提供 2 組常見中文釋義，每組釋義下提供 3 句以上自然的中英對照例句。`;
}

function normalizeWordPayload(raw: RawAiWordPayload, idx: number): WordLookupResult {
  const word = (raw.word || '').trim();
  if (!word) {
    throw new Error('JSON 缺少 word 欄位');
  }

  const meanings: CandidateMeaning[] = (raw.meanings ?? []).map((m, mIdx) => ({
    id: `ai_m_${idx}_${mIdx}_${Date.now()}`,
    partOfSpeech: (m.partOfSpeech || 'n.').trim(),
    meaningZh: (m.meaningZh || '').trim(),
    explanationZh: (m.explanationZh || '').trim(),
    definitionEn: (m.definitionEn || '').trim(),
    synonyms: Array.isArray(m.synonyms) ? m.synonyms.filter(Boolean) : [],
    examples: (m.examples ?? [])
      .filter((ex) => ex.en && ex.en.trim())
      .map((ex, eIdx) => ({
        id: `ai_ex_${idx}_${mIdx}_${eIdx}_${Date.now()}`,
        en: (ex.en || '').trim(),
        zh: (ex.zh || '').trim(),
        contextHint: (ex.contextHint || 'AI 補完例句').trim(),
        origin: 'ai' as const,
      })),
  }));

  return {
    word,
    phonetic: (raw.phonetic || '').trim(),
    audioUrl: '',
    levelTag: (raw.levelTag || '自訂').trim(),
    sourceTag: (raw.sourceTag || 'AI 詞彙補完').trim(),
    forms: (raw.forms || '').trim(),
    etymology: (raw.etymology || '').trim(),
    meanings,
  };
}

export function parseAiEnrichJson(rawText: string): WordLookupResult[] {
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const jsonStr = fenced ? fenced[1].trim() : trimmed;
  const parsed = JSON.parse(jsonStr) as RawAiWordPayload | RawAiWordPayload[];

  const items = Array.isArray(parsed) ? parsed : [parsed];
  if (items.length === 0) {
    throw new Error('JSON 內沒有單字資料');
  }
  return items.map((item, idx) => normalizeWordPayload(item, idx));
}

export function buildQaPrompt(
  word: Pick<VocabWord, 'word' | 'partOfSpeech' | 'meaningZh' | 'mainExampleEn' | 'mainExampleZh'>,
  question: string
): string {
  return `請用繁體中文回答以下英文詞彙問題，條列清楚且聚焦文法結構與近義詞辨析：
- 目標單字：${word.word}（${word.partOfSpeech} / ${word.meaningZh}）
- 當前例句：${word.mainExampleEn}
- 例句翻譯：${word.mainExampleZh}
- 我的問題：${question}`;
}

interface ApiResponse<T> {
  ok: boolean;
  code?: string;
  message?: string;
  data?: T;
}

export async function callServerAiEnrich(word: string, pin: string): Promise<WordLookupResult> {
  const res = await fetch('/api/ai', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-app-ai-pin': pin.trim(),
    },
    body: JSON.stringify({
      action: 'enrich_word',
      word: word.trim(),
    }),
  });

  const payload = (await res.json().catch(() => null)) as ApiResponse<RawAiWordPayload> | null;
  if (!res.ok || !payload?.ok || !payload.data) {
    throw new Error(
      payload?.message || `AI 伺服器錯誤 (${res.status})，可於設定切換為路線 A（免 API 模式）`
    );
  }

  return normalizeWordPayload(payload.data, 0);
}

export async function callServerAiQa(
  word: Pick<VocabWord, 'word' | 'partOfSpeech' | 'meaningZh' | 'mainExampleEn' | 'mainExampleZh'>,
  question: string,
  pin: string
): Promise<string> {
  const res = await fetch('/api/ai', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-app-ai-pin': pin.trim(),
    },
    body: JSON.stringify({
      action: 'ask_qa',
      word: word.word,
      partOfSpeech: word.partOfSpeech,
      meaningZh: word.meaningZh,
      mainExampleEn: word.mainExampleEn,
      mainExampleZh: word.mainExampleZh,
      question,
    }),
  });

  const payload = (await res.json().catch(() => null)) as ApiResponse<{ answer: string }> | null;
  if (!res.ok || !payload?.ok || !payload.data?.answer) {
    throw new Error(
      payload?.message || `AI 問答失敗 (${res.status})，可改用路線 A 複製提問指令`
    );
  }

  return payload.data.answer;
}

interface RawBatchExample {
  en?: string;
  zh?: string;
  sourceTag?: string;
  contextHint?: string;
}

interface RawBatchMeaning {
  partOfSpeech?: string;
  meaningZh?: string;
  explanationZh?: string;
  definitionEn?: string;
  examples?: RawBatchExample[];
}

interface RawBatchWordItem {
  word?: string;
  phonetic?: string;
  levelTag?: string;
  sourceTag?: string;
  meanings?: RawBatchMeaning[];
  examples?: RawBatchExample[];
  forms?: string;
  etymology?: string;
}

export function buildBatchAiPrompt(words: string[]): string {
  const listText = words.map((w) => w.trim()).filter(Boolean).join(', ');
  return `你是一位專業英語詞彙與台灣繁體中文教學編輯。請針對以下 ${words.length} 個英文單字產出嚴格符合格式的 JSON 陣列（不要輸出多餘解釋文字或 Markdown）：
目標單字清單：${listText}

請回傳一個 JSON 陣列，每筆物件對應一個單字：
[
  {
    "word": "英文原形單字",
    "phonetic": "/IPA音標/",
    "levelTag": "建議難度（例如：CEFR B2、高頻、20級）",
    "meanings": [
      {
        "partOfSpeech": "n. / v. / adj.",
        "meaningZh": "精準繁體中文核心釋義",
        "explanationZh": "詳細中文用法與語境解析",
        "definitionEn": "Concise English definition"
      }
    ],
    "examples": [
      {
        "en": "Natural English example sentence containing the target word.",
        "zh": "自然流暢的繁體中文翻譯。",
        "sourceTag": "建議詞彙來源（例如：多益高頻、學術閱讀）",
        "contextHint": "語境標籤（例如：職場溝通、日常生活）"
      }
    ],
    "forms": "詞形變化與衍生詞",
    "etymology": "繁體中文字根字首與記憶拆解"
  }
]
要求：每個單字至少提供 1 至 3 組候選釋義（meanings），以及至少 2 至 3 組含中英對照的候選例句（examples）。`;
}

function normalizeBatchItem(raw: RawBatchWordItem, idx: number): BatchGeneratedWord {
  const word = (raw.word || '').trim();
  if (!word) {
    throw new Error(`第 ${idx + 1} 筆資料缺少 word 欄位`);
  }

  const stamp = Date.now();
  const meanings: BatchCandidateMeaning[] = (raw.meanings ?? []).map((m, mIdx) => ({
    id: `bm_${idx}_${mIdx}_${stamp}`,
    partOfSpeech: (m.partOfSpeech || 'n.').trim(),
    meaningZh: (m.meaningZh || '').trim() || '待補充釋義',
    explanationZh: (m.explanationZh || '').trim(),
    definitionEn: (m.definitionEn || '').trim(),
  }));

  if (meanings.length === 0) {
    meanings.push({
      id: `bm_${idx}_0_${stamp}`,
      partOfSpeech: 'n.',
      meaningZh: '待補充釋義',
      explanationZh: '',
      definitionEn: '',
    });
  }

  // Support top-level examples[] AND gracefully flatten nested meanings[].examples[] if an LLM emits them
  const rawExamples: RawBatchExample[] = Array.isArray(raw.examples) ? [...raw.examples] : [];
  if (rawExamples.length === 0) {
    for (const m of raw.meanings ?? []) {
      if (Array.isArray(m.examples)) {
        rawExamples.push(...m.examples);
      }
    }
  }

  const examples: BatchCandidateExample[] = rawExamples
    .filter((ex) => ex.en && ex.en.trim())
    .map((ex, eIdx) => ({
      id: `bex_${idx}_${eIdx}_${stamp}`,
      en: (ex.en || '').trim(),
      zh: (ex.zh || '').trim(),
      sourceTag: (ex.sourceTag || raw.sourceTag || 'AI 批次生成').trim(),
      contextHint: (ex.contextHint || '實用情境').trim(),
    }));

  return {
    word,
    phonetic: (raw.phonetic || '').trim(),
    audioUrl: '',
    levelTag: (raw.levelTag || '高頻').trim(),
    meanings,
    examples,
    forms: (raw.forms || '').trim(),
    etymology: (raw.etymology || '').trim(),
  };
}

export function parseBatchAiJson(rawText: string): BatchGeneratedWord[] {
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const jsonStr = fenced ? fenced[1].trim() : trimmed;
  const parsed = JSON.parse(jsonStr) as
    | RawBatchWordItem
    | RawBatchWordItem[]
    | { words?: RawBatchWordItem[]; items?: RawBatchWordItem[] };

  let items: RawBatchWordItem[] = [];
  if (Array.isArray(parsed)) {
    items = parsed;
  } else if (parsed && typeof parsed === 'object') {
    const obj = parsed as { words?: RawBatchWordItem[]; items?: RawBatchWordItem[] };
    if (Array.isArray(obj.words)) {
      items = obj.words;
    } else if (Array.isArray(obj.items)) {
      items = obj.items;
    } else {
      items = [parsed as RawBatchWordItem];
    }
  }

  if (items.length === 0) {
    throw new Error('JSON 陣列內沒有單字資料');
  }

  return items.map((item, idx) => normalizeBatchItem(item, idx));
}

export async function callServerBatchAiEnrich(
  words: string[],
  pin: string,
  signal?: AbortSignal
): Promise<BatchGeneratedWord[]> {
  const res = await fetch('/api/ai', {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
      'x-app-ai-pin': pin.trim(),
    },
    body: JSON.stringify({
      action: 'batch_enrich_words',
      words,
    }),
  });

  const payload = (await res.json().catch(() => null)) as ApiResponse<RawBatchWordItem[]> | null;
  if (!res.ok || !payload?.ok || !Array.isArray(payload.data)) {
    throw new Error(
      payload?.message || `批次 AI 伺服器錯誤 (${res.status})，可改用路線 A（免 API 模式）`
    );
  }

  return payload.data.map((item, idx) => normalizeBatchItem(item, idx));
}
