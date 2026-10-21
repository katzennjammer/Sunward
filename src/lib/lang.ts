"use client";

import { useSyncExternalStore } from "react";
import { LANG_KEY } from "./lang-script";

/** The visitor's language: Chinese (Traditional, as used in Hong Kong) unless they picked English. */
export type Lang = "en" | "zh";

const listeners = new Set<() => void>();

export function getLang(): Lang {
  try {
    return localStorage.getItem(LANG_KEY) === "en" ? "en" : "zh";
  } catch {
    return "zh";
  }
}

export function setLang(lang: Lang) {
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {}
  document.documentElement.lang = lang === "zh" ? "zh-Hant-HK" : "en";
  listeners.forEach((f) => f());
}

function subscribe(f: () => void) {
  listeners.add(f);
  // Another tab switched language.
  const onStorage = (e: StorageEvent) => e.key === LANG_KEY && f();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(f);
    window.removeEventListener("storage", onStorage);
  };
}

/** The current language; "en" on the server and until hydrated. */
export function useLang(): Lang {
  return useSyncExternalStore(subscribe, getLang, () => "en");
}
