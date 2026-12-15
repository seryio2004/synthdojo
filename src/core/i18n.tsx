import React, { createContext, useContext } from 'react';

export type Locale = 'es' | 'en';

type I18nValue = {
  locale: Locale;
  setLocale: (l: Locale) => void;
  toggleLocale: () => void;
  t: (es: string, en: string) => string;
};

const I18nContext = createContext<I18nValue>({
  locale: 'es',
  setLocale: () => {},
  toggleLocale: () => {},
  t: (es) => es,
});

export function I18nProvider({
  locale,
  onChange,
  children,
}: {
  locale: Locale;
  onChange: (l: Locale) => void;
  children: React.ReactNode;
}) {
  const value: I18nValue = {
    locale,
    setLocale: onChange,
    toggleLocale: () => onChange(locale === 'es' ? 'en' : 'es'),
    t: (es, en) => (locale === 'en' ? en : es),
  };

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}
