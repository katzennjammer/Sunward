"use client";

import { useCallback, useEffect, useId, useState } from "react";
import type { Answer } from "@/data/topics/types";
import { REPORT_REASONS, useAnswerActions } from "./answer-actions";
import { Replies } from "./Replies";

const fmt = (n: number) => n.toLocaleString("en-US");

/**
 * "I agree" (with the count), "Reply" (opens the discussion) and "Report" for
 * one answer. Nothing to agree with on your own answer. `linkable` answers open
 * their replies when the page address points at them (?answer=ID, from a
 * notification).
 */
export function AnswerButtons({ answer, compact = false, linkable = false }: { answer: Answer; compact?: boolean; linkable?: boolean }) {
  const actions = useAnswerActions();
  const [thread, setThread] = useState(false);
  const [replies, setReplies] = useState(answer.replies);
  const onCount = useCallback((n: number) => setReplies(n), []);
  useEffect(() => {
    if (!linkable || new URLSearchParams(window.location.search).get("answer") !== String(answer.id)) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- open the thread a notification links to
    setThread(true);
    setTimeout(() => document.getElementById(`answer-${answer.id}`)?.scrollIntoView({ block: "start" }), 300);
  }, [linkable, answer.id]);
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const id = useId();
  if (!actions) return null;
  const own = actions.me === answer.person;
  const on = actions.agreed.has(answer.id);
  const reported = actions.reported.has(answer.id);

  return (
    <div style={{ marginTop: compact ? 8 : 14 }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px 14px" }}>
        {!own && (
          <button
            type="button"
            aria-pressed={on}
            onClick={() => actions.toggleAgree(answer)}
            className={on ? undefined : "liquid-glass"}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              font: "inherit",
              fontSize: compact ? 14 : 15,
              fontWeight: 600,
              color: on ? "var(--on-accent)" : "var(--fg)",
              background: on ? "var(--accent)" : undefined,
              border: 0,
              borderRadius: 999,
              padding: compact ? "5px 12px" : "7px 14px",
              cursor: "pointer",
            }}
          >
            <span aria-hidden="true">{on ? "✓" : "↑"}</span>
            {on ? "You agree" : "I agree"}
          </button>
        )}
        <span style={{ fontSize: compact ? 13 : 14, color: "var(--fg3)" }}>
          {fmt(answer.agree)} {answer.agree === 1 ? "person agrees" : "people agree"}
          {own ? " · your answer" : ""}
        </span>
        <button
          type="button"
          aria-expanded={thread}
          onClick={() => setThread((t) => !t)}
          className="liquid-glass"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            font: "inherit",
            fontSize: compact ? 14 : 15,
            fontWeight: 600,
            color: "var(--fg)",
            border: 0,
            borderRadius: 999,
            padding: compact ? "5px 12px" : "7px 14px",
            cursor: "pointer",
          }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" />
          </svg>
          {replies ? `${fmt(replies)} ${replies === 1 ? "reply" : "replies"}` : "Reply"}
        </button>
        {!own &&
          (reported ? (
            <span style={{ fontSize: 13, color: "var(--fg4)" }}>Reported. Thank you.</span>
          ) : (
            <button
              type="button"
              aria-expanded={reporting}
              aria-controls={id}
              onClick={() => setReporting((r) => !r)}
              style={{ font: "inherit", fontSize: 13, color: "var(--fg4)", background: "none", border: 0, padding: 0, cursor: "pointer", textDecoration: "underline", textUnderlineOffset: 3 }}
            >
              Report
            </button>
          ))}
      </div>
      {thread && <Replies answerId={answer.id} answerAuthor={answer.name} onCount={onCount} />}
      {reporting && !reported && (
        <form
          id={id}
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            const err = await actions.report(answer, reason);
            setBusy(false);
            if (err) setMsg(err);
            else setReporting(false);
          }}
          style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginTop: 10 }}
        >
          <label htmlFor={`${id}-r`} style={{ fontSize: 14, color: "var(--fg3)" }}>
            What&apos;s wrong?
          </label>
          <select
            id={`${id}-r`}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            style={{ font: "inherit", fontSize: 14, color: "var(--field-fg)", background: "var(--field-bg)", border: "1px solid rgb(var(--fg-rgb) / .25)", borderRadius: 10, padding: "6px 10px" }}
          >
            {REPORT_REASONS.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
          <button
            type="submit"
            disabled={busy}
            style={{ font: "inherit", fontSize: 14, fontWeight: 600, color: "var(--fg)", background: "rgb(var(--fg-rgb) / .08)", border: "1px solid rgb(var(--fg-rgb) / .25)", borderRadius: 999, padding: "6px 14px", cursor: "pointer" }}
          >
            {busy ? "Sending…" : "Send report"}
          </button>
          {msg && (
            <p role="alert" style={{ flexBasis: "100%", margin: 0, fontSize: 14, color: "var(--error-text)" }}>
              {msg}
            </p>
          )}
        </form>
      )}
    </div>
  );
}
