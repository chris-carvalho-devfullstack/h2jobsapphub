'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export type DisplayFontScale = 'standard' | 'large' | 'extra-large';

interface DisplayPreferencesContextValue {
  fontScale: DisplayFontScale;
  setFontScale: (scale: DisplayFontScale) => void;
}

const STORAGE_KEY = 'h2jobs-display-font-scale';

const DisplayPreferencesContext = createContext<DisplayPreferencesContextValue | null>(null);

function isDisplayFontScale(value: string | null): value is DisplayFontScale {
  return value === 'standard' || value === 'large' || value === 'extra-large';
}

function applyFontScale(scale: DisplayFontScale) {
  document.documentElement.dataset.fontScale = scale;
}

export function DisplayPreferencesProvider({ children }: { children: ReactNode }) {
  const [fontScale, setFontScaleState] = useState<DisplayFontScale>('standard');

  useEffect(() => {
    try {
      const savedScale = window.localStorage.getItem(STORAGE_KEY);
      const initialScale = isDisplayFontScale(savedScale) ? savedScale : 'standard';
      setFontScaleState(initialScale);
      applyFontScale(initialScale);
    } catch {
      applyFontScale('standard');
    }
  }, []);

  const setFontScale = useCallback((scale: DisplayFontScale) => {
    setFontScaleState(scale);
    applyFontScale(scale);

    try {
      window.localStorage.setItem(STORAGE_KEY, scale);
    } catch {
      // A preferência continua aplicada durante esta sessão mesmo sem armazenamento local.
    }
  }, []);

  const value = useMemo(
    () => ({ fontScale, setFontScale }),
    [fontScale, setFontScale]
  );

  return (
    <DisplayPreferencesContext.Provider value={value}>
      {children}
    </DisplayPreferencesContext.Provider>
  );
}

export function useDisplayPreferences(): DisplayPreferencesContextValue {
  const context = useContext(DisplayPreferencesContext);

  if (!context) {
    throw new Error(
      'useDisplayPreferences deve ser utilizado dentro de DisplayPreferencesProvider.'
    );
  }

  return context;
}
