"use client";

import { useState, type CSSProperties } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import { useChat, type ChatPerson } from "./ChatProvider";
import { ChatIcon } from "./ChatButton";

/** "Message" on a profile: opens (or starts) a chat with the person. */
export function MessageButton({ person, style }: { person: ChatPerson; style?: CSSProperties }) {
  const { user, openSignin } = usePrefs();
  const chat = useChat();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    setError("");
    const err = await chat.startChatWith(person);
    setBusy(false);
    if (err) setError(err);
  };
  return (
    <span style={{ display: "inline-grid", gap: 4 }}>
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          if (!user) {
            openSignin({ title: `Message ${person.name}`, cta: "Sign in", intro: "Sign in to send private messages.", onSignedIn: () => void go() });
            return;
          }
          void go();
        }}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 8,
          font: "inherit",
          fontSize: 15,
          fontWeight: 700,
          whiteSpace: "nowrap",
          color: "var(--fg)",
          background: "rgb(var(--fg-rgb) / .09)",
          border: "1px solid transparent",
          borderRadius: 999,
          padding: "7px 16px",
          cursor: "pointer",
          ...style,
        }}
      >
        <ChatIcon size={18} />
        Message
      </button>
      {error && (
        <span role="alert" style={{ fontSize: 13, color: "var(--accent-text)", maxWidth: 240 }}>
          {error}
        </span>
      )}
    </span>
  );
}
