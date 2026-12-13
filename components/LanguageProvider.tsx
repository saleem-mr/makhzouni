"use client";

import * as React from "react";
import { translations, type Lang, type Dictionary } from "@/lib/i18n";

type ContextValue = {
  lang: Lang;
  dir: "rtl" | "ltr";
  locale: string;
  setLang: (lang: Lang) => void;
  toggleLang: () => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
};

const LanguageContext = React.createContext<ContextValue>({
  lang: "ar",
  dir: "rtl",
  locale: "ar-EG",
  setLang: () => {},
  toggleLang: () => {},
  t: (key: string) => key,
});

function lookup(obj: unknown, path: string): string {
  const value = path.split(".").reduce<unknown>((acc, part) => {
    if (acc && typeof acc === "object" && part in (acc as Record<string, unknown>)) {
      return (acc as Record<string, unknown>)[part];
    }
    return undefined;
  }, obj);
  return typeof value === "string" ? value : path;
}

export function LanguageProvider({
  initialLang = "ar",
  children,
}: {
  initialLang?: Lang;
  children: React.ReactNode;
}) {
  const [lang, setLangState] = React.useState<Lang>(initialLang);

  const apply = React.useCallback((next: Lang) => {
    const dir = next === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = next;
    document.documentElement.dir = dir;
    try {
      localStorage.setItem("makhzouni-lang", next);
    } catch {}
    document.cookie = `makhzouni-lang=${next}; path=/; max-age=31536000; SameSite=Lax`;
  }, []);

  React.useEffect(() => {
    try {
      const saved = localStorage.getItem("makhzouni-lang") as Lang | null;
      if (saved === "en" || saved === "ar") {
        if (saved !== lang) setLangState(saved);
        apply(saved);
        return;
      }
    } catch {}
    apply(lang);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setLang = React.useCallback(
    (next: Lang) => {
      setLangState(next);
      apply(next);
    },
    [apply],
  );

  const toggleLang = React.useCallback(() => {
    setLang(lang === "ar" ? "en" : "ar");
  }, [lang, setLang]);

  const value = React.useMemo<ContextValue>(() => {
    const dict: Dictionary = translations[lang];
    return {
      lang,
      dir: lang === "ar" ? "rtl" : "ltr",
      locale: lang === "ar" ? "ar-EG" : "en-US",
      setLang,
      toggleLang,
      t: (key: string, vars?: Record<string, string | number>) => {
        let out = lookup(dict, key);
        if (vars) {
          for (const [k, v] of Object.entries(vars)) out = out.replaceAll(`{${k}}`, String(v));
        }
        return out;
      },
    };
  }, [lang, setLang, toggleLang]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  return React.useContext(LanguageContext);
}
