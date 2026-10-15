"use client";

import { useState } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import type { WebOverview } from "@/lib/ai-web";
import { WebOverviewView } from "./WebOverviewView";

/** On the search page: "Get an AI overview from the web" (signed in, so bots can't run up the bill). */
export function WebOverviewButton({ query }: { query: string }) {
  const { user, openSignin } = usePrefs();
  const [state, setState] = useState<"idle" | "busy" | "error">("idle");
  const [overview, setOverview] = useState<WebOverview | null>(null);
  const [msg, setMsg] = useState("");

  if (overview) return <WebOverviewView overview={overview} />;

  const get = async () => {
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
  };

  return (
    <div className="sw-card" style={{ marginTop: 40, padding: "16px 20px", borderRadius: 12, display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px 16px" }}>
      <p style={{ margin: 0, flex: "1 1 280px", fontSize: 15, color: "var(--fg2)" }}>
        <strong style={{ color: "var(--fg)" }}>
          <span aria-hidden="true" style={{ color: "var(--accent-text)" }}>
            ✦{" "}
          </span>
          What does the web say?
        </strong>{" "}
        AI searches reliable sources and sums them up, with links.
      </p>
      <button
        type="button"
        disabled={state === "busy"}
        onClick={() => (user ? void get() : openSignin({ title: "Sign in for AI overviews", cta: "Sign in", intro: "AI overviews are for signed-in members." }))}
        className="hv-accent-bg"
        style={{ font: "inherit", fontSize: 15, fontWeight: 700, color: "var(--on-accent)", background: "var(--accent)", border: 0, borderRadius: 999, padding: "10px 18px", cursor: "pointer" }}
      >
        {state === "busy" ? "Searching the web…" : "Get an AI overview"}
      </button>
      {msg && (
        <p role="alert" style={{ margin: 0, width: "100%", fontSize: 14, color: "var(--accent-text)" }}>
          {msg}
        </p>
      )}
    </div>
  );
}
