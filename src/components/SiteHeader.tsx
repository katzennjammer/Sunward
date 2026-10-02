"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { usePrefs } from "./PrefsProvider";
import { SERIF } from "@/lib/styles";

const toggleBtn: CSSProperties = {
  display: "flex",
  alignItems: "center",
  whiteSpace: "nowrap",
  flex: "none",
  font: "inherit",
  fontSize: 16,
  color: "#f3eee2",
  background: "transparent",
  border: "1px solid rgba(243,238,226,.35)",
  borderRadius: 999,
  padding: "8px 14px",
  cursor: "pointer",
};

const onOff = (on: boolean): CSSProperties => ({ fontWeight: 700, color: on ? "#ff7a4d" : "#b9bdaf" });

type Props = {
  /** Prefix for the in-page nav anchors: "" on Home, "/" elsewhere. */
  navBase?: string;
  /** "button" opens the sign-in dialog on this page; "link" goes to the Share page's dialog. */
  signIn: "button" | "link";
  /** Target of the "Share a viewpoint" button; omitted on the Share page. */
  shareHref?: string;
};

export function SiteHeader({ navBase = "", signIn, shareHref }: Props) {
  const { simple, large, user, toggleSimple, toggleLarge, openSignin } = usePrefs();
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
        borderBottom: "1px solid rgba(243,238,226,.18)",
      }}
    >
      <Link
        href="/"
        aria-label="Tower of Icarus, home"
        style={{ display: "flex", alignItems: "baseline", gap: 10, color: "#f3eee2" }}
      >
        <span style={{ fontFamily: SERIF, fontSize: 30, fontWeight: 500, letterSpacing: "-.01em" }}>
          Tower of Icarus
        </span>
        <span style={{ fontSize: 13, letterSpacing: ".14em", textTransform: "uppercase", color: "#b9bdaf" }}>
          working title
        </span>
      </Link>
      <nav
        aria-label="Main"
        style={{ display: "flex", flexWrap: "wrap", gap: "8px 28px", marginLeft: "auto", fontSize: 18 }}
      >
        <NavA href={navLink("#topics")} style={{ color: "#f3eee2" }}>
          Topics
        </NavA>
        <NavA href={navLink("#how")} style={{ color: "#f3eee2" }}>
          How it works
        </NavA>
        <NavA href={navLink("#name")} style={{ color: "#f3eee2" }}>
          About the name
        </NavA>
      </nav>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12 }}>
        <button type="button" onClick={toggleSimple} aria-pressed={simple} style={{ ...toggleBtn, gap: 10 }}>
          Simple words <span style={onOff(simple)}>{simple ? "On" : "Off"}</span>
        </button>
        <button
          type="button"
          onClick={toggleLarge}
          aria-pressed={large}
          aria-label="Larger text"
          style={{ ...toggleBtn, gap: 6 }}
        >
          A<span style={{ fontSize: 21, fontWeight: 700 }}>A</span>{" "}
          <span style={onOff(large)}>{large ? "On" : "Off"}</span>
        </button>
        {!user &&
          (signIn === "button" ? (
            <button
              type="button"
              onClick={openSignin}
              style={{
                font: "inherit",
                fontSize: 18,
                color: "#f3eee2",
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
                color: "#f3eee2",
                padding: "8px 6px",
                textDecoration: "underline",
                textUnderlineOffset: 4,
              }}
            >
              Sign in
            </Link>
          ))}
        {user && <span style={{ fontSize: 16, color: "#c9cdbf" }}>Signed in as {user.name}</span>}
        {shareHref && (
          <Link
            href={shareHref}
            className="hv-accent-btn"
            style={{
              fontSize: 18,
              fontWeight: 700,
              color: "#17231c",
              background: "#ff7a4d",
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
