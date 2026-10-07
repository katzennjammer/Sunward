"use client";

import Link from "next/link";
import { ArrowUpRight } from "@/components/icons";
import { useRef, useState, type KeyboardEvent } from "react";
import { topicHref, type TrendingTab } from "@/data/content";
import { HEADER_SERIF, borderTop18, eyebrow, sectionH2, tilde } from "@/lib/styles";

/** Home "Trending" feed: four tabs of items computed from the topic data, each linking to its topic. */
export function TrendingFeed({ tabs: TRENDING }: { tabs: TrendingTab[] }) {
  const [active, setActive] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const tab = TRENDING[active];

  const onKey = (e: KeyboardEvent) => {
    const n = TRENDING.length;
    const next =
      e.key === "ArrowRight" ? (active + 1) % n
      : e.key === "ArrowLeft" ? (active - 1 + n) % n
      : e.key === "Home" ? 0
      : e.key === "End" ? n - 1
      : -1;
    if (next < 0) return;
    e.preventDefault();
    setActive(next);
    tabs.current[next]?.focus();
  };

  return (
    <section id="trending" aria-labelledby="trending-title" style={{ padding: "110px 0", borderTop: borderTop18, scrollMarginTop: 20 }}>
      <p style={{ ...eyebrow, margin: "0 0 16px" }}>Right now</p>
      <h2 id="trending-title" style={sectionH2}>
        Trending <span style={tilde}>~</span>
      </h2>
      <Link
        href="/play"
        className="liquid-glass"
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 10,
          marginTop: 24,
          padding: "9px 16px",
          borderRadius: 999,
          fontSize: 16,
          fontWeight: 500,
          color: "var(--fg)",
        }}
      >
        <span aria-hidden="true" style={{ color: "var(--accent)" }}>☀</span> Daily game: guess today&apos;s hard truth <ArrowUpRight size={14} />
      </Link>
      <div
        role="tablist"
        aria-label="Trending lists"
        onKeyDown={onKey}
        style={{ display: "flex", flexWrap: "wrap", gap: 8, margin: "36px 0 0" }}
      >
        {TRENDING.map((t, i) => {
          const on = i === active;
          return (
            <button
              key={t.id}
              ref={(el) => {
                tabs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`trend-tab-${t.id}`}
              aria-selected={on}
              aria-controls="trend-panel"
              tabIndex={on ? 0 : -1}
              onClick={() => setActive(i)}
              className={on ? undefined : "liquid-glass"}
              style={{
                font: "inherit",
                fontSize: 16,
                fontWeight: 500,
                border: 0,
                borderRadius: 999,
                padding: "9px 18px",
                cursor: "pointer",
                background: on ? "var(--fg)" : undefined,
                color: on ? "var(--bg)" : "var(--fg)",
              }}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      <div id="trend-panel" role="tabpanel" aria-labelledby={`trend-tab-${tab.id}`} style={{ marginTop: 28 }}>
        <p style={{ margin: "0 0 8px", fontSize: 18, color: "var(--fg3)" }}>{tab.blurb}</p>
        <ol
          style={{
            listStyle: "none",
            margin: 0,
            padding: 0,
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,280px),1fr))",
            gap: "0 40px",
          }}
        >
          {tab.items.map((item, i) => (
            <li key={item.slug + i}>
              <Link
                href={item.group === undefined ? topicHref(item.slug) : `${topicHref(item.slug)}?group=${item.group}#sides-title`}
                className="hv-color"
                style={{
                  display: "grid",
                  gridTemplateColumns: "auto minmax(0,1fr)",
                  gap: "6px 16px",
                  padding: "22px 0",
                  borderTop: "1px solid rgb(var(--fg-rgb) / .25)",
                  color: "var(--fg)",
                }}
              >
                <span style={{ fontFamily: HEADER_SERIF, fontSize: 28, lineHeight: 1.1, color: "var(--accent-text)" }}>
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span style={{ fontSize: 22, lineHeight: 1.3 }}>{item.line}</span>
                <span />
                <span style={{ fontSize: 16, color: "var(--fg3)" }}>
                  {item.line === item.title ? item.stat : `${item.title} · ${item.stat}`}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
