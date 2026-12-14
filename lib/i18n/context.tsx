"use client";

import { createContext, useContext, ReactNode } from "react";
import translations, { Locale, Translations } from "./translations";

/**
 * El producto es solo inglés (decisión del fundador, 2026-12-14).
 * Se mantiene el contexto para no tocar los ~45 componentes que leen `t`.
 */
interface I18nContextValue {
  locale: Locale;
  t: Translations;
}

const VALUE: I18nContextValue = { locale: "en", t: translations.en };

const I18nContext = createContext<I18nContextValue>(VALUE);

export function I18nProvider({ children }: { children: ReactNode }) {
  return <I18nContext.Provider value={VALUE}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
