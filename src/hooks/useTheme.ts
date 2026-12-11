import { useCallback, useEffect, useState } from 'react';
import { db } from '../db';
import type { ThemeMode } from '../types';

const THEME_STORAGE_KEY = 'omnistudy_theme';

function applyDomTheme(theme: ThemeMode): void {
  const html = document.documentElement;
  if (theme === 'dark') html.classList.add('dark');
  else html.classList.remove('dark');
}

export function useTheme() {
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    applyDomTheme(theme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage failures
    }
  }, [theme]);

  useEffect(() => {
    let active = true;
    db.settings
      .get('theme')
      .then((setting) => {
        if (!active || !setting) return;
        if (setting.value === 'dark' || setting.value === 'light') {
          setThemeState(setting.value);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next);
    db.settings.put({ key: 'theme', value: next }).catch(() => {});
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      db.settings.put({ key: 'theme', value: next }).catch(() => {});
      return next;
    });
  }, []);

  return { theme, setTheme, toggleTheme };
}
