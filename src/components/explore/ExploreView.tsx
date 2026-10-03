"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { buildLayout, clusterColor, type ShapeKind } from "@/lib/explore/geometry";
import { EXPLORE_SIZES, exploreDataUrl, type ExploreSize, type ProcessedTopic } from "@/lib/explore/types";
import { Marked } from "@/lib/marked";
import { SERIF, markStyle } from "@/lib/styles";
import { ShapeViewer } from "./ShapeViewer";

const nf = (n: number) => n.toLocaleString("en-US");
const truthMark = markStyle(8, 8);
const smallMark = markStyle(4, 5, true);

const seg = (on: boolean): CSSProperties => ({
  font: "inherit",
  fontSize: 16,
  fontWeight: 700,
  border: 0,
  borderRadius: 999,
  padding: "9px 18px",
  cursor: "pointer",
  background: on ? "#ff7a4d" : "transparent",
  color: on ? "#17231c" : "#f3eee2",
  whiteSpace: "nowrap",
});
const segWrap: CSSProperties = {
  display: "flex",
  padding: 4,
  border: "1px solid rgba(243,238,226,.3)",
  borderRadius: 999,
  gap: 2,
};
const linkBtn: CSSProperties = {
  font: "inherit",
  fontSize: 16,
  fontWeight: 700,
  background: "none",
  border: 0,
  padding: 0,
  color: "#ff7a4d",
  cursor: "pointer",
};
const label: CSSProperties = {
  margin: 0,
  fontSize: 14,
  fontWeight: 700,
  letterSpacing: ".14em",
  textTransform: "uppercase",
  color: "#c9cdbf",
};

/** The path highlighted before anyone taps: the most agreed-with viewpoint that crosses the most faces. */
function defaultHighlight(t: ProcessedTopic) {
  let best = 0;
  t.viewpoints.forEach((v, i) => {
    const b = t.viewpoints[best];
    if (v.l.length > b.l.length || (v.l.length === b.l.length && v.a > b.a)) best = i;
  });
  return best;
}

export function ExploreView({ slug }: { slug: string }) {
  const [size, setSize] = useState<ExploreSize>(100);
  const [shape, setShape] = useState<ShapeKind>("cube");
  const [data, setData] = useState<Partial<Record<number, ProcessedTopic>>>({});
  const [error, setError] = useState<string | null>(null);
  const [cluster, setCluster] = useState<number | null>(null);
  const [viewpoint, setViewpoint] = useState<number | null>(null);
  const [focus, setFocus] = useState<{ cluster: number; nonce: number } | null>(null);

  const topic = data[size];

  useEffect(() => {
    if (data[size]) return;
    let live = true;
    fetch(exploreDataUrl(slug, size))
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<ProcessedTopic>;
      })
      .then((t) => live && setData((d) => ({ ...d, [size]: t })))
      .catch((e: Error) => live && setError(`Could not load ${nf(size)} viewpoints (${e.message}).`));
    return () => {
      live = false;
    };
  }, [slug, size, data]);

  const built = useMemo(() => {
    if (!topic) return null;
    const layout = buildLayout(topic, shape);
    return { layout, ms: Math.round(layout.buildMs), highlight: defaultHighlight(topic) };
  }, [topic, shape]);

  const pickSize = (n: ExploreSize) => {
    setSize(n);
    setCluster(null);
    setViewpoint(null);
    setError(null);
  };
  const openCluster = (c: number | null, turn = true) => {
    setCluster(c);
    setViewpoint(null);
    if (c !== null && turn) setFocus((f) => ({ cluster: c, nonce: (f?.nonce ?? 0) + 1 }));
  };
  const openViewpoint = (i: number) => {
    if (!topic) return;
    setViewpoint(i);
    setCluster(topic.viewpoints[i].c);
  };

  const highlight = viewpoint ?? built?.highlight ?? null;

  return (
    <>
      {/* Controls */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "14px 28px", alignItems: "center", margin: "0 0 20px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={label} id="size-label">
            Viewpoints
          </span>
          <div role="radiogroup" aria-labelledby="size-label" style={segWrap}>
            {EXPLORE_SIZES.map((n) => (
              <button key={n} type="button" role="radio" aria-checked={size === n} style={seg(size === n)} onClick={() => pickSize(n)}>
                {nf(n)}
              </button>
            ))}
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={label} id="shape-label">
            Shape
          </span>
          <div role="radiogroup" aria-labelledby="shape-label" style={segWrap}>
            {(["cube", "prism"] as const).map((s) => (
              <button key={s} type="button" role="radio" aria-checked={shape === s} style={seg(shape === s)} onClick={() => setShape(s)}>
                {s === "cube" ? "Cube" : "Prism"}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error ? (
        <p role="alert" style={{ fontSize: 18, color: "#ffb59a" }}>
          {error}
        </p>
      ) : !topic || !built ? (
        <p aria-live="polite" style={{ fontSize: 18, color: "#c9cdbf", minHeight: 400 }}>
          Loading {nf(size)} viewpoints…
        </p>
      ) : (
        <>
          <HardTruth topic={topic} />

          <div className="explore-grid" style={{ marginTop: 36 }}>
            <div style={{ minWidth: 0 }}>
              <ShapeViewer
                topic={topic}
                layout={built.layout}
                cluster={cluster}
                highlight={highlight}
                focus={focus}
                onPickViewpoint={openViewpoint}
                onPickCluster={(c) => openCluster(c, false)}
              />
            </div>
            <aside
              aria-label="Details"
              aria-live="polite"
              style={{
                border: "1px solid rgba(243,238,226,.18)",
                borderRadius: 28,
                padding: 24,
                background: "rgba(0,0,0,.12)",
                minWidth: 0,
              }}
            >
              {viewpoint !== null ? (
                <ViewpointPanel topic={topic} i={viewpoint} onCluster={(c) => openCluster(c)} />
              ) : cluster !== null ? (
                <ClusterPanel key={`${size}-${cluster}`} topic={topic} c={cluster} onBack={() => openCluster(null)} onOpen={openViewpoint} />
              ) : (
                <Overview topic={topic} highlight={built.highlight} onCluster={(c) => openCluster(c)} onOpen={openViewpoint} />
              )}
            </aside>
          </div>

          <p style={{ margin: "28px 0 0", fontSize: 15, color: "#9fa497", lineHeight: 1.6 }}>
            Test data · {topic.dataSource === "ai" ? "written by Claude" : "generated from templates"} · grouped by word
            similarity (TF-IDF + k-means){topic.processedBy === "ai" ? ", groups named by Claude" : ", groups named from their keywords"} · laid
            out in your browser in {built.ms} ms.
          </p>
        </>
      )}
    </>
  );
}

/* --------------------------------------------------------- Hard truth */

function HardTruth({ topic }: { topic: ProcessedTopic }) {
  const K = topic.clusters.length;
  const biggest = topic.clusters[0];
  const rows: { term: string; detail: string }[] = [
    {
      term: "Key 0",
      detail: `“${topic.key0.word}” · in ${topic.key0.clustersWithIt} of ${K} groups · ${Math.round(topic.key0.share * 100)}% of viewpoints`,
    },
    ...(topic.key1 ? [{ term: "Key 1", detail: `“${topic.key1.word}” · in ${topic.key1.clusters.length} groups` }] : []),
    ...(topic.disagreement ? [{ term: "Disagreement", detail: topic.disagreement }] : []),
    { term: "Biggest group", detail: `${biggest.name} · ${nf(biggest.size)}` },
  ];
  return (
    <div
      role="region"
      aria-labelledby="ht-label"
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,340px),1fr))",
        gap: "24px 48px",
        alignItems: "center",
        padding: "clamp(24px,4vw,44px)",
        background: "#f3eee2",
        color: "#17231c",
        borderRadius: 32,
      }}
    >
      <div>
        <p id="ht-label" style={{ ...label, color: "#a33a12", margin: "0 0 12px" }}>
          The hard truth · from {nf(topic.viewpoints.length)} viewpoints
        </p>
        <p style={{ margin: 0, fontFamily: SERIF, fontSize: "clamp(26px,2.8vw,40px)", lineHeight: 1.2, textWrap: "pretty" }}>
          <Marked text={topic.hardTruth} markStyle={truthMark} />
        </p>
      </div>
      <dl style={{ margin: 0, fontSize: 17 }}>
        {rows.map((row, i) => (
          <div
            key={row.term}
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: 16,
              padding: "12px 0",
              ...(i < rows.length - 1 ? { borderBottom: "1px solid rgba(23,35,28,.18)" } : null),
            }}
          >
            <dt style={{ fontWeight: 700, whiteSpace: "nowrap" }}>{row.term}</dt>
            <dd style={{ margin: 0, textAlign: "right" }}>{row.detail}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/* -------------------------------------------------------------- Panels */

function Swatch({ c }: { c: number }) {
  return <span aria-hidden="true" style={{ flex: "none", width: 12, height: 12, borderRadius: 99, background: clusterColor(c) }} />;
}

function Overview({
  topic,
  highlight,
  onCluster,
  onOpen,
}: {
  topic: ProcessedTopic;
  highlight: number;
  onCluster: (c: number) => void;
  onOpen: (i: number) => void;
}) {
  const N = topic.viewpoints.length;
  const h = topic.viewpoints[highlight];
  return (
    <div style={{ display: "grid", gap: 22 }}>
      <div>
        <h3 style={{ margin: "0 0 4px", fontFamily: SERIF, fontWeight: 500, fontSize: 30 }}>{topic.clusters.length} groups</h3>
        <p style={{ margin: 0, fontSize: 16, color: "#c9cdbf" }}>Each face is a group of similar viewpoints. Pick one to turn to it.</p>
      </div>
      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 6 }}>
        {topic.clusters.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              onClick={() => onCluster(c.id)}
              className="explore-row"
              style={{ width: "100%", textAlign: "left", display: "grid", gap: 6, padding: "10px 12px" }}
            >
              <span style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 17, fontWeight: 700 }}>
                <Swatch c={c.id} />
                <span style={{ flex: 1 }}>{c.name}</span>
                <span style={{ fontWeight: 400, color: "#c9cdbf", fontVariantNumeric: "tabular-nums" }}>{nf(c.size)}</span>
              </span>
              <span aria-hidden="true" style={{ height: 4, borderRadius: 4, background: "rgba(243,238,226,.12)" }}>
                <span style={{ display: "block", height: 4, borderRadius: 4, width: `${(c.size / N) * 100}%`, background: clusterColor(c.id) }} />
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div style={{ borderTop: "1px solid rgba(243,238,226,.18)", paddingTop: 18 }}>
        <p style={label}>Highlighted path</p>
        <button type="button" onClick={() => onOpen(highlight)} className="explore-row" style={{ width: "100%", textAlign: "left", padding: "10px 12px", marginTop: 8 }}>
          <span style={{ display: "block", fontSize: 18, fontWeight: 700 }}>{h.h}</span>
          <span style={{ display: "block", fontSize: 15, color: "#c9cdbf", marginTop: 4 }}>
            {h.r} · crosses into {h.l.map((c) => topic.clusters[c].name).join(" and ") || "no other group"}
          </span>
        </button>
      </div>
    </div>
  );
}

const PAGE = 25;

function ClusterPanel({
  topic,
  c,
  onBack,
  onOpen,
}: {
  topic: ProcessedTopic;
  c: number;
  onBack: () => void;
  onOpen: (i: number) => void;
}) {
  const cl = topic.clusters[c];
  const [shown, setShown] = useState(PAGE);
  const [q, setQ] = useState("");
  const members = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return topic.viewpoints
      .map((v, i) => ({ v, i }))
      .filter(({ v }) => v.c === c && (!needle || `${v.h} ${v.t} ${v.r}`.toLowerCase().includes(needle)))
      .sort((a, b) => b.v.a - a.v.a);
  }, [topic, c, q]);

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <button type="button" onClick={onBack} style={{ ...linkBtn, justifySelf: "start" }}>
        ← All groups
      </button>
      <div>
        <h3 style={{ margin: 0, fontFamily: SERIF, fontWeight: 500, fontSize: 30, display: "flex", alignItems: "center", gap: 12 }}>
          <Swatch c={c} />
          {cl.name}
        </h3>
        <p style={{ margin: "8px 0 0", fontSize: 17, color: "#e4e1d6" }}>{cl.summary}</p>
        <p style={{ margin: "8px 0 0", fontSize: 15, color: "#c9cdbf" }}>
          {nf(cl.size)} viewpoints · {Math.round(cl.key0Share * 100)}% say “{topic.key0.word}”
        </p>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {cl.keywords.map((k) => (
          <span key={k} style={{ fontSize: 14, padding: "3px 10px", borderRadius: 99, border: "1px solid rgba(243,238,226,.3)" }}>
            {k}
          </span>
        ))}
      </div>
      <label style={{ display: "grid", gap: 6, fontSize: 15, color: "#c9cdbf" }}>
        Search this group
        <input
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setShown(PAGE);
          }}
          placeholder="e.g. knees, night shift"
          style={{
            font: "inherit",
            fontSize: 17,
            padding: "10px 14px",
            borderRadius: 14,
            border: "1px solid rgba(243,238,226,.35)",
            background: "rgba(0,0,0,.2)",
            color: "#f3eee2",
          }}
        />
      </label>
      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 4, maxHeight: 520, overflowY: "auto" }}>
        {members.slice(0, shown).map(({ v, i }) => (
          <li key={v.id}>
            <button type="button" onClick={() => onOpen(i)} className="explore-row" style={{ width: "100%", textAlign: "left", padding: "10px 12px" }}>
              <span style={{ display: "block", fontSize: 17, fontWeight: 700, lineHeight: 1.3 }}>{v.h}</span>
              <span style={{ display: "block", fontSize: 14, color: "#c9cdbf", marginTop: 3 }}>
                {v.r} · {v.w} · {nf(v.a)} agree
              </span>
            </button>
          </li>
        ))}
      </ul>
      {members.length > shown ? (
        <button type="button" onClick={() => setShown((s) => s + PAGE)} style={{ ...linkBtn, justifySelf: "start" }}>
          Show more ({nf(members.length - shown)} left)
        </button>
      ) : members.length === 0 ? (
        <p style={{ margin: 0, color: "#c9cdbf" }}>Nothing in this group matches.</p>
      ) : null}
    </div>
  );
}

function ViewpointPanel({ topic, i, onCluster }: { topic: ProcessedTopic; i: number; onCluster: (c: number) => void }) {
  const v = topic.viewpoints[i];
  const home = topic.clusters[v.c];
  return (
    <article style={{ display: "grid", gap: 14 }}>
      <button type="button" onClick={() => onCluster(v.c)} style={{ ...linkBtn, justifySelf: "start" }}>
        ← {home.name}
      </button>
      <p style={{ ...label, color: "#ff7a4d" }}>{v.r}</p>
      <h3 style={{ margin: 0, fontFamily: SERIF, fontWeight: 500, fontSize: 30, lineHeight: 1.15 }}>{v.h}</h3>
      <p style={{ margin: 0, fontSize: 18, lineHeight: 1.55, color: "#e4e1d6" }}>
        <Marked text={v.t} markStyle={smallMark} />
      </p>
      <p style={{ margin: 0, fontSize: 15, color: "#c9cdbf" }}>
        {v.w} · {v.s} · {nf(v.a)} people agree
      </p>
      <div style={{ borderTop: "1px solid rgba(243,238,226,.18)", paddingTop: 14, display: "grid", gap: 8 }}>
        <p style={label}>Its path</p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", fontSize: 16 }}>
          {[v.c, ...v.l].map((c, k) => (
            <span key={c} style={{ display: "flex", alignItems: "center", gap: 8 }}>
              {k > 0 ? <span aria-hidden="true">→</span> : null}
              <button
                type="button"
                onClick={() => onCluster(c)}
                className="explore-row"
                style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 12px", fontSize: 16 }}
              >
                <Swatch c={c} />
                {topic.clusters[c].name}
              </button>
            </span>
          ))}
        </div>
        {v.l.length === 0 ? <p style={{ margin: 0, fontSize: 15, color: "#c9cdbf" }}>Stays within its own group.</p> : null}
      </div>
    </article>
  );
}
