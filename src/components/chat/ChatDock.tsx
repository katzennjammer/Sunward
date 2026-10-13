"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Avatar } from "@/components/explore/panels";
import { countryName } from "@/data/countries";
import { getSupabase } from "@/lib/supabase/client";
import { useChat, type ChatPerson } from "./ChatProvider";
import { Thread, useBlock } from "./Thread";

const headBtn: CSSProperties = {
  display: "grid",
  placeItems: "center",
  width: 32,
  height: 32,
  padding: 0,
  color: "var(--accent-text)",
  background: "none",
  border: 0,
  borderRadius: "50%",
  cursor: "pointer",
};
const menuItem: CSSProperties = {
  display: "block",
  width: "100%",
  textAlign: "left",
  font: "inherit",
  fontSize: 15,
  color: "var(--fg)",
  background: "none",
  border: 0,
  borderRadius: 10,
  padding: "9px 12px",
  cursor: "pointer",
};

/** "⋯" menu for a chat: profile, the full page, block, delete. */
export function ChatMenu({ id, person, inPage }: { id: number; person: ChatPerson; inPage?: boolean }) {
  const chat = useChat();
  const { iBlocked, block, unblock } = useBlock(person.id);
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button type="button" aria-label={`Chat options for ${person.name}`} aria-expanded={open} aria-controls={menuId} onClick={() => setOpen((o) => !o)} style={headBtn} className="sw-drawer-link">
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
          <circle cx="5" cy="12" r="2" />
          <circle cx="12" cy="12" r="2" />
          <circle cx="19" cy="12" r="2" />
        </svg>
      </button>
      {open && (
        <div
          id={menuId}
          role="group"
          aria-label="Chat options"
          style={{
            position: "absolute",
            zIndex: 5,
            right: 0,
            top: "calc(100% + 4px)",
            width: 220,
            padding: 6,
            background: "var(--glass-panel)",
            backdropFilter: "blur(30px)",
            WebkitBackdropFilter: "blur(30px)",
            border: "1px solid rgb(var(--fg-rgb) / .16)",
            borderRadius: 14,
            boxShadow: "0 16px 40px rgba(0,0,0,.35)",
          }}
        >
          <Link href={`/people/${person.id}`} className="sw-drawer-link" style={menuItem} onClick={() => setOpen(false)}>
            View profile
          </Link>
          {!inPage && (
            <Link href={`/messages?c=${id}`} className="sw-drawer-link" style={menuItem} onClick={() => chat.closeChat(id)}>
              Open in Messages
            </Link>
          )}
          <button type="button" className="sw-drawer-link" style={menuItem} onClick={() => void (iBlocked ? unblock() : block()).then(() => setOpen(false))}>
            {iBlocked ? `Unblock ${person.name}` : `Block ${person.name}`}
          </button>
          <button
            type="button"
            className="sw-drawer-link"
            style={{ ...menuItem, color: "var(--accent-text)" }}
            onClick={async () => {
              if (!window.confirm(`Delete this chat? It disappears for you; ${person.name} keeps their copy.`)) return;
              await getSupabase()?.rpc("hide_conversation", { p_conversation: id });
              setOpen(false);
              chat.closeChat(id);
              await chat.refresh();
            }}
          >
            Delete chat
          </button>
        </div>
      )}
    </div>
  );
}

/** Name, avatar and "role · country" at the top of a chat. */
export function ChatTitle({ person, size = 36, children }: { person: ChatPerson; size?: number; children?: ReactNode }) {
  const sub = [person.role, countryName(person.country ?? null)].filter(Boolean).join(" · ");
  return (
    <Link href={`/people/${person.id}`} style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0, flex: 1, color: "var(--fg)", borderRadius: 10 }}>
      <Avatar name={person.name} size={size} />
      <span style={{ display: "grid", minWidth: 0 }}>
        <strong style={{ fontSize: 15, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{person.name}</strong>
        {(sub || children) && <span style={{ fontSize: 12, color: "var(--fg3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{children ?? sub}</span>}
      </span>
    </Link>
  );
}

/**
 * Chats docked at the bottom right, like Facebook: up to three small windows
 * side by side; minimised ones become round "chat heads" on the right.
 */
export function ChatDock() {
  const chat = useChat();
  const open = chat.windows.filter((w) => !w.minimized);
  const heads = chat.windows.filter((w) => w.minimized);
  const byId = new Map((chat.convs ?? []).map((c) => [c.id, c]));
  if (!chat.windows.length) return null;

  return (
    <div className="sw-chat-dock" aria-label="Open chats" role="region">
      <div style={{ display: "flex", alignItems: "flex-end", gap: 10 }}>
        {[...open].reverse().map((w) => {
          const conv = byId.get(w.id);
          const person: ChatPerson = conv ? { id: conv.other_id, name: conv.other_name, role: conv.other_role, country: conv.other_country } : w.person;
          return (
            <section key={w.id} aria-label={`Chat with ${person.name}`} className="sw-chat-window">
              <header style={{ display: "flex", alignItems: "center", gap: 2, padding: "8px 6px 8px 10px", borderBottom: "1px solid rgb(var(--fg-rgb) / .12)" }}>
                <ChatTitle person={person} size={32} />
                <ChatMenu id={w.id} person={person} />
                <button type="button" aria-label={`Minimise chat with ${person.name}`} onClick={() => chat.toggleMinimize(w.id)} style={headBtn} className="sw-drawer-link">
                  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
                    <path d="M5 12h14" />
                  </svg>
                </button>
                <button type="button" aria-label={`Close chat with ${person.name}`} onClick={() => chat.closeChat(w.id)} style={headBtn} className="sw-drawer-link">
                  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
                    <path d="M6 6l12 12M18 6 6 18" />
                  </svg>
                </button>
              </header>
              <Thread id={w.id} person={person} conv={conv} active />
            </section>
          );
        })}
      </div>
      {heads.length > 0 && (
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column-reverse", gap: 10 }}>
          {heads.map((w) => {
            const conv = byId.get(w.id);
            const name = conv?.other_name ?? w.person.name;
            const unread = conv?.unread ?? 0;
            return (
              <li key={w.id} className="sw-chat-head" style={{ position: "relative" }}>
                <button
                  type="button"
                  aria-label={`Open chat with ${name}${unread ? `, ${unread} new` : ""}`}
                  onClick={() => chat.toggleMinimize(w.id)}
                  style={{ display: "block", padding: 0, border: 0, borderRadius: "50%", background: "none", cursor: "pointer", boxShadow: "0 6px 18px rgba(0,0,0,.3)" }}
                >
                  <Avatar name={name} size={48} />
                </button>
                {unread > 0 && (
                  <span aria-hidden="true" style={{ position: "absolute", top: -3, right: -3, minWidth: 18, height: 18, padding: "0 5px", borderRadius: 999, background: "#e0392b", color: "#fff", fontSize: 11, fontWeight: 700, lineHeight: "18px", textAlign: "center" }}>
                    {unread > 9 ? "9+" : unread}
                  </span>
                )}
                <button type="button" className="sw-chat-head-close" aria-label={`Close chat with ${name}`} onClick={() => chat.closeChat(w.id)}>
                  ×
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
