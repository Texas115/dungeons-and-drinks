import { createContext, useContext, useState, type ReactNode } from 'react';
import type { AnyCardDef, Language } from '@dnd/shared';
import enJson from '../../../shared/i18n/en.json' with { type: 'json' };
import esJson from '../../../shared/i18n/es.json' with { type: 'json' };

type Dict = Record<string, unknown>;
const DICTS: Record<Language, Dict> = { es: esJson, en: enJson };

interface I18nContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
  cardName: (card: AnyCardDef) => string;
  cardText: (card: AnyCardDef) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function resolvePath(obj: Dict, path: string): string | undefined {
  const parts = path.split('.');
  let curr: unknown = obj;
  for (const part of parts) {
    if (curr && typeof curr === 'object' && part in (curr as Dict)) {
      curr = (curr as Dict)[part];
    } else {
      return undefined;
    }
  }
  return typeof curr === 'string' ? curr : undefined;
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>(() => {
    const saved = localStorage.getItem('dnd_lang');
    return saved === 'en' ? 'en' : 'es';
  });

  const setLang = (next: Language) => {
    setLangState(next);
    localStorage.setItem('dnd_lang', next);
  };

  const t = (key: string, params?: Record<string, string | number>): string => {
    let text = resolvePath(DICTS[lang], key) ?? resolvePath(DICTS.es, key) ?? key;
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        text = text.replaceAll(`{${k}}`, String(v));
      }
    }
    return text;
  };

  const cardName = (card: AnyCardDef): string =>
    lang === 'en' && card.nameEn ? card.nameEn : card.name;

  const cardText = (card: AnyCardDef): string =>
    lang === 'en' && card.textEn ? card.textEn : card.text;

  return (
    <I18nContext.Provider value={{ lang, setLang, t, cardName, cardText }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
