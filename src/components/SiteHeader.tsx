"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { usePrefs } from "./PrefsProvider";
import { ThemeToggle } from "./ThemeToggle";
import { HEADER_SERIF } from "@/lib/styles";

type Props = {
  /** Prefix for the in-page nav anchors: "" on Home, "/" elsewhere. */
  navBase?: string;
  /** "button" opens the sign-in dialog on this page; "link" goes to the Share page's dialog. */
  signIn: "button" | "link";
  /** Target of the "Share a viewpoint" link in the menu; omitted on the Share page. */
  shareHref?: string;
};

const signInStyle: CSSProperties = {
  font: "inherit",
  fontSize: 18,
  color: "var(--fg)",
  background: "transparent",
  border: 0,
  padding: "8px 6px",
  cursor: "pointer",
  textDecoration: "underline",
  textUnderlineOffset: 4,
};

/**
 * Site header: logo left, one centered "Explore" menu, theme + sign-in right.
 * The menu opens on hover (desktop), click or tap, and keyboard; on phones the
 * right-hand items move into the menu (see .sw-header rules in globals.css).
 */
export function SiteHeader({ navBase = "", signIn, shareHref }: Props) {
  const { user, openSignin } = usePrefs();
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const headerRef = useRef<HTMLElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // True while the menu is open only because of hover; a click "pins" it open until Escape or a click outside.
  const byHover = useRef(false);
  const navLink = (hash: string) => (navBase ? `${navBase}${hash}` : hash);

  const cancelClose = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = null;
  };
  // Hover: open on enter, close shortly after the pointer leaves both the button and the drawer.
  const hoverOpen = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    cancelClose();
    if (!open) byHover.current = true;
    setOpen(true);
  };
  const hoverClose = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse" || !byHover.current) return;
    cancelClose();
    closeTimer.current = setTimeout(() => setOpen(false), 180);
  };

  // Escape closes (and returns focus to the button); clicking or focusing outside closes.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        byHover.current = false;
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onOutside = (e: Event) => {
      if (headerRef.current?.contains(e.target as Node)) return;
      byHover.current = false;
      setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onOutside);
    document.addEventListener("focusin", onOutside);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onOutside);
      document.removeEventListener("focusin", onOutside);
    };
  }, [open]);
  useEffect(() => cancelClose, []);

  const close = () => {
    byHover.current = false;
    setOpen(false);
  };
  const items = [
    { href: "/topics", label: "All topics", note: "Every question, with its hard truth" },
    { href: navLink("#trending"), label: "Trending", note: "What people agree and disagree on now" },
    { href: navLink("#how"), label: "How it works", note: "From a question to the hard truth" },
    { href: navLink("#name"), label: "About the name", note: "Babel, Icarus and the sun" },
  ];

  const signInControl = user ? (
    <span style={{ fontSize: 16, color: "var(--fg3)" }}>Signed in as {user.name}</span>
  ) : signIn === "button" ? (
    <button
      type="button"
      onClick={() => {
        close();
        openSignin();
      }}
      style={signInStyle}
    >
      Sign in
    </button>
  ) : (
    <Link href="/share?signin=1" onClick={close} style={signInStyle}>
      Sign in
    </Link>
  );

  return (
    <header ref={headerRef} className="sw-header" style={{ borderBottom: "1px solid rgb(var(--fg-rgb) / .18)" }}>
      <Link href="/" aria-label="Sunward, home" style={{ justifySelf: "start", color: "var(--fg)" }}>
        <span style={{ fontFamily: HEADER_SERIF, fontSize: 30, fontWeight: 400, letterSpacing: "-.01em" }}>Sunward</span>
      </Link>

      <button
        ref={buttonRef}
        type="button"
        className="sw-menu-button hv-outline"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => {
          cancelClose();
          if (open && byHover.current) byHover.current = false; // hover opened it: the click pins it
          else {
            byHover.current = false;
            setOpen(!open);
          }
        }}
        onPointerEnter={hoverOpen}
        onPointerLeave={hoverClose}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 10,
          font: "inherit",
          fontFamily: HEADER_SERIF,
          fontSize: 19,
          color: "var(--fg)",
          background: open ? "rgb(var(--fg-rgb) / .08)" : "transparent",
          border: "1px solid rgb(var(--fg-rgb) / .3)",
          borderRadius: 999,
          padding: "9px 20px",
          cursor: "pointer",
        }}
      >
        <span className="sw-menu-label-wide">Explore</span>
        <span className="sw-menu-label-narrow" style={{ fontFamily: "var(--font-atkinson), sans-serif", fontWeight: 700, fontSize: 17 }}>
          Menu
        </span>
        <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ transform: open ? "rotate(180deg)" : undefined, transition: "transform .15s" }}>
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {open && (
        <nav
          id={menuId}
          aria-label="Main"
          className="sw-drawer"
          onPointerEnter={hoverOpen}
          onPointerLeave={hoverClose}
        >
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 2 }}>
            {items.map((it) => (
              <li key={it.label}>
                <Link
                  href={it.href}
                  onClick={close}
                  className="sw-drawer-link"
                  style={{ display: "grid", gap: 2, padding: "12px 14px", borderRadius: 14, color: "var(--fg)" }}
                >
                  <span style={{ fontFamily: HEADER_SERIF, fontSize: 21, lineHeight: 1.15 }}>{it.label}</span>
                  <span style={{ fontSize: 15, color: "var(--fg3)" }}>{it.note}</span>
                </Link>
              </li>
            ))}
          </ul>
          {shareHref && (
            <div style={{ borderTop: "1px solid rgb(var(--fg-rgb) / .15)", marginTop: 10, padding: "14px 14px 4px" }}>
              <p style={{ margin: "0 0 10px", fontSize: 15, color: "var(--fg3)" }}>Know something from your own life or work?</p>
              <Link
                href={shareHref}
                onClick={close}
                className="hv-accent-btn"
                style={{
                  display: "inline-block",
                  fontSize: 17,
                  fontWeight: 700,
                  color: "var(--on-accent)",
                  background: "var(--accent)",
                  borderRadius: 999,
                  padding: "11px 20px",
                }}
              >
                Share a viewpoint →
              </Link>
            </div>
          )}
          {/* On phones the top bar only has the logo and the menu button, so these live here. */}
          <div
            className="sw-drawer-phone-only"
            style={{
              borderTop: "1px solid rgb(var(--fg-rgb) / .15)",
              marginTop: 10,
              padding: "12px 14px 4px",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
            }}
          >
            {signInControl}
            <ThemeToggle />
          </div>
        </nav>
      )}

      <div className="sw-header-actions" style={{ justifySelf: "end", display: "flex", alignItems: "center", gap: 12 }}>
        <ThemeToggle />
        {signInControl}
      </div>

    </header>
  );
}
