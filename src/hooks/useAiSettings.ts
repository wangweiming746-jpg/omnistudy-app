import { useCallback, useState } from 'react';
import type { AiMode, AiSettings, SpeechVoiceGender } from '../types';

const AI_SETTINGS_KEY = 'omnistudy_ai_settings_v1';

const DEFAULT_AI_SETTINGS: AiSettings = {
  mode: 'routeA',
  pin: '',
  voiceGender: 'female',
};

function loadAiSettings(): AiSettings {
  try {
    const raw = localStorage.getItem(AI_SETTINGS_KEY);
    if (!raw) return DEFAULT_AI_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AiSettings>;
    return {
      mode: parsed.mode === 'routeB' ? 'routeB' : 'routeA',
      pin: typeof parsed.pin === 'string' ? parsed.pin : '',
      voiceGender: parsed.voiceGender === 'male' ? 'male' : 'female',
    };
  } catch {
    return DEFAULT_AI_SETTINGS;
  }
}

export function useAiSettings() {
  const [settings, setSettings] = useState<AiSettings>(loadAiSettings);

  const persist = useCallback((next: AiSettings) => {
    setSettings(next);
    try {
      localStorage.setItem(AI_SETTINGS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage error
    }
  }, []);

  const setMode = useCallback(
    (mode: AiMode) => {
      persist({ ...settings, mode });
    },
    [settings, persist]
  );

  const setPin = useCallback(
    (pin: string) => {
      persist({ ...settings, pin });
    },
    [settings, persist]
  );

  const setVoiceGender = useCallback(
    (voiceGender: SpeechVoiceGender) => {
      persist({ ...settings, voiceGender });
    },
    [settings, persist]
  );

  return {
    settings,
    setMode,
    setPin,
    setVoiceGender,
  };
}
