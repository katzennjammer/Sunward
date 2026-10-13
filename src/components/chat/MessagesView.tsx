"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, type CSSProperties } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import { HEADER_SERIF } from "@/lib/styles";
import { useChat } from "./ChatProvider";
import { ChatMenu, ChatTitle } from "./ChatDock";
import { ChatList, NewMessage, personOf } from "./ChatList";
import { ChatIcon } from "./ChatButton";
import { Thread } from "./Thread";

const roundBtn: CSSProperties = {
  display: "grid",
  placeItems: "center",
  width: 36,
  height: 36,
  padding: 0,
  color: "var(--fg)",
  background: "rgb(var(--fg-rgb) / .07)",
  border: 0,
  borderRadius: "50%",
  cursor: "pointer",
};

/** The full Messages page: chats on the left, the open chat on the right (one at a time on phones). */
export function MessagesView() {
  const { user, ready, openSignin } = usePrefs();
  const chat = useChat();
  const router = useRouter();
  const params = useSearchParams();
  const [composing, setComposing] = useState(false);
  const selected = Number(params.get("c")) || null;
  const conv = chat.convs?.find((c) => c.id === selected);

  if (!ready) return <p style={{ padding: "64px 0", color: "var(--fg3)" }}>Loading…</p>;
  if (!user) {
    return (
      <section style={{ padding: "64px 0 100px", maxWidth: 560 }}>
        <h1 style={{ margin: 0, fontFamily: HEADER_SERIF, fontWeight: 400, fontSize: 48 }}>Messages</h1>
        <p style={{ fontSize: 18, color: "var(--fg2)" }}>Sign in to talk with the people behind the answers.</p>
        <button type="button" onClick={() => openSignin()} style={{ font: "inherit", fontSize: 17, fontWeight: 700, color: "var(--on-accent)", background: "var(--accent)", border: 0, borderRadius: 999, padding: "12px 22px", cursor: "pointer" }}>
          Sign in
        </button>
      </section>
    );
  }

  const pick = (id: number | null) => router.replace(id ? `/messages?c=${id}` : "/messages", { scroll: false });

  return (
    <section aria-label="Messages" className={`sw-messages liquid-glass${selected ? " sw-messages-open" : ""}`}>
      <div className="sw-messages-list">
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "2px 4px 12px" }}>
          <h1 style={{ margin: 0, flex: 1, fontSize: 26, fontWeight: 700 }}>{composing ? "New message" : "Chats"}</h1>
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
        {composing ? <NewMessage onDone={() => setComposing(false)} /> : <ChatList big selected={selected} onPick={(c) => pick(c.id)} />}
      </div>

      <div className="sw-messages-thread">
        {selected && conv ? (
          <>
            <header style={{ display: "flex", alignItems: "center", gap: 8, padding: "12px 14px", borderBottom: "1px solid rgb(var(--fg-rgb) / .12)" }}>
              <button type="button" className="sw-messages-back sw-drawer-link" aria-label="Back to chats" onClick={() => pick(null)} style={{ ...roundBtn, background: "none" }}>
                <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M15 5l-7 7 7 7" />
                </svg>
              </button>
              <ChatTitle person={personOf(conv)} size={40} />
              <ChatMenu id={conv.id} person={personOf(conv)} inPage />
            </header>
            <Thread key={conv.id} id={conv.id} person={personOf(conv)} conv={conv} active big />
          </>
        ) : selected && chat.convs === null ? (
          <p style={{ margin: "auto", color: "var(--fg3)" }}>Loading…</p>
        ) : (
          <div style={{ margin: "auto", textAlign: "center", padding: 24, color: "var(--fg2)" }}>
            <span style={{ display: "inline-grid", placeItems: "center", width: 72, height: 72, borderRadius: "50%", background: "rgb(var(--fg-rgb) / .07)" }}>
              <ChatIcon size={34} />
            </span>
            <p style={{ margin: "14px 0 0", fontSize: 18 }}>{selected ? "This chat isn't available." : "Pick a chat, or start a new one."}</p>
            <p style={{ margin: "6px 0 0", fontSize: 14, color: "var(--fg3)" }}>Messages are private to the two of you. Editors only see a message if someone reports it.</p>
          </div>
        )}
      </div>
    </section>
  );
}
