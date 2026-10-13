"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { useChat } from "./ChatProvider";
import { ChatList, NewMessage, personOf } from "./ChatList";

const roundBtn: CSSProperties = {
  display: "grid",
  placeItems: "center",
  width: 34,
  height: 34,
  padding: 0,
  color: "var(--fg)",
  background: "rgb(var(--fg-rgb) / .07)",
  border: 0,
  borderRadius: "50%",
  cursor: "pointer",
};

export function ChatIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3c5 0 9 3.6 9 8.2s-4 8.2-9 8.2c-.9 0-1.8-.1-2.6-.3L4.5 21l1.2-3.9C4 15.6 3 13.5 3 11.2 3 6.6 7 3 12 3Z" />
      <path d="m7.5 13.2 3-3.2 2.4 2 3.6-3.2-3 3.2-2.4-2Z" fill="currentColor" />
    </svg>
  );
}

/**
 * Chat button in the header, like Facebook's Messenger button: a badge with
 * how many chats have something new, and a "Chats" panel with search, All /
 * Unread / Requests, a button for the full Messages page and one for a new message.
 */
export function ChatButton() {
  const chat = useChat();
  const [open, setOpen] = useState(false);
  const [composing, setComposing] = useState(false);
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const badge = chat.unread + chat.requests;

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
        aria-label={badge ? `Chats, ${badge} new` : "Chats"}
        onClick={() => {
          setOpen((o) => !o);
          setComposing(false);
          if (!open) void chat.refresh();
        }}
        className="liquid-glass"
        style={{ position: "relative", display: "inline-grid", placeItems: "center", width: 44, height: 44, borderRadius: "50%", border: 0, color: "var(--fg)", cursor: "pointer" }}
      >
        <ChatIcon />
        {badge > 0 && (
          <span
            aria-hidden="true"
            style={{
              position: "absolute",
              top: -2,
              right: -2,
              minWidth: 19,
              height: 19,
              padding: "0 5px",
              borderRadius: 999,
              background: "var(--accent)",
              color: "var(--on-accent)",
              fontSize: 11,
              fontWeight: 700,
              lineHeight: "19px",
              textAlign: "center",
            }}
          >
            {badge > 9 ? "9+" : badge}
          </span>
        )}
      </button>
      {open && (
        <div
          id={id}
          role="group"
          aria-label="Chats"
          className="sw-bell-panel"
          style={{
            position: "absolute",
            zIndex: 45,
            right: 0,
            top: "calc(100% + 8px)",
            width: "min(380px, calc(100vw - 32px))",
            maxHeight: "min(76vh, 620px)",
            overflowY: "auto",
            padding: "12px 10px 10px",
            background: "var(--glass-panel)",
            backdropFilter: "blur(30px)",
            WebkitBackdropFilter: "blur(30px)",
            border: "1px solid rgb(var(--fg-rgb) / .16)",
            borderRadius: 18,
            boxShadow: "0 20px 50px rgba(0,0,0,.4)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "0 4px 10px" }}>
            <strong style={{ fontSize: 22, flex: 1 }}>{composing ? "New message" : "Chats"}</strong>
            <Link href="/messages" aria-label="Open Messages in full page" title="Open Messages" onClick={() => setOpen(false)} style={roundBtn} className="sw-drawer-link">
              <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7" />
              </svg>
            </Link>
            <button type="button" aria-label={composing ? "Back to chats" : "New message"} title={composing ? "Back to chats" : "New message"} aria-pressed={composing} onClick={() => setComposing((c) => !c)} style={roundBtn} className="sw-drawer-link">
              {composing ? (
                <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              ) : (
                <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 20h9M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4Z" />
                </svg>
              )}
            </button>
          </div>
          {composing ? (
            <NewMessage
              onDone={() => {
                setOpen(false);
                setComposing(false);
              }}
            />
          ) : (
            <>
              <ChatList
                onPick={(c) => {
                  setOpen(false);
                  chat.openChat(c.id, personOf(c));
                }}
              />
              <Link href="/messages" onClick={() => setOpen(false)} style={{ display: "block", textAlign: "center", marginTop: 8, padding: "10px 0 2px", fontSize: 15, fontWeight: 700, borderTop: "1px solid rgb(var(--fg-rgb) / .12)" }}>
                See all in Messages
              </Link>
            </>
          )}
        </div>
      )}
    </div>
  );
}
