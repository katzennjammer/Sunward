"use client";

import { useId, useState } from "react";
import type { Answer } from "@/data/topics/types";
import { REPORT_REASONS, useAnswerActions } from "./answer-actions";

const fmt = (n: number) => n.toLocaleString("en-US");

/** "I agree" (with the count) and "Report" for one answer. Nothing to agree with on your own answer. */
export function AnswerButtons({ answer, compact = false }: { answer: Answer; compact?: boolean }) {
  const actions = useAnswerActions();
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
