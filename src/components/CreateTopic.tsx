"use client";

import { useEffect, useId, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { SERIF } from "@/lib/styles";

type CreatedTopic = { question: string; description: string };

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

/** The "Not what you meant? Create your own topic." line; the caller owns the dialog. */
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
    <span style={{ fontSize: 17, color: tone === "light" ? "#3d4138" : "var(--fg3)", ...style }}>
      Not what you meant?{" "}
      <button
        type="button"
        // Keep focus in the search box so the suggestion list doesn't close before the click lands.
        onMouseDown={(e) => e.preventDefault()}
        onClick={onOpen}
        style={{
          font: "inherit",
          fontWeight: 700,
          color: tone === "light" ? "#b23d12" : "var(--accent-text)",
          background: "none",
          border: 0,
          padding: 0,
          cursor: "pointer",
          textDecoration: "underline",
          textUnderlineOffset: 3,
        }}
      >
        Create your own topic.
      </button>
    </span>
  );
}

/**
 * Link plus dialog in one, for places that don't need to control the dialog.
 * There is no database yet: created topics live in component state and are
 * gone on reload.
 */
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
  const created = useCreatedTopics();
  return (
    <>
      <CreateTopicLink tone={tone} style={style} onOpen={() => setOpen(true)} />
      {open && <CreateTopicDialog query={query} created={created} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Topics created during this visit (local state only, no database yet). */
export function useCreatedTopics() {
  const [list, setList] = useState<CreatedTopic[]>([]);
  return { list, add: (t: CreatedTopic) => setList((l) => [...l, t]) };
}
export type CreatedTopics = ReturnType<typeof useCreatedTopics>;

/** The form dialog, rendered into <body> so it never ends up inside another form. */
export function CreateTopicDialog(props: { query: string; created: CreatedTopics; onClose: () => void }) {
  return createPortal(<DialogBody {...props} />, document.body);
}

function DialogBody({ query, created, onClose }: { query: string; created: CreatedTopics; onClose: () => void }) {
  const id = useId();
  const [question, setQuestion] = useState(query.trim());
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState<CreatedTopic | null>(null);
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

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const q = question.trim();
    if (q.length < 5) {
      setError("Please write your question (at least 5 characters).");
      return;
    }
    const t = { question: q.endsWith("?") ? q : `${q}?`, description: description.trim() };
    created.add(t);
    setDone(t);
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 60,
        background: "rgba(10,16,12,.72)",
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
          background: "var(--surface)",
          color: "var(--fg)",
          border: "1px solid rgb(var(--fg-rgb) / .25)",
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
              color: "var(--accent-text)",
              outline: "none",
            }}
          >
            {done ? "Topic created" : "Create your own topic"} <span style={{ fontStyle: "italic" }}>~</span>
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
            <p style={{ margin: "18px 0 0", fontSize: 16, color: "var(--fg3)" }}>
              Thanks! Your topic is saved on this page only for now, because there is no database yet. It will be
              gone when you reload. {created.list.length > 0 ? `Topics you created this visit: ${created.list.length}.` : ""}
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
                Create another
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
                Description <span style={{ color: "var(--fg3)" }}>(optional)</span>
              </span>
              <textarea
                value={description}
                maxLength={500}
                rows={3}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Add a little context, if you like."
                style={{ ...fieldInput, resize: "vertical" }}
              />
            </label>
            <button type="submit" className="hv-accent-bg" style={{ ...primaryBtn, alignSelf: "flex-start" }}>
              Create topic →
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
