/** localStorage key for the visitor's light/dark choice. Server-safe (no hooks), so the root layout can import it. */
export const THEME_KEY = "sunward-theme";

/**
 * Inline script for <head>: applies the visitor's stored choice before the
 * page paints (no flash of the wrong theme). Sunward opens in dark mode;
 * light mode only when the visitor has chosen it with the toggle.
 */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_KEY}");document.documentElement.dataset.theme=t==="light"?"light":"dark"}catch(e){}})()`;
