"use client";

import Form from "next/form";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { CreateTopicDialog } from "./CreateTopic";
import { AccountMenu } from "./AccountMenu";
import { NotificationBell } from "./NotificationBell";
import { ChatButton } from "./chat/ChatButton";
import { usePrefs } from "./PrefsProvider";
import { ThemeToggle } from "./ThemeToggle";
import { LangToggle } from "./LangToggle";
import { categoryHref, topicCategories } from "@/data/content";
import { useTopics } from "./TopicsProvider";
import { HEADER_SERIF } from "@/lib/styles";
import { ArrowUpRight } from "./icons";
import { AnswerLink } from "@/components/AnswerLink";

type Props = {
  /** Prefix for the in-page nav anchors: "" on Home, "/" elsewhere. */
  navBase?: string;
  /** Target of the "Share a viewpoint" link in the menu; omitted on the Share page. */
  shareHref?: string;
  /** Show the header search box (off on Home and Search, which have their own big one). */
  search?: boolean;
};

const signInStyle: CSSProperties = {
  font: "inherit",
  fontSize: 17,
  color: "var(--fg)",
  background: "transparent",
  border: 0,
  padding: "8px 4px",
  cursor: "pointer",
  textDecoration: "underline",
  textUnderlineOffset: 4,
  whiteSpace: "nowrap",
};
const askStyle: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  font: "inherit",
  fontSize: 16,
  fontWeight: 700,
  whiteSpace: "nowrap",
  color: "var(--on-accent)",
  background: "var(--accent)",
  border: 0,
  borderRadius: 999,
  padding: "11px 18px",
  cursor: "pointer",
};
const sectionLabel: CSSProperties = {
  margin: "4px 14px 6px",
  fontSize: 12,
  fontWeight: 700,
  letterSpacing: ".14em",
  textTransform: "uppercase",
  color: "var(--fg3)",
};
const iconBtn: CSSProperties = {
  display: "inline-grid",
  placeItems: "center",
  width: 44,
  height: 44,
  padding: 0,
  color: "var(--fg)",
  border: 0,
  borderRadius: "50%",
  cursor: "pointer",
};

/** Sun mark: Sunward means "toward the sun". */
function SunMark() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round">
      <circle cx="12" cy="12" r="4.2" fill="var(--accent)" />
      <path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" />
    </svg>
  );
}

function SearchIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </svg>
  );
}

function HeaderSearch({ autoFocus }: { autoFocus?: boolean }) {
  return (
    <Form action="/search" role="search" className="sw-header-search">
      <SearchIcon />
      <input
        name="q"
        type="search"
        required
        autoFocus={autoFocus}
        aria-label="Search a topic"
        placeholder="Search a topic…"
        style={{
          flex: 1,
          minWidth: 0,
          border: 0,
          outline: "none",
          background: "transparent",
          font: "inherit",
          fontSize: 17,
          color: "var(--fg)",
          padding: "10px 0",
        }}
      />
    </Form>
  );
}

/**
 * Site header: sun mark + logo and a "Topics" drawer on the left, a search box
 * in the middle, theme / sign in / "Ask a question" on the right. Phones get
 * the logo, a search button and a "Menu" button that opens the same drawer
 * (see .sw-header rules in globals.css).
 */
export function SiteHeader({ navBase = "", shareHref, search = true }: Props) {
  const { user, ready, openSignin, signOut } = usePrefs();
  const router = useRouter();
  const topics = useTopics();
  const [open, setOpen] = useState(false);
  const [askOpen, setAskOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [drawerLeft, setDrawerLeft] = useState(0);
  const menuId = useId();
  const headerRef = useRef<HTMLElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // True while the drawer is open only because of hover; a click "pins" it open until Escape or a click outside.
  const byHover = useRef(false);
  // The button that opened the drawer (Topics on desktop, Menu on phones), to return focus to on Escape.
  const openerRef = useRef<HTMLElement | null>(null);
  const navLink = (hash: string) => (navBase ? `${navBase}${hash}` : hash);

  const cancelClose = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = null;
  };
  const openAt = (btn: HTMLElement | null) => {
    // Desktop: the drawer lines up under the button that opened it (phones override this in CSS).
    openerRef.current = btn;
    if (btn) setDrawerLeft(btn.offsetLeft);
    setOpen(true);
  };
  const hoverOpen = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== "mouse") return;
    cancelClose();
    if (!open) {
      byHover.current = true;
      openAt(buttonRef.current);
    }
  };
  const hoverClose = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse" || !byHover.current) return;
    cancelClose();
    closeTimer.current = setTimeout(() => setOpen(false), 180);
  };
  const close = () => {
    byHover.current = false;
    setOpen(false);
  };
  const toggleFrom = (btn: HTMLElement) => {
    cancelClose();
    if (open && byHover.current) byHover.current = false; // hover opened it: the click pins it
    else {
      byHover.current = false;
      if (open) setOpen(false);
      else openAt(btn);
    }
  };

  // Escape closes (and returns focus to the button); clicking or focusing outside closes.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        byHover.current = false;
        setOpen(false);
        openerRef.current?.focus();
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

  // Until the session is checked, keep the space so the bar doesn't jump.
  const signInControl = !ready ? (
    <span style={{ display: "inline-block", width: 60 }} aria-hidden="true" />
  ) : user ? (
    <AccountMenu user={user} />
  ) : (
    <button
      type="button"
      onClick={() => {
        close();
        // The header's Sign in leads to your dashboard (the home page when signed in), wherever you started.
        openSignin({ next: "/", onSignedIn: () => window.location.pathname !== "/" && router.push("/") });
      }}
      style={signInStyle}
    >
      Sign in
    </button>
  );
  // Phone drawer: plain links instead of a second dropdown.
  const drawerAccount = !ready ? null : user ? (
    <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px 14px", fontSize: 16 }}>
      <Link href="/account" onClick={close} style={{ fontWeight: 700 }}>
        {user.name} · Your account
      </Link>
      <button
        type="button"
        onClick={async () => {
          close();
          await signOut();
        }}
        style={{ ...signInStyle, fontSize: 16 }}
      >
        Sign out
      </button>
    </span>
  ) : (
    signInControl
  );
  const askButton = (
    <button
      type="button"
      className="hv-accent-bg"
      onClick={() => {
        close();
        setAskOpen(true);
      }}
      style={askStyle}
    >
      <span className="sw-ask-long">Ask a question</span>
      <span className="sw-ask-short">Ask</span>
      <ArrowUpRight />
    </button>
  );

  return (
    <header ref={headerRef} className="sw-header" style={{ borderBottom: "1px solid rgb(var(--fg-rgb) / .1)" }}>
      <div className="sw-header-left">
        <Link href="/" aria-label="Sunward, home" style={{ display: "inline-flex", alignItems: "center", gap: 10, color: "var(--fg)" }}>
          <SunMark />
          <span className="sw-logo-text" style={{ fontFamily: HEADER_SERIF, fontSize: 30, fontWeight: 400, letterSpacing: "-.01em", lineHeight: 1 }}>
            Sunward
          </span>
        </Link>
        <button
          ref={buttonRef}
          type="button"
          className="sw-menu-button sw-topics-button sw-card"
          aria-expanded={open}
          aria-controls={menuId}
          onClick={(e) => toggleFrom(e.currentTarget)}
          onPointerEnter={hoverOpen}
          onPointerLeave={hoverClose}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            font: "inherit",
            fontWeight: 500,
            fontSize: 16,
            color: "var(--fg)",
            background: open ? "rgb(var(--fg-rgb) / .08)" : undefined,
            border: 0,
            borderRadius: 999,
            padding: "10px 16px",
            cursor: "pointer",
          }}
        >
          Topics
          <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" style={{ transform: open ? "rotate(180deg)" : undefined, transition: "transform .15s" }}>
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
      </div>

      {open && (
        <nav
          id={menuId}
          aria-label="Main"
          className="sw-drawer"
          onPointerEnter={hoverOpen}
          onPointerLeave={hoverClose}
          style={{ left: drawerLeft }}
        >
          <div className="sw-drawer-grid">
            <div>
              <p style={sectionLabel}>Browse topics</p>
              <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 2 }}>
                {topicCategories(topics).map((c) => (
                  <li key={c.name}>
                    <Link
                      href={categoryHref(c.name)}
                      onClick={close}
                      className="sw-drawer-link"
                      style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "9px 14px", borderRadius: 12, color: "var(--fg)" }}
                    >
                      <span style={{ fontFamily: HEADER_SERIF, fontSize: 19 }}>{c.name}</span>
                      <span style={{ fontSize: 14, color: "var(--fg3)" }}>{c.count}</span>
                    </Link>
                  </li>
                ))}
                <li>
                  <Link href="/topics" onClick={close} className="sw-drawer-link" style={{ display: "block", padding: "9px 14px", borderRadius: 12, fontWeight: 700, fontSize: 16 }}>
                    {`All ${topics.length} topics →`}
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <p style={sectionLabel}>Sunward</p>
              <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 2 }}>
                {[
                  { href: "/play", label: "Daily game", note: "Spot the hard truth among the myths" },
                  { href: navLink("#feed"), label: "Topic feed", note: "What people are answering now" },
                  { href: "/about#how", label: "How it works", note: "From a question to the hard truth" },
                  { href: "/about#name", label: "About the name", note: "Babel, Icarus and the sun" },
                ].map((it) => (
                  <li key={it.label}>
                    <Link href={it.href} onClick={close} className="sw-drawer-link" style={{ display: "grid", gap: 1, padding: "9px 14px", borderRadius: 12, color: "var(--fg)" }}>
                      <span style={{ fontFamily: HEADER_SERIF, fontSize: 19, lineHeight: 1.2 }}>{it.label}</span>
                      <span style={{ fontSize: 14, color: "var(--fg3)" }}>{it.note}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              {shareHref && (
                <div style={{ margin: "10px 14px 4px", paddingTop: 12, borderTop: "1px solid rgb(var(--fg-rgb) / .15)" }}>
                  <p style={{ margin: "0 0 8px", fontSize: 14, color: "var(--fg3)" }}>Know something from your own life or work?</p>
                  <AnswerLink href={shareHref} onClick={close} style={{ fontSize: 16, fontWeight: 700 }}>
                    Share a viewpoint →
                  </AnswerLink>
                </div>
              )}
            </div>
          </div>
          {/* Phones: the bar only has the logo, search and menu buttons, so these live here. */}
          <div className="sw-drawer-phone-only">
            {askButton}
            {drawerAccount}
            <ThemeToggle />
          </div>
        </nav>
      )}

      <div className="sw-header-center">{search && <HeaderSearch />}</div>

      <div className="sw-header-actions">
        <LangToggle />
        <ThemeToggle />
        {user && <ChatButton />}
        {user && <NotificationBell userId={user.id} />}
        {signInControl}
      </div>

      <div className="sw-header-phone">
        <LangToggle />
        {user && <ChatButton />}
        {user && <NotificationBell userId={user.id} />}
        {search && (
          <button
            type="button"
            aria-label={searchOpen ? "Close search" : "Search"}
            aria-expanded={searchOpen}
            onClick={() => setSearchOpen((v) => !v)}
            className="sw-card"
            style={iconBtn}
          >
            <SearchIcon />
          </button>
        )}
        <button
          type="button"
          className="sw-menu-button sw-phone-menu sw-card"
          aria-label="Menu"
          aria-expanded={open}
          aria-controls={menuId}
          onClick={(e) => toggleFrom(e.currentTarget)}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            font: "inherit",
            fontWeight: 700,
            fontSize: 16,
            color: "var(--fg)",
            background: open ? "rgb(var(--fg-rgb) / .08)" : undefined,
            border: 0,
            borderRadius: 999,
            padding: "10px 16px",
            cursor: "pointer",
          }}
        >
          <span className="sw-menu-text">Menu</span>
          <svg className="sw-menu-text" width="13" height="13" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" style={{ transform: open ? "rotate(180deg)" : undefined }}>
            <path d="M6 9l6 6 6-6" />
          </svg>
          {/* Very narrow screens: icon only */}
          <svg className="sw-menu-burger" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
      </div>

      {searchOpen && search && (
        <div className="sw-header-phone-search">
          <HeaderSearch autoFocus />
        </div>
      )}

      {askOpen && <CreateTopicDialog query="" onClose={() => setAskOpen(false)} />}
    </header>
  );
}
