export interface VocabBook {
  id: string;
  name: string;
  createdAt: string;
  order: number;
}

export interface VocabExtraExample {
  id: string;
  en: string;
  zh: string;
  contextHint: string;
  isFavorite: boolean;
}

export interface VocabMistakeNote {
  id: string;
  wrongInput: string;
  note: string;
  createdAt: string;
}

export interface VocabQaItem {
  id: string;
  question: string;
  answer: string;
  createdAt: string;
}

export type VocabSM2Status = 'new' | 'learning' | 'mastered';

export interface VocabSM2 {
  interval: number;
  repetition: number;
  easeFactor: number;
  nextReviewDate: string; // YYYY-MM-DD
  status: VocabSM2Status;
}

export interface VocabWord {
  id: string;
  bookId: string;
  word: string;
  phonetic: string;
  audioUrl: string;
  levelTag: string;
  partOfSpeech: string;
  meaningZh: string;
  explanationZh: string;
  definitionEn: string;
  mainExampleEn: string;
  mainExampleZh: string;
  sourceTag: string;
  extraExamples: VocabExtraExample[];
  forms: string;
  etymology: string;
  mistakeNotes: VocabMistakeNote[];
  qaHistory: VocabQaItem[];
  sm2: VocabSM2;
}

export type AiMode = 'routeA' | 'routeB';
export type SpeechVoiceGender = 'female' | 'male';

export interface AiSettings {
  mode: AiMode;
  pin: string;
  voiceGender: SpeechVoiceGender;
}

export interface VocabSearchHistoryItem {
  word: string;
  phonetic?: string;
  meaningPreview?: string;
  searchedAt: string;
}

export interface CandidateExample {
  id: string;
  en: string;
  zh: string;
  contextHint: string;
  origin: 'dictionary' | 'ai' | 'manual';
}

export interface CandidateMeaning {
  id: string;
  partOfSpeech: string;
  meaningZh: string;
  explanationZh: string;
  definitionEn: string;
  synonyms: string[];
  examples: CandidateExample[];
}

export interface WordLookupResult {
  word: string;
  phonetic: string;
  audioUrl: string;
  levelTag: string;
  sourceTag: string;
  forms: string;
  etymology: string;
  meanings: CandidateMeaning[];
}

export interface BatchCandidateMeaning {
  id: string;
  partOfSpeech: string;
  meaningZh: string;
  explanationZh: string;
  definitionEn: string;
}

export interface BatchCandidateExample {
  id: string;
  en: string;
  zh: string;
  sourceTag: string;
  contextHint: string;
}

export interface BatchGeneratedWord {
  word: string;
  phonetic: string;
  audioUrl: string;
  levelTag: string;
  meanings: BatchCandidateMeaning[];
  examples: BatchCandidateExample[];
  forms: string;
  etymology: string;
}

export interface BatchReviewItem extends BatchGeneratedWord {
  uid: string;
  selected: boolean;
  targetBookId: string;
  selectedMeaningId: string;
  customPartOfSpeech: string;
  customMeaningZh: string;
  customExplanationZh: string;
  mainExampleId: string;
  extraExampleIds: string[];
  importedToBookName: string | null;
}
