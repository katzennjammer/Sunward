"use client";

import { useMemo, useState, type CSSProperties } from "react";
import { TopicListRow } from "@/components/TopicListRow";
import { sortTopics, type FeedSort, type TopicListItem } from "@/data/topics/list";
import { TRUTH_STATUS, type TruthStatus } from "@/data/topics/types";
import { eyebrow } from "@/lib/styles";

type Sort = FeedSort | "az";
const SORTS: [Sort, string][] = [
  ["hot", "Most active"],
  ["new", "Newest"],
  ["top", "Most agreed"],
  ["reliable", "Most reliable"],
  ["disputed", "Most disputed"],
  ["az", "A to Z"],
];
const STATUSES: TruthStatus[] = ["hard_truth", "popular", "disputed", "draft"];

const chip = (on: boolean): CSSProperties => ({
  flex: "none",
  font: "inherit",
  fontSize: 14,
  fontWeight: 500,
  border: 0,
  borderRadius: 999,
  padding: "7px 14px",
  cursor: "pointer",
  whiteSpace: "nowrap",
  color: on ? "var(--bg)" : "var(--fg)",
  background: on ? "var(--fg)" : undefined,
});
const field: CSSProperties = {
  font: "inherit",
  fontSize: 16,
  color: "var(--field-fg)",
  background: "var(--field-bg)",
  border: "1px solid rgb(var(--fg-rgb) / .18)",
  borderRadius: 999,
  padding: "10px 16px",
};

/** Topics with a search box, category and standing filters, and a sort: scales as topics grow. */
export function TopicBrowser({ topics, fixedCategory }: { topics: TopicListItem[]; fixedCategory?: string }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string | null>(null);
  const [status, setStatus] = useState<TruthStatus | null>(null);
  const [sort, setSort] = useState<Sort>("hot");
  const categories = useMemo(() => [...new Set(topics.map((t) => t.category))], [topics]);

  const list = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter((w) => w.length > 1);
    const l = topics.filter(
      (t) =>
        (!cat || t.category === cat) &&
        (!status || t.status === status) &&
        words.every((w) => `${t.title} ${t.hardTruth} ${t.sideNames.join(" ")} ${t.category}`.toLowerCase().includes(w)),
    );
    return sort === "az" ? [...l].sort((a, b) => a.title.localeCompare(b.title)) : sortTopics(l, sort);
  }, [topics, q, cat, status, sort]);

  return (
    <div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
        <label style={{ flex: "1 1 260px", maxWidth: 480 }}>
          <span className="sr-only">Filter topics</span>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter topics…" style={{ ...field, width: "100%" }} />
        </label>
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 15, color: "var(--fg3)" }}>
          Sort
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} style={field}>
            {SORTS.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!fixedCategory && categories.length > 1 && (
        <div className="sw-chips" role="group" aria-label="Category" style={{ marginTop: 14 }}>
          {[null, ...categories].map((c) => (
            <button key={c ?? "all"} type="button" aria-pressed={cat === c} onClick={() => setCat(c)} className={cat === c ? undefined : "liquid-glass"} style={chip(cat === c)}>
              {c ?? "All categories"}
            </button>
          ))}
        </div>
      )}
      <div className="sw-chips" role="group" aria-label="Standing" style={{ marginTop: 10 }}>
        {[null, ...STATUSES].map((st) => (
          <button
            key={st ?? "any"}
            type="button"
            aria-pressed={status === st}
            title={st ? TRUTH_STATUS[st].explain : undefined}
            onClick={() => setStatus(st)}
            className={status === st ? undefined : "liquid-glass"}
            style={chip(status === st)}
          >
            {st ? TRUTH_STATUS[st].label : "Any standing"}
          </button>
        ))}
      </div>
      <p role="status" style={{ ...eyebrow, margin: "22px 0 4px" }}>
        {list.length === topics.length ? `${topics.length} ${topics.length === 1 ? "topic" : "topics"}` : `${list.length} of ${topics.length} topics`}
      </p>
      {list.length === 0 ? (
        <p style={{ fontSize: 18, color: "var(--fg2)" }}>No topics match. Try fewer words or another filter.</p>
      ) : (
        <ol style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {list.map((t, i) => (
            <TopicListRow key={t.slug} topic={t} index={i} />
          ))}
        </ol>
      )}
    </div>
  );
}
