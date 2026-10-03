"use client";

import { useEffect } from "react";
import { applyTheme, storedTheme, useTheme } from "@/lib/theme";

const QUERY = "(prefers-color-scheme: light)";

/** Sun / moon button in the header that switches between light and dark mode. */
export function ThemeToggle() {
  const theme = useTheme();
  const next = theme === "light" ? "dark" : "light";

  // Until the visitor picks a theme, follow the device setting as it changes.
  useEffect(() => {
    const m = window.matchMedia(QUERY);
    const onChange = () => {
      if (!storedTheme()) applyTheme(m.matches ? "light" : "dark", false);
    };
    m.addEventListener("change", onChange);
    return () => m.removeEventListener("change", onChange);
  }, []);

  return (
    <button
      type="button"
      onClick={() => applyTheme(next, true)}
      aria-label={`Switch to ${next} mode`}
      title={`Switch to ${next} mode`}
      className="hv-outline"
      style={{
        display: "inline-grid",
        placeItems: "center",
        width: 44,
        height: 44,
        padding: 0,
        color: "var(--fg)",
        background: "transparent",
        border: "1px solid rgb(var(--fg-rgb) / .35)",
        borderRadius: "50%",
        cursor: "pointer",
      }}
    >
      {theme === "light" ? (
        // Moon: switch to dark
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
        </svg>
      ) : (
        // Sun: switch to light
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="12" cy="12" r="4.5" />
          <path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" />
        </svg>
      )}
    </button>
  );
}
