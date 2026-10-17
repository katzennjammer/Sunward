"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import type { WebOverview } from "@/lib/ai-web";
import { WebOverviewView } from "./WebOverviewView";
import { Drawing } from "@/components/art/Drawing";
import { webScene } from "@/components/art/scenes";

/**
 * On the search page, at the top: "What does the web say?" (signed in, so bots can't run up the bill).
 * `ready` is false until the AI is switched on: the card then says it's coming soon. `autoStart` (from the
 * search box's "Get an AI overview" row) starts it straight away for signed-in people.
 */
export function WebOverviewButton({ query, ready, autoStart = false }: { query: string; ready: boolean; autoStart?: boolean }) {
  const { user, ready: sessionReady, openSignin } = usePrefs();
  const [state, setState] = useState<"idle" | "busy" | "error">("idle");
  const [overview, setOverview] = useState<WebOverview | null>(null);
  const [msg, setMsg] = useState("");
  const started = useRef(false);

  const get = useCallback(async () => {
    setState("busy");
    setMsg("");
    const res = await fetch("/api/web-overview", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ q: query }) });
    const json = (await res.json().catch(() => ({}))) as { overview?: WebOverview; error?: string };
    if (!res.ok || !json.overview) {
      setState("error");
      setMsg(json.error ?? "Couldn't get an overview. Please try again.");
      return;
    }
    setOverview(json.overview);
  }, [query]);
  const ask = () => (user ? void get() : openSignin({ title: "Sign in for AI overviews", cta: "Sign in", intro: "AI overviews are for signed-in members.", onSignedIn: () => void get() }));

  useEffect(() => {
    if (!ready || !autoStart || !sessionReady || !user || started.current) return;
    // Next tick, so the effect itself doesn't set state; once only, even if the effect runs twice.
    const t = setTimeout(() => {
      started.current = true;
      void get();
    }, 0);
    return () => clearTimeout(t);
  }, [ready, autoStart, sessionReady, user, get]);

  if (overview) return <WebOverviewView overview={overview} />;

  return (
    <div className={`sw-ai-card${ready ? "" : " is-soon"}`}>
      <span className="sw-ai-art" aria-hidden="true">
        <Drawing {...webScene()} />
      </span>
      <p style={{ margin: 0, flex: "1 1 280px", fontSize: 15, color: "var(--fg2)" }}>
        <strong style={{ color: "var(--fg)" }}>
          What does the web say?
        </strong>{" "}
        {ready ? "AI searches reliable sources and sums them up, with links." : "Soon an AI overview of reliable sources, with links, will show here."}
      </p>
      {ready ? (
        <button
          type="button"
          disabled={state === "busy"}
          onClick={ask}
          className="hv-accent-bg"
          style={{ font: "inherit", fontSize: 15, fontWeight: 700, color: "var(--on-accent)", background: "var(--accent)", border: 0, borderRadius: 999, padding: "10px 18px", cursor: "pointer" }}
        >
          {state === "busy" ? "Searching the web…" : "Get an AI overview"}
        </button>
      ) : (
        <span className="sw-soon-tag">Coming soon</span>
      )}
      {msg && (
        <p role="alert" style={{ margin: 0, width: "100%", fontSize: 14, color: "var(--error-text)" }}>
          {msg}
        </p>
      )}
    </div>
  );
}
