"use client";

import Link from "next/link";
import { usePrefs } from "./PrefsProvider";
import { ThemeToggle } from "./ThemeToggle";
import { HEADER_SERIF } from "@/lib/styles";

type Props = {
  /** Prefix for the in-page nav anchors: "" on Home, "/" elsewhere. */
  navBase?: string;
  /** "button" opens the sign-in dialog on this page; "link" goes to the Share page's dialog. */
  signIn: "button" | "link";
  /** Target of the "Share a viewpoint" button; omitted on the Share page. */
  shareHref?: string;
};

export function SiteHeader({ navBase = "", signIn, shareHref }: Props) {
  const { user, openSignin } = usePrefs();
  const navLink = (hash: string) => (navBase ? `${navBase}${hash}` : hash);
  const NavA = navBase ? Link : "a";

  return (
    <header
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: "18px 32px",
        padding: "24px 0",
        borderBottom: "1px solid rgb(var(--fg-rgb) / .18)",
      }}
    >
      <Link
        href="/"
        aria-label="Sunward, home"
        style={{ display: "flex", alignItems: "baseline", gap: 10, color: "var(--fg)" }}
      >
        <span style={{ fontFamily: HEADER_SERIF, fontSize: 30, fontWeight: 400, letterSpacing: "-.01em" }}>
          Sunward
        </span>
      </Link>
      <nav
        aria-label="Main"
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "8px 28px",
          marginLeft: "auto",
          fontFamily: HEADER_SERIF,
          fontSize: 18,
        }}
      >
        <NavA href={navLink("#topics")} style={{ color: "var(--fg)" }}>
          Topics
        </NavA>
        <NavA href={navLink("#how")} style={{ color: "var(--fg)" }}>
          How it works
        </NavA>
        <NavA href={navLink("#name")} style={{ color: "var(--fg)" }}>
          About the name
        </NavA>
      </nav>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12 }}>
        <ThemeToggle />
        {!user &&
          (signIn === "button" ? (
            <button
              type="button"
              onClick={openSignin}
              style={{
                font: "inherit",
                fontSize: 18,
                color: "var(--fg)",
                background: "transparent",
                border: 0,
                padding: "8px 6px",
                cursor: "pointer",
                textDecoration: "underline",
                textUnderlineOffset: 4,
              }}
            >
              Sign in
            </button>
          ) : (
            <Link
              href="/share?signin=1"
              style={{
                fontSize: 18,
                color: "var(--fg)",
                padding: "8px 6px",
                textDecoration: "underline",
                textUnderlineOffset: 4,
              }}
            >
              Sign in
            </Link>
          ))}
        {user && <span style={{ fontSize: 16, color: "var(--fg3)" }}>Signed in as {user.name}</span>}
        {shareHref && (
          <Link
            href={shareHref}
            className="hv-accent-btn"
            style={{
              fontSize: 18,
              fontWeight: 700,
              color: "var(--on-accent)",
              background: "var(--accent)",
              borderRadius: 999,
              padding: "12px 22px",
            }}
          >
            Share a viewpoint
          </Link>
        )}
      </div>
    </header>
  );
}
