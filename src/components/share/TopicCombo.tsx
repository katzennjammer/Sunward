"use client";

import { useId, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";

/**
 * Topic picker for the Share form: a text box with an arrow button that lists
 * every topic (filtered as you type). Free text is still allowed, so people
 * can name a topic that doesn't exist yet.
 */
export function TopicCombo({
  id,
  value,
  onChange,
  options,
  inputStyle,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  options: string[];
  inputStyle: CSSProperties;
}) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState(false);
  const [active, setActive] = useState(-1);
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Show everything when opened with the arrow; filter only while typing.
  const q = value.trim().toLowerCase();
  const shown = filter && q ? options.filter((o) => o.toLowerCase().includes(q)) : options;

  const choose = (v: string) => {
    onChange(v);
    setOpen(false);
    setFilter(false);
    setActive(-1);
    inputRef.current?.focus();
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) setOpen(true);
      setActive((a) => Math.min(shown.length - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === "Enter" && open && active >= 0 && shown[active]) {
      e.preventDefault();
      choose(shown[active]);
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      setOpen(false);
    }
  };

  return (
    <div
      ref={wrapRef}
      style={{ position: "relative" }}
      onBlur={(e) => {
        if (!wrapRef.current?.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <input
        ref={inputRef}
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        placeholder="Pick a question, or type your own"
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setFilter(true);
          setOpen(true);
          setActive(-1);
        }}
        onKeyDown={onKey}
        style={{ ...inputStyle, width: "100%", paddingRight: 56 }}
      />
      <button
        type="button"
        tabIndex={-1}
        aria-label={open ? "Hide topics" : "Show all topics"}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          setFilter(false);
          setOpen((o) => !o);
          inputRef.current?.focus();
        }}
        style={{
          position: "absolute",
          right: 8,
          top: "50%",
          transform: "translateY(-50%)",
          width: 40,
          height: 40,
          border: 0,
          borderRadius: 12,
          background: "transparent",
          color: "var(--field-fg)",
          cursor: "pointer",
          display: "grid",
          placeItems: "center",
        }}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ transform: open ? "rotate(180deg)" : undefined, transition: "transform .15s" }}>
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Topics"
          style={{
            position: "absolute",
            zIndex: 5,
            left: 0,
            right: 0,
            top: "calc(100% + 6px)",
            margin: 0,
            padding: 6,
            listStyle: "none",
            maxHeight: 300,
            overflowY: "auto",
            background: "var(--field-bg)",
            border: "1px solid rgb(var(--fg-rgb) / .14)",
            borderRadius: 16,
            boxShadow: "var(--shadow-pop)",
          }}
        >
          {shown.length ? (
            shown.map((o, i) => (
              <li
                key={o}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={o === value}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(o)}
                onMouseEnter={() => setActive(i)}
                style={{
                  padding: "11px 14px",
                  borderRadius: 10,
                  fontSize: 18,
                  color: "var(--field-fg)",
                  cursor: "pointer",
                  background: i === active ? "var(--field-hover)" : "transparent",
                  fontWeight: o === value ? 700 : 400,
                }}
              >
                {o}
              </li>
            ))
          ) : (
            <li style={{ padding: "11px 14px", fontSize: 17, color: "#3d4138" }}>
              New topic: “{value.trim()}”. You can share it anyway.
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
