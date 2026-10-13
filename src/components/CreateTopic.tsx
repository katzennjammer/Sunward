"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { topicHref } from "@/data/content";
import { getSupabase } from "@/lib/supabase/client";
import { SERIF } from "@/lib/styles";
import { usePrefs } from "./PrefsProvider";
import { useTopics } from "./TopicsProvider";

type Asked = { question: string; description: string };

const fieldLabel: CSSProperties = { display: "flex", flexDirection: "column", gap: 8, fontSize: 18 };
const fieldInput: CSSProperties = {
  font: "inherit",
  fontSize: 19,
  color: "var(--field-fg)",
  background: "var(--field-bg)",
  border: "1px solid rgb(var(--fg-rgb) / .18)",
  borderRadius: 14,
  padding: "14px 16px",
  width: "100%",
};
const primaryBtn: CSSProperties = {
  font: "inherit",
  fontSize: 19,
  fontWeight: 700,
  color: "var(--on-accent)",
  background: "var(--accent)",
  border: 0,
  borderRadius: 999,
  padding: "15px 26px",
  cursor: "pointer",
};
const ghostBtn: CSSProperties = {
  ...primaryBtn,
  color: "var(--fg)",
  background: "transparent",
  border: "1px solid rgb(var(--fg-rgb) / .45)",
  padding: "14px 24px",
};

/** The "Not what you meant? Ask it as a question." line; the caller owns the dialog. */
export function CreateTopicLink({
  onOpen,
  tone = "light",
  style,
}: {
  onOpen: () => void;
  /** "light" for cream backgrounds (search suggestions), "dark" for the page background. */
  tone?: "light" | "dark";
  style?: CSSProperties;
}) {
  return (
    <span style={{ fontSize: 17, color: tone === "light" ? "var(--fg2)" : "var(--fg3)", ...style }}>
      Not what you meant?{" "}
      <button
        type="button"
        // Keep focus in the search box so the suggestion list doesn't close before the click lands.
        onMouseDown={(e) => e.preventDefault()}
        onClick={onOpen}
        style={{
          font: "inherit",
          fontWeight: 700,
          color: "var(--accent-text)",
          background: "none",
          border: 0,
          padding: 0,
          cursor: "pointer",
          textDecoration: "underline",
          textUnderlineOffset: 3,
        }}
      >
        Ask it as a question.
      </button>
    </span>
  );
}

/** Link plus dialog in one, for places that don't need to control the dialog. */
export function CreateTopicPrompt({
  query = "",
  tone = "dark",
  style,
}: {
  query?: string;
  tone?: "light" | "dark";
  style?: CSSProperties;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <CreateTopicLink tone={tone} style={style} onOpen={() => setOpen(true)} />
      {open && <CreateTopicDialog query={query} onClose={() => setOpen(false)} />}
    </>
  );
}

/**
 * "Ask a question": a signed-in person asks for a new topic. It's saved as a
 * request; the Sunward team researches the sides and publishes it, and the
 * person is notified (and follows it) when it's live. Rendered into <body>
 * so it never ends up inside another form.
 */
export function CreateTopicDialog(props: { query: string; onClose: () => void }) {
  return createPortal(<DialogBody {...props} />, document.body);
}

const words = (s: string) =>
  s
    .toLowerCase()
    .split(/[^a-z0-9']+/)
    .filter((w) => w.length > 3 && !["what", "does", "with", "should", "about", "from", "have", "your"].includes(w));

function DialogBody({ query, onClose }: { query: string; onClose: () => void }) {
  const id = useId();
  const { user, accounts, openSignin } = usePrefs();
  const topics = useTopics();
  const [question, setQuestion] = useState(query.trim());
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState<Asked | null>(null);
  // Topics that already cover the question, so people can go straight there.
  const qw = new Set(words(question));
  const similar = qw.size
    ? topics.filter((t) => words(t.title).filter((w) => qw.has(w) || qw.has(w.replace(/s$/, ""))).length > 0).slice(0, 3)
    : [];
  const boxRef = useRef<HTMLDivElement>(null);
  const firstRef = useRef<HTMLInputElement>(null);
  const doneRef = useRef<HTMLHeadingElement>(null);

  // Give focus back to whatever opened the dialog (declared first so it runs before the focus below).
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    return () => {
      if (opener?.isConnected) opener.focus();
    };
  }, []);

  useEffect(() => {
    (done ? doneRef.current : firstRef.current)?.focus();
  }, [done]);

  // Escape closes; Tab stays inside the dialog.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key !== "Tab" || !boxRef.current) return;
      const items = boxRef.current.querySelectorAll<HTMLElement>("button, input, textarea");
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const send = async (t: Asked) => {
    const supabase = getSupabase();
    if (!supabase) return;
    setSending(true);
    const { error: err } = await supabase.from("topic_requests").insert({ title: t.question.slice(0, 160), details: t.description || null });
    setSending(false);
    if (err) {
      // Row-level security refuses a 6th question in a day.
      setError(err.code === "42501" ? "You've asked 5 questions today. Please try again tomorrow." : "Couldn't send your question. Please try again.");
      return;
    }
    setDone(t);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const q = question.trim();
    if (q.length < 5) {
      setError("Please write your question (at least 5 characters).");
      return;
    }
    const t = { question: q.endsWith("?") ? q : `${q}?`, description: description.trim() };
    if (!accounts) {
      setDone(t);
      return;
    }
    if (!user) {
      openSignin({
        title: "One last step",
        cta: "Sign in and ask",
        intro: (
          <p style={{ margin: "16px 0 0", fontSize: 18, color: "var(--fg2)" }}>
            Sign in to ask, so we can tell you when every side of your question is ready.
          </p>
        ),
        onSignedIn: () => void send(t),
      });
      return;
    }
    void send(t);
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 60,
        background: "rgba(0,0,0,.72)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
        overflowY: "auto",
      }}
    >
      <div
        ref={boxRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: 520,
          margin: "auto",
          background: "var(--glass-panel)",
          WebkitBackdropFilter: "blur(30px)",
          backdropFilter: "blur(30px)",
          color: "var(--fg)",
          border: "1px solid rgb(var(--fg-rgb) / .18)",
          borderRadius: 28,
          padding: "clamp(24px,5vw,40px) clamp(18px,5vw,36px)",
          boxShadow: "0 30px 80px rgba(0,0,0,.5)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", gap: 16 }}>
          <h2
            id={`${id}-title`}
            ref={doneRef}
            tabIndex={-1}
            style={{
              margin: 0,
              fontFamily: SERIF,
              fontWeight: 500,
              fontSize: "clamp(32px,7vw,44px)",
              lineHeight: 1,
              color: "var(--fg)",
              outline: "none",
            }}
          >
            {done ? "Question sent" : "Ask a question"} <span style={{ fontStyle: "italic" }}>~</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            style={{
              flex: "none",
              font: "inherit",
              fontSize: 28,
              lineHeight: 1,
              color: "var(--fg)",
              background: "transparent",
              border: "1px solid rgb(var(--fg-rgb) / .35)",
              borderRadius: "50%",
              width: 48,
              height: 48,
              cursor: "pointer",
            }}
          >
            ×
          </button>
        </div>

        {done ? (
          <div role="status">
            <p style={{ margin: "22px 0 0", fontSize: 22, lineHeight: 1.35 }}>“{done.question}”</p>
            {done.description && <p style={{ margin: "10px 0 0", fontSize: 17, color: "var(--fg2)" }}>{done.description}</p>}
            <p style={{ margin: "18px 0 0", fontSize: 16, color: "var(--fg2)" }}>
              {accounts
                ? "Thanks! We'll gather every side of your question from people and sources. When it's live you'll get a notification, and you'll follow it automatically."
                : "Thanks! Accounts aren't connected yet, so this was a preview and your question wasn't saved."}
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 24 }}>
              <button type="button" onClick={onClose} className="hv-accent-bg" style={primaryBtn}>
                Done
              </button>
              <button
                type="button"
                onClick={() => {
                  setDone(null);
                  setQuestion("");
                  setDescription("");
                }}
                className="hv-outline"
                style={ghostBtn}
              >
                Ask another
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} noValidate style={{ display: "flex", flexDirection: "column", gap: 18, marginTop: 24 }}>
            <label style={fieldLabel}>
              Your question
              <input
                ref={firstRef}
                type="text"
                value={question}
                maxLength={140}
                onChange={(e) => {
                  setQuestion(e.target.value);
                  if (error) setError("");
                }}
                placeholder="How do I…?"
                aria-invalid={!!error}
                aria-describedby={error ? `${id}-err` : undefined}
                style={fieldInput}
              />
            </label>
            {error && (
              <p id={`${id}-err`} role="alert" style={{ margin: "-8px 0 0", fontSize: 16, color: "var(--error-text)" }}>
                {error}
              </p>
            )}
            <label style={fieldLabel}>
              <span>
                Details <span style={{ color: "var(--fg3)" }}>(optional)</span>
              </span>
              <textarea
                value={description}
                maxLength={500}
                rows={3}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Add a little context, if you like (what you've tried, why you ask)."
                style={{ ...fieldInput, resize: "vertical" }}
              />
            </label>
            {similar.length > 0 && (
              <div style={{ fontSize: 16, color: "var(--fg2)" }}>
                <p style={{ margin: 0 }}>Already asked:</p>
                <ul style={{ margin: "6px 0 0", paddingLeft: 20, display: "grid", gap: 4 }}>
                  {similar.map((t) => (
                    <li key={t.slug}>
                      <Link href={topicHref(t.slug)} onClick={onClose} style={{ fontWeight: 600 }}>
                        {t.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px 16px" }}>
              <button type="submit" disabled={sending} className="hv-accent-bg" style={{ ...primaryBtn, opacity: sending ? 0.7 : 1 }}>
                {sending ? "Sending…" : "Ask →"}
              </button>
              <span style={{ fontSize: 15, color: "var(--fg3)" }}>
                {user ? `Asking as ${user.name}.` : accounts ? "You'll be asked to sign in." : "Preview: accounts aren't connected yet."}
              </span>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
