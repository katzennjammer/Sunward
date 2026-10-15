"use client";

import Link from "next/link";
import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent, type KeyboardEvent } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import { Avatar } from "@/components/explore/panels";
import { REQUEST_LIMIT, dayTime, type Conv, type Message } from "@/lib/chat";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase/client";
import { useChat, type ChatPerson } from "./ChatProvider";

const POLL_MS = 4000;
/** With live updates on, an open chat is only checked now and then, in case one was missed. */
const LIVE_POLL_MS = 30_000;
/** "Typing…" shows this long after the last keystroke news, and is sent at most this often. */
const TYPING_SHOW_MS = 4000;
const TYPING_SEND_MS = 2000;
/** Messages further apart than this get a time between them. */
const GAP_MS = 60 * 60 * 1000;

const smallBtn: CSSProperties = {
  font: "inherit",
  fontSize: 14,
  fontWeight: 700,
  color: "var(--fg)",
  background: "rgb(var(--fg-rgb) / .08)",
  border: 0,
  borderRadius: 999,
  padding: "8px 14px",
  cursor: "pointer",
};
const note: CSSProperties = { margin: 0, fontSize: 13, lineHeight: 1.4, color: "var(--fg3)", textAlign: "center" };

/** Whether you have blocked this person (they can't tell), with block / unblock. */
export function useBlock(other: string) {
  const { user } = usePrefs();
  const { refresh } = useChat();
  const [iBlocked, setIBlocked] = useState(false);
  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase || !user) return;
    let live = true;
    supabase
      .from("blocks")
      .select("blocked")
      .eq("blocked", other)
      .maybeSingle()
      .then(({ data }) => live && setIBlocked(!!data));
    return () => {
      live = false;
    };
  }, [other, user]);
  return {
    iBlocked,
    async block() {
      const { error } = await getSupabase()!.from("blocks").insert({ blocked: other });
      if (!error || error.code === "23505") setIBlocked(true);
      await refresh();
    },
    async unblock() {
      await getSupabase()!.from("blocks").delete().eq("blocked", other);
      setIBlocked(false);
      await refresh();
    },
  };
}

/** The messages of one chat and the box to write in. Used in the pop-up windows and on the Messages page. */
export function Thread({ id, person, conv, active, big }: { id: number; person: ChatPerson; conv: Conv | undefined; active: boolean; big?: boolean }) {
  const { user } = usePrefs();
  const chat = useChat();
  const { iBlocked, block, unblock } = useBlock(person.id);
  const [msgs, setMsgs] = useState<Message[] | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [reporting, setReporting] = useState<number | null>(null);
  const [reported, setReported] = useState<Set<number>>(new Set());
  const scroller = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const atBottom = useRef(true);
  const readUpTo = useRef<string>("");
  const me = user?.id;

  const load = useCallback(async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const { data } = await supabase.from("messages").select("id, conversation_id, sender, body, created_at").eq("conversation_id", id).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(80);
    if (data) setMsgs((data as Message[]).reverse());
  }, [id]);

  // Load, then check for new messages every few seconds while the chat is open.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- first load from the database after mount
    void load();
  }, [load]);
  useEffect(() => {
    if (!active) return;
    const tick = () => {
      if (document.visibilityState !== "visible") return;
      void load();
    };
    const t = setInterval(tick, chat.live ? LIVE_POLL_MS : POLL_MS);
    // The chat's state (accepted, seen) changes less often.
    const t2 = setInterval(() => document.visibilityState === "visible" && void chat.refresh(), 15_000);
    return () => {
      clearInterval(t);
      clearInterval(t2);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chat.refresh is stable per user
  }, [active, load, chat.live]);

  // "Typing…": a private channel just for this chat's two members.
  const [typingAt, setTypingAt] = useState(0);
  const typingChannel = useRef<RealtimeChannel | null>(null);
  const lastTyped = useRef(0);

  // Live: a new or removed message in this chat. Load it now, and they've stopped typing.
  const pulse = chat.pulse[id] ?? 0;
  useEffect(() => {
    if (!pulse) return;
    const t = setTimeout(() => {
      setTypingAt(0);
      void load();
    }, 0);
    return () => clearTimeout(t);
  }, [pulse, load]);
  useEffect(() => {
    const supabase = getSupabase();
    if (!active || !chat.live || !supabase || !me) return;
    const channel = supabase
      .channel(`chat:${id}`, { config: { private: true, broadcast: { self: false } } })
      .on("broadcast", { event: "typing" }, ({ payload }) => {
        if ((payload as { from?: string }).from !== me) setTypingAt(Date.now());
      })
      .subscribe();
    typingChannel.current = channel;
    return () => {
      typingChannel.current = null;
      void supabase.removeChannel(channel);
    };
  }, [active, chat.live, id, me]);
  useEffect(() => {
    if (!typingAt) return;
    const t = setTimeout(() => setTypingAt(0), TYPING_SHOW_MS);
    return () => clearTimeout(t);
  }, [typingAt]);
  const sayTyping = () => {
    const now = Date.now();
    if (!typingChannel.current || now - lastTyped.current < TYPING_SEND_MS) return;
    lastTyped.current = now;
    void typingChannel.current.send({ type: "broadcast", event: "typing", payload: { from: me } });
  };

  // Mark as read when there's something new from them and the chat is on screen.
  useEffect(() => {
    if (!active || !msgs?.length || !me) return;
    const last = msgs[msgs.length - 1];
    if (last.created_at <= readUpTo.current) return;
    if (!msgs.some((m) => m.sender !== me && m.created_at > readUpTo.current) && (conv?.unread ?? 0) === 0) {
      readUpTo.current = last.created_at;
      return;
    }
    readUpTo.current = last.created_at;
    void getSupabase()
      ?.rpc("mark_conversation_read", { p_conversation: id })
      .then(() => chat.patchConv(id, { unread: 0 }));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chat.patchConv only updates the list
  }, [active, msgs, me, id, conv?.unread]);

  // Stay scrolled to the newest message (unless they scrolled up to read).
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && atBottom.current) el.scrollTop = el.scrollHeight;
  }, [msgs, active, typingAt]);

  useEffect(() => {
    if (active && !conv?.is_request) input.current?.focus({ preventScroll: true });
  }, [active, conv?.is_request]);

  const mineCount = msgs?.filter((m) => m.sender === me).length ?? 0;
  const capped = !!conv?.waiting && mineCount >= REQUEST_LIMIT;
  const blocked = conv?.blocked || iBlocked;

  const send = async (e?: FormEvent) => {
    e?.preventDefault();
    const body = text.trim();
    const supabase = getSupabase();
    if (!body || !supabase || !me || sending) return;
    setSending(true);
    setError("");
    // Replying to a request accepts it.
    if (conv?.is_request) {
      await supabase.rpc("accept_conversation", { p_conversation: id });
      chat.patchConv(id, { is_request: false });
    }
    const { data, error: err } = await supabase.from("messages").insert({ conversation_id: id, body: body.slice(0, 2000) }).select("id, conversation_id, sender, body, created_at").single();
    setSending(false);
    if (err) {
      setError(
        err.code === "42501"
          ? blocked
            ? "You can't message this person."
            : capped || conv?.waiting
              ? `${person.name} hasn't accepted yet. You can send ${REQUEST_LIMIT} messages until they do.`
              : "You've sent a lot of messages today. Try again tomorrow."
          : "Couldn't send. Please try again.",
      );
      return;
    }
    setText("");
    atBottom.current = true;
    setMsgs((ms) => [...(ms ?? []), data as Message]);
    chat.patchConv(id, { last_body: body, last_sender: me, last_at: (data as Message).created_at });
    if (input.current) input.current.style.height = "";
    input.current?.focus();
  };

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void send();
    }
  };

  const remove = async (m: Message) => {
    setMsgs((ms) => ms && ms.filter((x) => x.id !== m.id));
    await getSupabase()?.from("messages").delete().eq("id", m.id);
    void chat.refresh();
  };
  const report = async (m: Message, reason: string) => {
    const { error: err } = await getSupabase()!.from("message_reports").insert({ message_id: m.id, reason });
    setReporting(null);
    if (!err || err.code === "23505") setReported((s) => new Set(s).add(m.id));
  };

  // The last of my messages they have read, for "Seen".
  const seenId = (() => {
    if (!msgs || !conv?.other_read_at) return null;
    const mine = msgs.filter((m) => m.sender === me && m.created_at <= conv.other_read_at!);
    const lastMine = msgs.filter((m) => m.sender === me).at(-1);
    return lastMine && mine.at(-1)?.id === lastMine.id ? lastMine.id : null;
  })();

  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: 0, flex: 1 }}>
      <div
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
        }}
        style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: big ? "18px 22px" : "12px 12px 6px", display: "flex", flexDirection: "column", gap: 2 }}
      >
        <div style={{ textAlign: "center", padding: "10px 0 16px" }}>
          <span style={{ display: "inline-block" }}>
            <Avatar name={person.name} id={person.id} size={big ? 72 : 56} />
          </span>
          <p style={{ margin: "8px 0 0", fontWeight: 700, fontSize: big ? 19 : 16 }}>{person.name}</p>
          <p style={{ ...note, marginTop: 2 }}>{conv?.waiting ? `Your messages go to ${person.name}'s message requests.` : "Messages are private to the two of you."}</p>
          <Link href={`/people/${person.id}`} style={{ display: "inline-block", marginTop: 8, fontSize: 13, fontWeight: 700 }}>
            View profile
          </Link>
        </div>
        {msgs === null && <p style={note}>Loading…</p>}
        {msgs?.map((m, i) => {
          const mine = m.sender === me;
          const prev = msgs[i - 1];
          const next = msgs[i + 1];
          const gap = !prev || new Date(m.created_at).getTime() - new Date(prev.created_at).getTime() > GAP_MS;
          const lastOfRun = !next || next.sender !== m.sender || new Date(next.created_at).getTime() - new Date(m.created_at).getTime() > GAP_MS;
          return (
            <Fragment key={m.id}>
              {gap && (
                <p style={{ ...note, fontSize: 12, margin: "12px 0 6px" }} suppressHydrationWarning>
                  {dayTime(m.created_at)}
                </p>
              )}
              <div className="sw-msg" style={{ display: "flex", alignItems: "flex-end", gap: 6, flexDirection: mine ? "row-reverse" : "row", marginTop: prev && prev.sender !== m.sender && !gap ? 8 : 0 }}>
                {!mine && <span style={{ width: 28, flex: "none" }}>{lastOfRun && <Avatar name={person.name} id={person.id} size={28} />}</span>}
                <p
                  title={dayTime(m.created_at)}
                  style={{
                    margin: 0,
                    maxWidth: "76%",
                    padding: "8px 12px",
                    borderRadius: 18,
                    fontSize: 15,
                    lineHeight: 1.35,
                    whiteSpace: "pre-wrap",
                    overflowWrap: "anywhere",
                    color: mine ? "var(--on-accent)" : "var(--fg)",
                    background: mine ? "var(--accent)" : "rgb(var(--fg-rgb) / .09)",
                  }}
                >
                  {m.body}
                </p>
                <span className="sw-msg-actions" style={{ display: "flex", gap: 2 }}>
                  {mine ? (
                    <button type="button" onClick={() => remove(m)} aria-label="Remove this message" title="Remove" style={iconAction}>
                      <TrashIcon />
                    </button>
                  ) : reported.has(m.id) ? (
                    <span style={{ fontSize: 12, color: "var(--fg3)" }}>Reported</span>
                  ) : (
                    <button type="button" onClick={() => setReporting(reporting === m.id ? null : m.id)} aria-label="Report this message" aria-expanded={reporting === m.id} title="Report" style={iconAction}>
                      <FlagIcon />
                    </button>
                  )}
                </span>
              </div>
              {reporting === m.id && (
                <div role="group" aria-label="Why are you reporting this message?" style={{ display: "flex", flexWrap: "wrap", gap: 6, margin: "6px 0 6px 34px" }}>
                  <span style={{ width: "100%", fontSize: 13, color: "var(--fg3)" }}>Why are you reporting it? An editor will see this message.</span>
                  {["Spam or a scam", "Harassment or bullying", "Hate or threats", "Something else"].map((r) => (
                    <button key={r} type="button" onClick={() => report(m, r)} style={{ ...smallBtn, fontSize: 13, padding: "6px 11px" }}>
                      {r}
                    </button>
                  ))}
                </div>
              )}
              {seenId === m.id && <p style={{ ...note, textAlign: "right", fontSize: 12, marginTop: 2 }}>Seen</p>}
            </Fragment>
          );
        })}
        <div aria-live="polite" className="sr-only">
          {typingAt ? `${person.name} is typing` : ""}
        </div>
        {typingAt > 0 && (
          <div style={{ display: "flex", alignItems: "flex-end", gap: 6, marginTop: 8 }}>
            <span style={{ width: 28, flex: "none" }}>
              <Avatar name={person.name} id={person.id} size={28} />
            </span>
            <span className="sw-typing" title={`${person.name} is typing`}>
              <i />
              <i />
              <i />
            </span>
          </div>
        )}
      </div>

      {conv?.is_request && !blocked ? (
        <div style={{ padding: "12px 14px 14px", borderTop: "1px solid rgb(var(--fg-rgb) / .12)", display: "grid", gap: 10 }}>
          <p style={{ ...note, color: "var(--fg2)" }}>
            <strong>{person.name}</strong> wants to message you. You don&apos;t follow them yet. Accept to reply; they won&apos;t know you&apos;ve read this until you do.
          </p>
          <div style={{ display: "flex", justifyContent: "center", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={async () => {
                await getSupabase()?.rpc("accept_conversation", { p_conversation: id });
                chat.patchConv(id, { is_request: false });
                input.current?.focus();
              }}
              style={{ ...smallBtn, color: "var(--on-accent)", background: "var(--accent)" }}
            >
              Accept
            </button>
            <button
              type="button"
              onClick={async () => {
                await getSupabase()?.rpc("hide_conversation", { p_conversation: id });
                chat.closeChat(id);
                await chat.refresh();
              }}
              style={smallBtn}
            >
              Delete
            </button>
            <button type="button" onClick={block} style={smallBtn}>
              Block
            </button>
          </div>
        </div>
      ) : blocked ? (
        <div style={{ padding: "14px", borderTop: "1px solid rgb(var(--fg-rgb) / .12)", display: "grid", gap: 8, justifyItems: "center" }}>
          <p style={note}>{iBlocked ? `You blocked ${person.name}. Neither of you can send messages.` : "You can't reply to this conversation."}</p>
          {iBlocked && (
            <button type="button" onClick={unblock} style={smallBtn}>
              Unblock
            </button>
          )}
        </div>
      ) : (
        <form onSubmit={send} style={{ padding: big ? "10px 18px 16px" : "8px 10px 10px", borderTop: "1px solid rgb(var(--fg-rgb) / .1)" }}>
          {(error || capped) && (
            <p role="alert" style={{ ...note, color: error ? "var(--accent-text)" : "var(--fg3)", margin: "0 4px 8px", textAlign: "left" }}>
              {error || `${person.name} hasn't accepted your request yet. You can send more once they do.`}
            </p>
          )}
          <div style={{ display: "flex", alignItems: "flex-end", gap: 8 }}>
            <label style={{ flex: 1, minWidth: 0, display: "flex" }}>
              <span className="sr-only">{`Message ${person.name}`}</span>
              <textarea
                ref={input}
                rows={1}
                value={text}
                maxLength={2000}
                disabled={capped}
                placeholder="Aa"
                onKeyDown={onKey}
                onChange={(e) => {
                  setText(e.target.value);
                  if (e.target.value.trim()) sayTyping();
                  e.target.style.height = "";
                  e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`;
                }}
                style={{
                  width: "100%",
                  resize: "none",
                  font: "inherit",
                  fontSize: 15,
                  lineHeight: 1.35,
                  color: "var(--fg)",
                  background: "rgb(var(--fg-rgb) / .07)",
                  border: 0,
                  outline: "none",
                  borderRadius: 20,
                  padding: "9px 14px",
                  maxHeight: 120,
                }}
              />
            </label>
            <button
              type="submit"
              aria-label="Send"
              disabled={!text.trim() || sending || capped}
              style={{
                flex: "none",
                display: "grid",
                placeItems: "center",
                width: 38,
                height: 38,
                border: 0,
                borderRadius: "50%",
                background: "transparent",
                color: text.trim() ? "var(--accent-text)" : "var(--fg3)",
                cursor: text.trim() ? "pointer" : "default",
              }}
            >
              <SendIcon />
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

const iconAction: CSSProperties = {
  display: "grid",
  placeItems: "center",
  width: 28,
  height: 28,
  padding: 0,
  color: "var(--fg3)",
  background: "none",
  border: 0,
  borderRadius: "50%",
  cursor: "pointer",
};

export function SendIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M3.4 20.4 21 12.9a1 1 0 0 0 0-1.8L3.4 3.6a1 1 0 0 0-1.4 1.1L4 11l9 1-9 1-2 6.3a1 1 0 0 0 1.4 1.1Z" />
    </svg>
  );
}
function TrashIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
    </svg>
  );
}
function FlagIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 21V4M5 4h11l-2 4 2 4H5" />
    </svg>
  );
}
