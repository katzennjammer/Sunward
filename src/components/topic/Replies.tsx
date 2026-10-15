"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import { Avatar } from "@/components/explore/panels";
import { timeAgo } from "@/data/topics/list";
import { getSupabase } from "@/lib/supabase/client";
import { REPORT_REASONS } from "./answer-actions";

type Reply = {
  id: number;
  answer_id: number;
  user_id: string;
  name: string;
  role: string | null;
  parent_id: number | null;
  parent_name: string | null;
  body: string;
  created_at: string;
  updated_at: string;
};

const MAX = 1000;
const quiet: CSSProperties = {
  font: "inherit",
  fontSize: 13,
  color: "var(--fg3)",
  background: "none",
  border: 0,
  padding: 0,
  cursor: "pointer",
};
const field: CSSProperties = {
  width: "100%",
  font: "inherit",
  fontSize: 16,
  lineHeight: 1.45,
  color: "var(--field-fg)",
  background: "var(--field-bg)",
  border: "1px solid rgb(var(--fg-rgb) / .2)",
  borderRadius: 14,
  padding: "10px 12px",
  resize: "vertical",
};
const sendBtn: CSSProperties = {
  font: "inherit",
  fontSize: 14,
  fontWeight: 700,
  color: "var(--on-accent)",
  background: "var(--accent)",
  border: 0,
  borderRadius: 999,
  padding: "8px 16px",
  cursor: "pointer",
};

/**
 * The discussion under one answer: replies oldest first, one level deep (a
 * reply to a reply names who it answers). Replies are conversation only; they
 * never count toward the hard truth.
 */
export function Replies({ answerId, answerAuthor, onCount }: { answerId: number; answerAuthor: string; onCount: (n: number) => void }) {
  const { user, openSignin } = usePrefs();
  const [list, setList] = useState<Reply[] | null>(null);
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [parent, setParent] = useState<Reply | null>(null);
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  const id = useId();

  const load = useCallback(async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const { data, error: e } = await supabase.rpc("answer_replies", { p_answer: answerId });
    if (e) setError("Replies couldn't load. Please refresh the page.");
    else {
      setList(data as Reply[]);
      onCount((data as Reply[]).length);
    }
  }, [answerId, onCount]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load from the database when opened
    void load();
  }, [load]);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    const supabase = getSupabase();
    if (!supabase) return;
    if (!user) {
      openSignin({ title: "Sign in to reply", cta: "Sign in", intro: "Replies show your first name, like answers do." });
      return;
    }
    setBusy(true);
    setError("");
    const { error: e2 } = await supabase.from("replies").insert({ answer_id: answerId, parent_id: parent?.id ?? null, body: body.slice(0, MAX) });
    setBusy(false);
    if (e2) {
      setError(e2.code === "42501" ? "You've written a lot of replies today. Please try again tomorrow." : "Couldn't send your reply. Please try again.");
      return;
    }
    setText("");
    setParent(null);
    await load();
  };

  const replyTo = (r: Reply) => {
    setParent(r);
    setText((t) => (t.startsWith(`@${r.name} `) ? t : `@${r.name} ${t}`));
    box.current?.focus();
  };

  return (
    <div style={{ marginTop: 12, paddingLeft: 14, borderLeft: "2px solid rgb(var(--fg-rgb) / .14)" }}>
      {list === null && !error && <p style={{ margin: 0, fontSize: 14, color: "var(--fg3)" }}>Loading replies…</p>}
      {list && list.length === 0 && <p style={{ margin: 0, fontSize: 14, color: "var(--fg3)" }}>{`No replies yet. Ask ${answerAuthor} something, or add to what they said.`}</p>}
      {list && list.length > 0 && (
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 14 }}>
          {list.map((r) => (
            <ReplyItem key={r.id} r={r} mine={user?.id === r.user_id} onReply={() => replyTo(r)} onChanged={load} />
          ))}
        </ul>
      )}
      {user ? (
        <form onSubmit={send} style={{ marginTop: 14 }}>
          <label htmlFor={id} className="sr-only">
            {parent ? `Reply to ${parent.name}` : `Reply to ${answerAuthor}`}
          </label>
          <textarea
            id={id}
            ref={box}
            rows={2}
            maxLength={MAX}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (parent && !e.target.value.startsWith(`@${parent.name}`)) setParent(null);
            }}
            placeholder={parent ? `Reply to ${parent.name}…` : `Reply to ${answerAuthor}…`}
            style={field}
          />
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12, marginTop: 8 }}>
            <button type="submit" disabled={busy || !text.trim()} style={{ ...sendBtn, opacity: busy || !text.trim() ? 0.6 : 1 }}>
              {busy ? "Sending…" : "Reply"}
            </button>
            <span style={{ fontSize: 13, color: "var(--fg4)" }}>Be kind. Replies are for discussion and don&apos;t change the hard truth.</span>
          </div>
          {error && (
            <p role="alert" style={{ margin: "8px 0 0", fontSize: 14, color: "var(--error-text)" }}>
              {error}
            </p>
          )}
        </form>
      ) : (
        <button
          type="button"
          onClick={() => openSignin({ title: "Sign in to reply", cta: "Sign in", intro: "Replies show your first name, like answers do." })}
          style={{ ...sendBtn, marginTop: 14, color: "var(--fg)", background: "transparent", border: "1px solid rgb(var(--fg-rgb) / .3)" }}
        >
          Sign in to reply
        </button>
      )}
    </div>
  );
}

function ReplyItem({ r, mine, onReply, onChanged }: { r: Reply; mine: boolean; onReply: () => void; onChanged: () => Promise<void> }) {
  const { user, openSignin } = usePrefs();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(r.body);
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [reported, setReported] = useState(false);
  const [msg, setMsg] = useState("");
  const edited = new Date(r.updated_at).getTime() - new Date(r.created_at).getTime() > 60_000;

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const body = draft.trim();
    if (!body) return;
    const { error } = await getSupabase()!.from("replies").update({ body: body.slice(0, MAX), updated_at: new Date().toISOString() }).eq("id", r.id);
    if (error) return setMsg("Couldn't save. Please try again.");
    setEditing(false);
    await onChanged();
  };
  const remove = async () => {
    if (!window.confirm("Delete this reply?")) return;
    const { error } = await getSupabase()!.from("replies").delete().eq("id", r.id);
    if (error) return setMsg("Couldn't delete. Please try again.");
    await onChanged();
  };
  const report = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return openSignin({ title: "Sign in to report", cta: "Sign in" });
    const { error } = await getSupabase()!.from("reports").insert({ reply_id: r.id, answer_id: r.answer_id, reason });
    if (error && error.code !== "23505") return setMsg("Couldn't send the report. Please try again.");
    setReported(true);
    setReporting(false);
  };

  return (
    <li id={`reply-${r.id}`} style={{ display: "flex", gap: 10 }}>
      <Link href={`/people/${r.user_id}`} aria-label={`${r.name}'s profile`} style={{ flex: "none" }}>
        <Avatar name={r.name} id={r.user_id} size={30} />
      </Link>
      <div style={{ minWidth: 0, flex: 1 }}>
        <p style={{ margin: 0, fontSize: 13, color: "var(--fg3)", display: "flex", flexWrap: "wrap", gap: "2px 8px" }}>
          <Link href={`/people/${r.user_id}`} style={{ fontWeight: 700, color: "var(--fg)" }}>
            {r.name}
          </Link>
          {r.role && <span>{r.role}</span>}
          <span suppressHydrationWarning>
            {timeAgo(r.created_at)}
            {edited ? " · edited" : ""}
          </span>
        </p>
        {editing ? (
          <form onSubmit={save} style={{ marginTop: 6 }}>
            <label className="sr-only" htmlFor={`edit-${r.id}`}>
              Edit your reply
            </label>
            <textarea id={`edit-${r.id}`} rows={2} maxLength={MAX} value={draft} onChange={(e) => setDraft(e.target.value)} style={field} />
            <div style={{ display: "flex", gap: 12, marginTop: 6 }}>
              <button type="submit" style={sendBtn}>
                Save
              </button>
              <button type="button" style={quiet} onClick={() => setEditing(false)}>
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <p style={{ margin: "3px 0 0", fontSize: 16, lineHeight: 1.45, overflowWrap: "anywhere", whiteSpace: "pre-wrap" }}>{r.body}</p>
        )}
        {!editing && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 14, marginTop: 4 }}>
            <button type="button" style={{ ...quiet, fontWeight: 600 }} onClick={onReply}>
              Reply
            </button>
            {mine ? (
              <>
                <button type="button" style={quiet} onClick={() => setEditing(true)}>
                  Edit
                </button>
                <button type="button" style={quiet} onClick={remove}>
                  Delete
                </button>
              </>
            ) : reported ? (
              <span style={{ fontSize: 13, color: "var(--fg4)" }}>Reported. Thank you.</span>
            ) : (
              <button type="button" style={quiet} aria-expanded={reporting} onClick={() => setReporting((v) => !v)}>
                Report
              </button>
            )}
          </div>
        )}
        {reporting && (
          <form onSubmit={report} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginTop: 8 }}>
            <label htmlFor={`why-${r.id}`} style={{ fontSize: 13, color: "var(--fg3)" }}>
              What&apos;s wrong?
            </label>
            <select
              id={`why-${r.id}`}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              style={{ font: "inherit", fontSize: 13, color: "var(--field-fg)", background: "var(--field-bg)", border: "1px solid rgb(var(--fg-rgb) / .25)", borderRadius: 10, padding: "4px 8px" }}
            >
              {REPORT_REASONS.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <button type="submit" style={{ ...quiet, fontWeight: 700, color: "var(--fg)" }}>
              Send report
            </button>
          </form>
        )}
        {msg && (
          <p role="alert" style={{ margin: "6px 0 0", fontSize: 13, color: "var(--error-text)" }}>
            {msg}
          </p>
        )}
      </div>
    </li>
  );
}
