import type { CandidateMeaning, WordLookupResult } from '../types';

interface DictionaryPhonetic {
  text?: string;
  audio?: string;
}

interface DictionaryDefinition {
  definition?: string;
  example?: string;
  synonyms?: string[];
}

interface DictionaryMeaning {
  partOfSpeech?: string;
  definitions?: DictionaryDefinition[];
  synonyms?: string[];
}

interface DictionaryEntry {
  word?: string;
  phonetic?: string;
  phonetics?: DictionaryPhonetic[];
  meanings?: DictionaryMeaning[];
}

const POS_SHORT_MAP: Record<string, string> = {
  noun: 'n.',
  verb: 'v.',
  adjective: 'adj.',
  adverb: 'adv.',
  preposition: 'prep.',
  conjunction: 'conj.',
  pronoun: 'pron.',
  interjection: 'interj.',
};

export function shortenPartOfSpeech(pos: string): string {
  const lower = pos.trim().toLowerCase();
  return POS_SHORT_MAP[lower] ?? pos.trim();
}

export function getCambridgeUrl(word: string): string {
  return `https://dictionary.cambridge.org/dictionary/english-chinese-traditional/${encodeURIComponent(
    word.trim().toLowerCase()
  )}`;
}

export function getOxfordUrl(word: string): string {
  return `https://www.oxfordlearnersdictionaries.com/definition/english/${encodeURIComponent(
    word.trim().toLowerCase()
  )}`;
}

export async function lookupFreeDictionary(word: string): Promise<WordLookupResult> {
  const cleanWord = word.trim();
  if (!cleanWord) {
    throw new Error('請輸入英文單字');
  }

  const res = await fetch(
    `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(cleanWord)}`
  );

  if (!res.ok) {
    if (res.status === 404) {
      throw new Error(`在免費公開字典找不到「${cleanWord}」，可使用下方「AI 補完」直接生成資料或手動編輯。`);
    }
    throw new Error(`字典 API 回應異常 (${res.status})`);
  }

  const entries = (await res.json()) as DictionaryEntry[];
  const first = entries[0];
  if (!first) {
    throw new Error('字典未回傳有效資料');
  }

  let phonetic = first.phonetic || '';
  let audioUrl = '';

  for (const entry of entries) {
    if (!phonetic && entry.phonetic) phonetic = entry.phonetic;
    for (const ph of entry.phonetics ?? []) {
      if (!phonetic && ph.text) phonetic = ph.text;
      if (!audioUrl && ph.audio) {
        audioUrl = ph.audio.startsWith('//') ? `https:${ph.audio}` : ph.audio;
      }
    }
  }

  const meanings: CandidateMeaning[] = [];
  let idx = 0;

  for (const entry of entries) {
    for (const m of entry.meanings ?? []) {
      const pos = shortenPartOfSpeech(m.partOfSpeech || 'n.');
      const groupSynonyms = m.synonyms ?? [];
      for (const def of (m.definitions ?? []).slice(0, 4)) {
        if (!def.definition) continue;
        const synonyms = [...new Set([...groupSynonyms, ...(def.synonyms ?? [])])].slice(0, 6);
        const examples = def.example
          ? [
              {
                id: `dict_ex_${idx}_${Date.now()}`,
                en: def.example,
                zh: '',
                contextHint: '字典例句',
                origin: 'dictionary' as const,
              },
            ]
          : [];
        meanings.push({
          id: `dict_m_${idx}_${Date.now()}`,
          partOfSpeech: pos,
          meaningZh: '',
          explanationZh: '',
          definitionEn: def.definition,
          synonyms,
          examples,
        });
        idx++;
      }
    }
  }

  return {
    word: first.word || cleanWord,
    phonetic,
    audioUrl,
    levelTag: '自訂',
    sourceTag: 'Dictionary API',
    forms: '',
    etymology: '',
    meanings,
  };
}

export async function fetchWordAudioQuietly(
  word: string
): Promise<{ audioUrl: string; phonetic: string }> {
  const cleanWord = word.trim();
  if (!cleanWord) return { audioUrl: '', phonetic: '' };

  try {
    const res = await fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(cleanWord)}`
    );
    if (!res.ok) return { audioUrl: '', phonetic: '' };
    const entries = (await res.json()) as DictionaryEntry[];
    let audioUrl = '';
    let phonetic = '';

    for (const entry of entries) {
      if (!phonetic && entry.phonetic) phonetic = entry.phonetic;
      for (const ph of entry.phonetics ?? []) {
        if (!phonetic && ph.text) phonetic = ph.text;
        if (!audioUrl && ph.audio) {
          audioUrl = ph.audio.startsWith('//') ? `https:${ph.audio}` : ph.audio;
        }
      }
    }
    return { audioUrl, phonetic };
  } catch {
    return { audioUrl: '', phonetic: '' };
  }
}
