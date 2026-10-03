/** localStorage key for the visitor's light/dark choice. Server-safe (no hooks), so the root layout can import it. */
export const THEME_KEY = "sunward-theme";

/**
 * Inline script for <head>: picks the stored choice, else the device
 * setting, before the page paints (no flash of the wrong theme).
 */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_KEY}");if(t!=="light"&&t!=="dark"){t=matchMedia("(prefers-color-scheme: light)").matches?"light":"dark"}document.documentElement.dataset.theme=t}catch(e){}})()`;
