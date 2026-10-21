"use client";

import { setLang, useLang } from "@/lib/lang";

/** EN / 中 button in the header: the site opens in Chinese (Traditional, Hong Kong); EN switches to English and back. */
export function LangToggle() {
  const lang = useLang();
  const zh = lang === "zh";
  return (
    <button
      type="button"
      translate="no"
      onClick={() => setLang(zh ? "en" : "zh")}
      aria-label={zh ? "Switch to English" : "切換至中文"}
      title={zh ? "Switch to English" : "切換至中文"}
      className="sw-card hv-color sw-lang-toggle"
      lang={zh ? "en" : "zh-Hant-HK"}
    >
      {zh ? "EN" : "中"}
    </button>
  );
}
