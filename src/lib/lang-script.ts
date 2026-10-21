/** localStorage key for the visitor's language. Server-safe (no hooks), so the root layout can import it. */
export const LANG_KEY = "sunward-lang";

/**
 * Inline script for <head>: Sunward opens in Chinese unless the visitor chose
 * English, so mark the page as Chinese and keep it hidden until the
 * translator's first pass (at most 1.5 seconds): no flash of English first.
 */
export const LANG_SCRIPT = `(function(){try{if(localStorage.getItem("${LANG_KEY}")!=="en"){var d=document.documentElement;d.lang="zh-Hant-HK";d.classList.add("sw-zh-pending");setTimeout(function(){d.classList.remove("sw-zh-pending")},1500)}}catch(e){}})()`;
