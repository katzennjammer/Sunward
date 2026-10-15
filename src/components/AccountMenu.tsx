"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { usePrefs, type User } from "./PrefsProvider";
import { useIsAdmin } from "@/lib/me";
import { useAvatar } from "@/lib/avatars";

const menuItem: React.CSSProperties = {
  display: "block",
  width: "100%",
  textAlign: "left",
  font: "inherit",
  fontSize: 16,
  color: "var(--fg)",
  background: "none",
  border: 0,
  borderRadius: 10,
  padding: "9px 12px",
  cursor: "pointer",
};

/** Initials button for a signed-in person, with a small menu: their account and sign out. */
export function AccountMenu({ user }: { user: User }) {
  const { signOut } = usePrefs();
  const [open, setOpen] = useState(false);
  const admin = useIsAdmin(user.id);
  const photo = useAvatar(user.id);
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const initials = user.name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        aria-label={`Account menu for ${user.name}`}
        onClick={() => setOpen((o) => !o)}
        style={{
          display: "inline-grid",
          placeItems: "center",
          width: 44,
          height: 44,
          borderRadius: "50%",
          border: "2px solid var(--accent)",
          padding: 0,
          overflow: "hidden",
          background: "rgb(var(--accent-rgb) / .15)",
          color: "var(--fg)",
          font: "inherit",
          fontWeight: 700,
          fontSize: 16,
          cursor: "pointer",
        }}
      >
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- small photo from Supabase Storage
          <img src={photo} alt="" width={40} height={40} style={{ display: "block", width: "100%", height: "100%", borderRadius: "50%", objectFit: "cover" }} />
        ) : (
          initials
        )}
      </button>
      {open && (
        <div
          id={id}
          role="group"
          aria-label="Account"
          style={{
            position: "absolute",
            zIndex: 45,
            right: 0,
            top: "calc(100% + 8px)",
            width: 240,
            padding: 8,
            background: "var(--surface)",
            border: "1px solid rgb(var(--fg-rgb) / .2)",
            borderRadius: 16,
            boxShadow: "var(--shadow-pop)",
          }}
        >
          <p style={{ margin: "6px 12px 8px", fontSize: 15, lineHeight: 1.35 }}>
            <strong>{user.name}</strong>
            <span style={{ display: "block", fontSize: 13, color: "var(--fg3)", overflowWrap: "anywhere" }}>{user.email}</span>
          </p>
          <Link href="/" onClick={() => setOpen(false)} className="sw-drawer-link" style={menuItem}>
            Home
          </Link>
          <Link href="/account" onClick={() => setOpen(false)} className="sw-drawer-link" style={menuItem}>
            Your account
          </Link>
          <Link href={`/people/${user.id}`} onClick={() => setOpen(false)} className="sw-drawer-link" style={menuItem}>
            Your profile
          </Link>
          <Link href="/messages" onClick={() => setOpen(false)} className="sw-drawer-link" style={menuItem}>
            Messages
          </Link>
          {admin && (
            <Link href="/admin" onClick={() => setOpen(false)} className="sw-drawer-link" style={menuItem}>
              Admin
            </Link>
          )}
          <button
            type="button"
            className="sw-drawer-link"
            style={menuItem}
            onClick={async () => {
              setOpen(false);
              await signOut();
            }}
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
