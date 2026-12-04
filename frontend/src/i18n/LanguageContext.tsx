import { createContext, useContext, useState, type ReactNode } from 'react';
import { authApi, getStoredToken } from '../api';
import { TRANSLATIONS, type Lang } from './translations';

const LANG_KEY = 'agrivision_lang';

interface LanguageContextValue {
  language: Lang;
  setLanguage: (lang: Lang) => void;
  toggleLanguage: () => void;
  t: (typeof TRANSLATIONS)['en'] | (typeof TRANSLATIONS)['hi'];
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLangState] = useState<Lang>(() => {
    const saved = localStorage.getItem(LANG_KEY);
    return saved === 'hi' ? 'hi' : 'en';
  });

  const setLanguage = (next: Lang) => {
    setLangState(next);
    localStorage.setItem(LANG_KEY, next);
    if (getStoredToken()) {
      authApi.updatePreferences(next).catch(() => {
        /* ignore network errors when updating preference */
      });
    }
  };

  const toggleLanguage = () => {
    setLanguage(language === 'en' ? 'hi' : 'en');
  };

  return (
    <LanguageContext.Provider
      value={{
        language,
        setLanguage,
        toggleLanguage,
        t: TRANSLATIONS[language],
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
