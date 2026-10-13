"use client";

import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { plain } from "@/data/topics/stats";
import { TRUTH_STATUS, type TopicData, type TopicTruth } from "@/data/topics/types";

const btn: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 8,
  font: "inherit",
  fontSize: 15,
  fontWeight: 700,
  color: "var(--inv-fg)",
  background: "transparent",
  border: "1px solid var(--inv-fg)",
  borderRadius: 999,
  padding: "9px 16px",
  cursor: "pointer",
};
const item: CSSProperties = { display: "block", width: "100%", textAlign: "left", font: "inherit", fontSize: 15, color: "var(--fg)", background: "none", border: 0, borderRadius: 10, padding: "9px 12px", cursor: "pointer" };

/** The message people send: the hard truth, how many back it, and a link to every side. */
export function shareText(topic: TopicData, truth: TopicTruth) {
  const pct = truth.people ? Math.round((truth.backing / truth.people) * 100) : 0;
  const standing =
    truth.status === "draft"
      ? `Still collecting answers: ${truth.people} so far.`
      : `${TRUTH_STATUS[truth.status].label}: ${pct}% of ${truth.people.toLocaleString("en-US")} people back it.`;
  return `${topic.title}\nThe hard truth: “${plain(topic.hardTruth.text)}”\n${standing}\nSee every side on Sunward:`;
}

/**
 * "Share this hard truth": the phone's own share sheet where there is one
 * (WhatsApp, Messages, …), otherwise WhatsApp, Facebook, X or copy the link.
 */
export function ShareTruth({ topic, truth }: { topic: TopicData; truth: TopicTruth }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const url = () => `${window.location.origin}/topic/${topic.slug}`;
  const text = shareText(topic, truth);
  const go = (href: string) => {
    window.open(href, "_blank", "noopener,noreferrer");
    setOpen(false);
  };

  const share = async () => {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: `${topic.title} · Sunward`, text, url: url() });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    setOpen((o) => !o);
  };

  return (
    <div ref={ref} style={{ position: "relative", marginTop: 18 }}>
      <button type="button" onClick={share} aria-expanded={open} aria-controls={id} style={btn}>
        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M16 6l-4-4-4 4M12 2v14" />
        </svg>
        Share this hard truth
      </button>
      {open && (
        <div
          id={id}
          role="group"
          aria-label="Share"
          style={{
            position: "absolute",
            zIndex: 20,
            left: 0,
            top: "calc(100% + 8px)",
            width: 230,
            padding: 6,
            background: "var(--glass-panel)",
            backdropFilter: "blur(30px)",
            WebkitBackdropFilter: "blur(30px)",
            border: "1px solid rgb(var(--fg-rgb) / .16)",
            borderRadius: 16,
            boxShadow: "0 20px 50px rgba(0,0,0,.4)",
          }}
        >
          <button type="button" className="sw-drawer-link" style={item} onClick={() => go(`https://wa.me/?text=${encodeURIComponent(`${text} ${url()}`)}`)}>
            WhatsApp
          </button>
          <button type="button" className="sw-drawer-link" style={item} onClick={() => go(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url())}`)}>
            Facebook
          </button>
          <button
            type="button"
            className="sw-drawer-link"
            style={item}
            onClick={() => go(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url())}`)}
          >
            X (Twitter)
          </button>
          <button
            type="button"
            className="sw-drawer-link"
            style={item}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(`${text} ${url()}`);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              } catch {}
            }}
          >
            {copied ? "Copied ✓" : "Copy the message and link"}
          </button>
        </div>
      )}
    </div>
  );
}
