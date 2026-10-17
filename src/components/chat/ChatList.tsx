"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import { Avatar } from "@/components/explore/panels";
import { countryName } from "@/data/countries";
import { shortTime, type Conv } from "@/lib/chat";
import { getSupabase } from "@/lib/supabase/client";
import { useChat, type ChatPerson } from "./ChatProvider";
import { Drawing } from "@/components/art/Drawing";
import { chatsScene } from "@/components/art/scenes";

type Filter = "all" | "unread" | "requests";

const chip = (on: boolean): CSSProperties => ({
  font: "inherit",
  fontSize: 14,
  fontWeight: 600,
  color: on ? "var(--accent-text)" : "var(--fg)",
  background: on ? "rgb(var(--accent-rgb) / .16)" : "rgb(var(--fg-rgb) / .07)",
  border: 0,
  borderRadius: 999,
  padding: "6px 12px",
  cursor: "pointer",
  whiteSpace: "nowrap",
});
const field: CSSProperties = {
  width: "100%",
  font: "inherit",
  fontSize: 15,
  color: "var(--fg)",
  background: "rgb(var(--fg-rgb) / .07)",
  border: 0,
  outline: "none",
  borderRadius: 999,
  padding: "9px 14px 9px 36px",
};

export const personOf = (c: Conv): ChatPerson => ({ id: c.other_id, name: c.other_name, role: c.other_role, country: c.other_country });

function SearchGlyph() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" style={{ position: "absolute", left: 13, top: "50%", transform: "translateY(-50%)", color: "var(--fg3)" }}>
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </svg>
  );
}

/** Pick someone to start a chat with: search people by name. */
export function NewMessage({ onDone }: { onDone: () => void }) {
  const { user } = usePrefs();
  const chat = useChat();
  const [q, setQ] = useState("");
  const [people, setPeople] = useState<{ id: string; display_name: string; role: string | null; country: string | null }[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    const supabase = getSupabase();
    const term = q.trim().replace(/[%_,()]/g, "");
    if (!supabase || term.length < 2) return;
    let live = true;
    const t = setTimeout(async () => {
      const { data } = await supabase.from("profiles").select("id, display_name, role, country").ilike("display_name", `%${term}%`).neq("id", user?.id ?? "").limit(8);
      if (live) setPeople((data ?? []) as typeof people);
    }, 200);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q, user]);

  return (
    <div style={{ display: "grid", gap: 8 }}>
      <label style={{ position: "relative", display: "block" }}>
        <span className="sr-only">Who do you want to message?</span>
        <SearchGlyph />
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="To: type a name" style={field} />
      </label>
      {error && (
        <p role="alert" style={{ margin: "0 6px", fontSize: 14, color: "var(--accent-text)" }}>
          {error}
        </p>
      )}
      <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {q.trim().length >= 2 && people.length === 0 && <li style={{ padding: "8px 10px", fontSize: 14, color: "var(--fg3)" }}>No one by that name yet.</li>}
        {q.trim().length >= 2 &&
          people.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                className="sw-drawer-link"
                onClick={async () => {
                  setError("");
                  const err = await chat.startChatWith({ id: p.id, name: p.display_name, role: p.role, country: p.country });
                  if (err) setError(err);
                  else onDone();
                }}
                style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", textAlign: "left", font: "inherit", color: "var(--fg)", background: "none", border: 0, borderRadius: 12, padding: "8px 10px", cursor: "pointer" }}
              >
                <Avatar name={p.display_name} id={p.id} size={36} />
                <span style={{ display: "grid", minWidth: 0 }}>
                  <strong style={{ fontSize: 15 }}>{p.display_name}</strong>
                  <span style={{ fontSize: 13, color: "var(--fg3)" }}>{[p.role, countryName(p.country)].filter(Boolean).join(" · ") || "Sunward member"}</span>
                </span>
              </button>
            </li>
          ))}
      </ul>
    </div>
  );
}

/** The list of chats with search and All / Unread / Requests, like Messenger's. */
export function ChatList({ onPick, selected, big }: { onPick: (c: Conv) => void; selected?: number | null; big?: boolean }) {
  const { user } = usePrefs();
  const chat = useChat();
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const convs = chat.convs;
  const term = q.trim().toLowerCase();
  const shown = (convs ?? []).filter(
    (c) =>
      (filter === "requests" ? c.is_request && !c.blocked : !c.is_request || filter === "all") &&
      (filter !== "unread" || c.unread > 0) &&
      (!term || c.other_name.toLowerCase().includes(term)),
  );

  return (
    <div style={{ display: "grid", gap: 10, minWidth: 0 }}>
      <label style={{ position: "relative", display: "block" }}>
        <span className="sr-only">Search chats</span>
        <SearchGlyph />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search chats" style={field} />
      </label>
      <div role="group" aria-label="Show" className="sw-chips" style={{ display: "flex", gap: 6, overflowX: "auto" }}>
        <button type="button" aria-pressed={filter === "all"} onClick={() => setFilter("all")} style={chip(filter === "all")}>
          All
        </button>
        <button type="button" aria-pressed={filter === "unread"} onClick={() => setFilter("unread")} style={chip(filter === "unread")}>
          Unread
        </button>
        <button type="button" aria-pressed={filter === "requests"} onClick={() => setFilter("requests")} style={chip(filter === "requests")}>
          {chat.requests ? `Requests (${chat.requests})` : "Requests"}
        </button>
      </div>
      {convs === null ? (
        <p style={{ margin: "6px 8px", fontSize: 14, color: "var(--fg3)" }}>{user ? "Loading chats…" : "Sign in to see your chats."}</p>
      ) : shown.length === 0 ? (
        <p style={{ margin: "6px 8px 10px", fontSize: 15, color: "var(--fg2)" }}>
          {filter === "requests"
            ? "No message requests. When someone you don't follow writes to you, it waits here."
            : filter === "unread"
              ? "You're all caught up."
              : term
                ? "No chats with that name."
                : "No chats yet. Open someone's profile and press Message, or start one with the pencil above."}
          {filter === "all" && !term && (
            <span style={{ display: "block", width: "min(240px, 70%)", aspectRatio: "400/260", margin: "14px auto 0", color: "var(--fg)" }}>
              <Drawing {...chatsScene()} />
            </span>
          )}
        </p>
      ) : (
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 2 }}>
          {shown.map((c) => {
            const unread = c.unread > 0;
            const last = c.last_body ? `${c.last_sender === user?.id ? "You: " : ""}${c.last_body}` : c.waiting ? "Say hello" : "";
            return (
              <li key={c.id}>
                <button
                  type="button"
                  className="sw-drawer-link"
                  aria-current={selected === c.id ? "true" : undefined}
                  onClick={() => onPick(c)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    width: "100%",
                    textAlign: "left",
                    font: "inherit",
                    color: "var(--fg)",
                    background: selected === c.id ? "rgb(var(--fg-rgb) / .08)" : "none",
                    border: 0,
                    borderRadius: 12,
                    padding: big ? "10px 10px" : "8px 8px",
                    cursor: "pointer",
                  }}
                >
                  <Avatar name={c.other_name} id={c.other_id} size={big ? 52 : 48} />
                  <span style={{ display: "grid", minWidth: 0, flex: 1 }}>
                    <span style={{ fontSize: 15, fontWeight: unread ? 700 : 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.other_name}</span>
                    <span style={{ display: "flex", gap: 6, fontSize: 13, color: unread ? "var(--fg)" : "var(--fg3)", fontWeight: unread ? 700 : 400, minWidth: 0 }}>
                      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.blocked ? "You can't reply to this chat" : last}</span>
                      <span style={{ flex: "none" }} suppressHydrationWarning>
                        · {shortTime(c.last_at)}
                      </span>
                    </span>
                  </span>
                  {unread && <span aria-label={`${c.unread} new`} style={{ width: 10, height: 10, borderRadius: "50%", background: "var(--accent)", flex: "none" }} />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
