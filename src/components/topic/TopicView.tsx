"use client";

import { useMemo, useState, type CSSProperties } from "react";
import { answerStats, generateAnswers, type AnswerStats } from "@/data/topics/answers";
import { ANSWER_COUNTS, DEFAULT_COUNT, type AnswerCount, type TopicData } from "@/data/topics/types";
import { ClaimBadge, ClaimLegend } from "@/components/explore/claims";
import { Explorer } from "@/components/explore/Explorer";
import {
  AnswerPanel,
  GroupPanel,
  OverviewPanel,
  TestDataBadge,
  fmt,
  segBtn,
  segWrap,
  srOnly,
  type Selection,
} from "@/components/explore/panels";
import { Marked } from "@/lib/marked";
import { HEADER_SERIF, SERIF, eyebrow, markStyle } from "@/lib/styles";
import { BrainForm } from "./BrainForm";
import { HexPrism } from "./HexPrism";

type View = "prism" | "brain" | "maze";
const VIEWS: [View, string][] = [
  ["prism", "Prism"],
  ["brain", "Brain Form"],
  ["maze", "3D maze"],
];

const tabBtn = (on: boolean): CSSProperties => ({
  font: "inherit",
  fontSize: 17,
  fontWeight: 700,
  whiteSpace: "nowrap",
  border: 0,
  borderRadius: 999,
  padding: "11px 20px",
  cursor: "pointer",
  background: on ? "var(--accent)" : "transparent",
  color: on ? "var(--on-accent)" : "var(--fg)",
});
const statNum: CSSProperties = { fontFamily: SERIF, fontSize: 34, color: "var(--fg)", fontWeight: 500 };

/**
 * Everything on a topic page that depends on the answers: the size switch,
 * the hard-truth card and the three views. One set of answers feeds them all,
 * so every number on the page agrees.
 */
export function TopicView({ topic }: { topic: TopicData }) {
  const [count, setCount] = useState<AnswerCount>(DEFAULT_COUNT);
  const [view, setView] = useState<View>("prism");
  const [showTruth, setShowTruth] = useState(false);
  const [sel, setSel] = useState<Selection>({ kind: "none" });
  const [listLimit, setListLimit] = useState(100);

  const answers = useMemo(() => generateAnswers(topic, count), [topic, count]);
  const stats = useMemo(() => answerStats(topic, answers), [topic, answers]);
  const groupAnswers = useMemo(() => topic.groups.map((_, g) => answers.filter((a) => a.group === g)), [topic, answers]);

  const openGroup = (g: number) => {
    setSel({ kind: "group", g });
    setListLimit(100);
  };

  return (
    <>
      {/* Size switch + headline numbers */}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "16px 28px" }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px 28px", fontSize: 18, color: "var(--fg2)" }}>
          <span>
            <strong style={statNum}>{fmt(stats.total)}</strong> answers
          </span>
          <span>
            <strong style={statNum}>{topic.groups.length}</strong> groups
          </span>
          <span>
            <strong style={statNum}>{stats.kindsOfPeople}</strong> kinds of people
          </span>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12 }}>
          <span style={{ ...eyebrow, fontSize: 13 }}>Answers</span>
          <div role="radiogroup" aria-label="Number of answers" style={segWrap}>
            {ANSWER_COUNTS.map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={count === n}
                onClick={() => {
                  if (n === count) return;
                  setCount(n);
                  setSel({ kind: "none" });
                }}
                style={segBtn(count === n)}
              >
                {fmt(n)}
              </button>
            ))}
          </div>
          <TestDataBadge />
        </div>
      </div>

      <HardTruthCard
        topic={topic}
        stats={stats}
        onShow={() => {
          setView("maze");
          setShowTruth(true);
          document.getElementById("sides-title")?.scrollIntoView({ behavior: "smooth", block: "start" });
        }}
      />

      <section aria-labelledby="sides-title" style={{ padding: "64px 0 100px" }}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 20,
            marginBottom: 24,
            scrollMarginTop: 20,
          }}
          id="sides-title-row"
        >
          <h2
            id="sides-title"
            style={{
              margin: 0,
              fontFamily: SERIF,
              fontWeight: 500,
              fontSize: "clamp(38px,4vw,60px)",
              lineHeight: 1,
              color: "var(--fg)",
              scrollMarginTop: 24,
            }}
          >
            Every side
          </h2>
          <div
            role="tablist"
            aria-label="Choose a view"
            style={{ display: "flex", flexWrap: "wrap", padding: 5, border: "1px solid rgb(var(--fg-rgb) / .3)", borderRadius: 999, gap: 2 }}
          >
            {VIEWS.map(([v, label]) => (
              <button
                key={v}
                type="button"
                role="tab"
                aria-selected={view === v}
                onClick={() => setView(v)}
                style={tabBtn(view === v)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {view === "maze" ? (
          <Explorer topic={topic} answers={answers} stats={stats} showTruth={showTruth} setShowTruth={setShowTruth} />
        ) : (
          <div className="sw-explore-grid">
            <div style={{ minWidth: 0 }}>
              {view === "prism" ? (
                <HexPrism topic={topic} stats={stats} openGroup={openGroup} />
              ) : (
                <BrainForm
                  topic={topic}
                  answers={answers}
                  stats={stats}
                  openGroup={openGroup}
                  pickAnswer={(i) => setSel({ kind: "answer", i })}
                />
              )}
            </div>
            <aside
              aria-label="Details"
              style={{
                minWidth: 0,
                border: "1px solid rgb(var(--fg-rgb) / .18)",
                borderRadius: 28,
                background: "var(--sunk)",
                padding: "24px clamp(18px,2.4vw,28px)",
                alignSelf: "start",
              }}
            >
              <p role="status" style={srOnly}>
                {sel.kind === "answer" ? `Answer ${answers[sel.i]?.id} opened` : sel.kind === "group" ? `${topic.groups[sel.g].name} opened` : ""}
              </p>
              {sel.kind === "answer" && answers[sel.i] ? (
                <AnswerPanel
                  topic={topic}
                  answer={answers[sel.i]}
                  onTruth={false}
                  openGroup={openGroup}
                  back={() => setSel({ kind: "none" })}
                />
              ) : sel.kind === "group" ? (
                <GroupPanel
                  topic={topic}
                  g={sel.g}
                  stats={stats}
                  list={groupAnswers[sel.g]}
                  limit={listLimit}
                  more={() => setListLimit((l) => l + 200)}
                  pickAnswer={(i) => setSel({ kind: "answer", i })}
                  back={() => setSel({ kind: "none" })}
                />
              ) : (
                <OverviewPanel topic={topic} stats={stats} openGroup={openGroup} />
              )}
            </aside>
          </div>
        )}

        <div
          style={{
            marginTop: 28,
            padding: "22px clamp(18px,2.4vw,28px)",
            border: "1px solid rgb(var(--fg-rgb) / .18)",
            borderRadius: 24,
          }}
        >
          <p style={{ ...eyebrow, fontSize: 13, margin: "0 0 14px" }}>What the labels mean</p>
          <ClaimLegend />
        </div>
      </section>
    </>
  );
}

function HardTruthCard({ topic, stats, onShow }: { topic: TopicData; stats: AnswerStats; onShow: () => void }) {
  const rows = [
    { term: "Key 0", detail: `“${topic.key0.word}” · in ${stats.key0Sides} of ${topic.groups.length} sides` },
    { term: "Key 1", detail: `“${topic.key1.word}” · in ${stats.key1Sides} ${stats.key1Sides === 1 ? "side" : "sides"}` },
    { term: "Disagreement", detail: topic.disagreement },
  ];
  return (
    <div
      role="region"
      aria-labelledby="ht-label"
      style={{
        marginTop: 32,
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,340px),1fr))",
        gap: "28px 48px",
        alignItems: "center",
        padding: "clamp(24px,4vw,48px)",
        background: "var(--inv-bg)",
        color: "var(--inv-fg)",
        borderRadius: 32,
      }}
    >
      <div style={{ minWidth: 0 }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, marginBottom: 14 }}>
          <p
            id="ht-label"
            style={{
              margin: 0,
              fontSize: 15,
              fontWeight: 700,
              letterSpacing: ".16em",
              textTransform: "uppercase",
              color: "var(--inv-accent)",
            }}
          >
            The hard truth · {stats.key0Sides} of {topic.groups.length} sides agree
          </p>
          <ClaimBadge kind={topic.hardTruth.claim} />
        </div>
        <p style={{ margin: 0, fontFamily: HEADER_SERIF, fontSize: "clamp(26px,2.8vw,38px)", lineHeight: 1.2, textWrap: "pretty" }}>
          <Marked text={topic.hardTruth.text} markStyle={markStyle(8, 8)} />
        </p>
        <p style={{ margin: "12px 0 0", fontSize: 16, color: "var(--inv-muted)" }}>{topic.hardTruth.note}</p>
      </div>
      <div style={{ minWidth: 0 }}>
        <p style={{ margin: 0, fontSize: 19, fontWeight: 700 }}>
          Based on {fmt(stats.total)} answers · {stats.agreePct}% agree
        </p>
        <div
          role="meter"
          aria-label="Agreement with the hard truth"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={stats.agreePct}
          aria-valuetext={`${stats.agreePct}% of ${fmt(stats.total)} answers agree`}
          style={{ marginTop: 12, height: 14, borderRadius: 999, background: "rgb(var(--inv-fg-rgb) / .14)", overflow: "hidden" }}
        >
          <div style={{ width: `${stats.agreePct}%`, height: "100%", background: "#e0392b", borderRadius: 999 }} />
        </div>
        <p style={{ margin: "10px 0 0", fontSize: 15, color: "var(--inv-muted)" }}>
          {fmt(stats.key0)} of {fmt(stats.total)} answers mention {topic.key0.word} ({topic.key0.idea}).
        </p>
        <dl style={{ margin: "18px 0 0", fontSize: 17 }}>
          {rows.map((row, i) => (
            <div
              key={row.term}
              style={{
                display: "flex",
                flexWrap: "wrap",
                justifyContent: "space-between",
                gap: "4px 16px",
                padding: "11px 0",
                borderTop: "1px solid rgb(var(--inv-fg-rgb) / .18)",
                ...(i === rows.length - 1 ? { borderBottom: "1px solid rgb(var(--inv-fg-rgb) / .18)" } : null),
              }}
            >
              <dt style={{ fontWeight: 700 }}>{row.term}</dt>
              <dd style={{ margin: 0 }}>{row.detail}</dd>
            </div>
          ))}
        </dl>
        <button
          type="button"
          onClick={onShow}
          style={{
            marginTop: 18,
            font: "inherit",
            fontSize: 16,
            fontWeight: 700,
            color: "var(--inv-fg)",
            background: "transparent",
            border: "1px solid var(--inv-fg)",
            borderRadius: 999,
            padding: "10px 18px",
            cursor: "pointer",
          }}
        >
          Show the hard truth in 3D
        </button>
      </div>
    </div>
  );
}
