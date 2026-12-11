import { ExternalLink, Volume2 } from 'lucide-react';
import type { SpeechVoiceGender, VocabWord } from '../../types';
import { getCambridgeUrl, getOxfordUrl } from '../../utils/dictionaryApi';
import { playWordAudio } from '../../utils/speech';

interface VocabWordDetailViewProps {
  word: VocabWord;
  voiceGender: SpeechVoiceGender;
  showEnglishDef?: boolean;
}

export function VocabWordDetailView({
  word,
  voiceGender,
  showEnglishDef = true,
}: VocabWordDetailViewProps) {
  return (
    <div className="space-y-4 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className="text-xl font-bold text-zinc-900 dark:text-white">{word.word}</h4>
            {word.levelTag && (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300">
                {word.levelTag}
              </span>
            )}
            {word.partOfSpeech && (
              <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                {word.partOfSpeech}
              </span>
            )}
          </div>
          {word.phonetic && (
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 font-mono">{word.phonetic}</p>
          )}
        </div>

        <button
          type="button"
          onClick={() => void playWordAudio(word.audioUrl, word.word, voiceGender)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-violet-50 hover:bg-violet-100 dark:bg-violet-500/15 dark:hover:bg-violet-500/25 text-violet-700 dark:text-violet-300 text-xs font-semibold transition-colors"
        >
          <Volume2 className="w-4 h-4" />
          聽發音
        </button>
      </div>

      {/* Chinese Meaning & Explanation */}
      <div className="rounded-xl bg-zinc-50 dark:bg-zinc-800/60 p-3.5 space-y-1.5">
        <div className="font-semibold text-zinc-900 dark:text-zinc-100">{word.meaningZh}</div>
        {word.explanationZh && (
          <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
            {word.explanationZh}
          </p>
        )}
      </div>

      {/* English Definition */}
      {showEnglishDef && word.definitionEn && (
        <div className="space-y-1">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            英英釋義
          </div>
          <p className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
            {word.definitionEn}
          </p>
        </div>
      )}

      {/* Forms & Etymology */}
      {word.forms && (
        <div className="space-y-1">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            變化形式
          </div>
          <p className="text-xs text-zinc-700 dark:text-zinc-300">{word.forms}</p>
        </div>
      )}

      {word.etymology && (
        <div className="space-y-1">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            字源與記憶法
          </div>
          <p className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
            {word.etymology}
          </p>
        </div>
      )}

      {word.sourceTag && (
        <div className="text-[11px] text-zinc-400">詞彙來源：[{word.sourceTag}]</div>
      )}

      {/* Authoritative External Dictionaries */}
      <div className="flex flex-wrap gap-2 pt-1">
        <a
          href={getCambridgeUrl(word.word)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-200"
        >
          <span>劍橋英漢雙解</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
        <a
          href={getOxfordUrl(word.word)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-200"
        >
          <span>牛津高階字典</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </div>
  );
}
