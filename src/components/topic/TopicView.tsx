"use client";

import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from "react";
import { answerStats, generateAnswers, rolePlural, type AnswerStats } from "@/data/topics/answers";
import { ANSWER_COUNTS, DEFAULT_COUNT, type AnswerCount, type TopicData } from "@/data/topics/types";
import { ClaimBadge, ClaimLegend } from "@/components/explore/claims";
import { Explorer } from "@/components/explore/Explorer";
import {
  AnswerPanel,
  GroupPanel,
  OverviewPanel,
  SourcePanel,
  fmt,
  segBtn,
  segWrap,
  srOnly,
  type Selection,
} from "@/components/explore/panels";
import { Marked } from "@/lib/marked";
import { HEADER_SERIF, SERIF, eyebrow, markStyle } from "@/lib/styles";
import { useStored } from "@/lib/useStored";
import { BrainForm } from "./BrainForm";
import { HexPrism } from "./HexPrism";
import { WhereYouStand, parseStand, standKey } from "./WhereYouStand";
import { WhoSaysWhat } from "./WhoSaysWhat";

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
  const [prismStep, setPrismStep] = useState(0);

  // ?group=N (from the home tower, Trending and search results) opens that group, turns the prism to it
  // and scrolls down to it, so each link lands on its own side.
  useEffect(() => {
    const raw = new URLSearchParams(window.location.search).get("group");
    const g = Number(raw);
    if (raw === null || !Number.isInteger(g) || g < 0 || g >= topic.groups.length) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync from the URL once after mount (the page is static)
    setSel({ kind: "group", g });
    setPrismStep(g);
    const frame = requestAnimationFrame(() => document.getElementById("sides-title")?.scrollIntoView({ block: "start" }));
    return () => cancelAnimationFrame(frame);
  }, [topic.groups.length]);

  const [role, setRole] = useState<string | null>(null);
  const [storedStand] = useStored(standKey(topic.slug));
  const mine = parseStand(storedStand, topic.groups.length)?.g ?? null;

  const answers = useMemo(() => generateAnswers(topic, count), [topic, count]);
  const stats = useMemo(() => answerStats(topic, answers), [topic, answers]);
  // "Who says what" filter: every view, the card and the panel show only this kind of person.
  const shown = useMemo(() => (role ? answers.filter((a) => a.role === role) : answers), [answers, role]);
  const shownStats = useMemo(() => (role ? answerStats(topic, shown) : stats), [topic, shown, role, stats]);
  const groupAnswers = useMemo(() => topic.groups.map((_, g) => shown.filter((a) => a.group === g)), [topic, shown]);
  const who = role ? rolePlural(role) : null;

  const pickRole = (r: string | null) => {
    setRole(r);
    setSel({ kind: "none" });
  };
  // Turn the prism (the shortest way round) to group g, open it, and bring the views into sight.
  const showSide = (g: number) => {
    const n = topic.groups.length;
    setPrismStep((s) => {
      const d = ((((g - s) % n) + n) % n);
      return s + (d > n / 2 ? d - n : d);
    });
    if (view === "maze") setView("prism");
    openGroup(g);
    document.getElementById("sides-title")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const openGroup = (g: number) => {
    setSel({ kind: "group", g });
    setListLimit(100);
  };

  return (
    <>
      <WhereYouStand topic={topic} stats={stats} onSeeSide={showSide} />

      {/* Size switch + headline numbers */}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "16px 28px", marginTop: 36 }}>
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
        <TestDataControl
          count={count}
          setCount={(n) => {
            setCount(n);
            setSel({ kind: "none" });
          }}
        />
      </div>

      {who && (
        <p
          role="status"
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: "8px 14px",
            margin: "20px 0 0",
            padding: "10px 16px",
            border: "1px solid var(--accent)",
            borderRadius: 999,
            width: "fit-content",
            maxWidth: "100%",
            fontSize: 16,
          }}
        >
          <span>
            Showing only <strong>{who}</strong> · {fmt(shownStats.total)} answers
          </span>
          <button type="button" onClick={() => pickRole(null)} style={{ font: "inherit", fontWeight: 700, fontSize: 15, color: "var(--accent-text)", background: "none", border: 0, padding: 0, cursor: "pointer" }}>
            Show everyone ✕
          </button>
        </p>
      )}

      <HardTruthCard
        topic={topic}
        stats={shownStats}
        who={who}
        onShow={() => {
          setView("maze");
          setShowTruth(true);
          document.getElementById("sides-title")?.scrollIntoView({ behavior: "smooth", block: "start" });
        }}
      />

      <WhoSaysWhat topic={topic} answers={answers} role={role} setRole={pickRole} />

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
          <Explorer topic={topic} answers={shown} stats={shownStats} size={count} showTruth={showTruth} setShowTruth={setShowTruth} />
        ) : (
          <div className="sw-explore-grid">
            <div style={{ minWidth: 0 }}>
              {view === "prism" ? (
                <HexPrism topic={topic} stats={shownStats} openGroup={openGroup} step={prismStep} setStep={setPrismStep} mine={mine} />
              ) : (
                <BrainForm
                  topic={topic}
                  answers={shown}
                  stats={shownStats}
                  mine={mine}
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
                {sel.kind === "answer" ? `Answer ${shown[sel.i]?.id} opened` : sel.kind === "group" ? `${topic.groups[sel.g].name} opened` : ""}
              </p>
              {sel.kind === "answer" && shown[sel.i] ? (
                <AnswerPanel
                  topic={topic}
                  answer={shown[sel.i]}
                  onTruth={false}
                  openGroup={openGroup}
                  openSource={(name) => setSel({ kind: "source", name })}
                  size={count}
                  back={() => setSel({ kind: "none" })}
                />
              ) : sel.kind === "source" ? (
                <SourcePanel
                  topic={topic}
                  name={sel.name}
                  answers={shown}
                  pickAnswer={(a) => setSel({ kind: "answer", i: shown.indexOf(a) })}
                  openGroup={openGroup}
                  back={() => setSel({ kind: "none" })}
                />
              ) : sel.kind === "group" ? (
                <GroupPanel
                  topic={topic}
                  g={sel.g}
                  stats={shownStats}
                  list={groupAnswers[sel.g]}
                  limit={listLimit}
                  more={() => setListLimit((l) => l + 200)}
                  pickAnswer={(a) => setSel({ kind: "answer", i: shown.indexOf(a) })}
                  openSource={(name) => setSel({ kind: "source", name })}
                  back={() => setSel({ kind: "none" })}
                />
              ) : (
                <OverviewPanel topic={topic} stats={shownStats} openGroup={openGroup} />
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

/**
 * "Test data" button with a small panel: explains that the answers are
 * generated, and holds the 100 / 1,000 / 10,000 switch for trying the page
 * at different sizes. Goes away once real answers exist.
 */
function TestDataControl({ count, setCount }: { count: AnswerCount; setCount: (n: AnswerCount) => void }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={wrapRef} style={{ position: "relative" }}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 8,
          font: "inherit",
          fontSize: 13,
          fontWeight: 700,
          letterSpacing: ".12em",
          textTransform: "uppercase",
          color: "var(--warn)",
          background: "transparent",
          border: "1px dashed var(--warn)",
          borderRadius: 999,
          padding: "7px 14px",
          cursor: "pointer",
        }}
      >
        Test data · {fmt(count)}
        <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" style={{ transform: open ? "rotate(180deg)" : undefined }}>
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      {open && (
        <div
          id={id}
          role="group"
          aria-label="Test data settings"
          style={{
            position: "absolute",
            zIndex: 20,
            right: 0,
            top: "calc(100% + 8px)",
            width: "min(340px, calc(100vw - 32px))",
            padding: 18,
            background: "var(--surface)",
            border: "1px solid rgb(var(--fg-rgb) / .2)",
            borderRadius: 18,
            boxShadow: "0 20px 50px rgba(0,0,0,.35)",
          }}
        >
          <p style={{ margin: 0, fontSize: 15, color: "var(--fg2)" }}>
            These answers are generated for testing, not written by real people. Real answers arrive with the
            database.
          </p>
          <p style={{ ...eyebrow, fontSize: 12, margin: "14px 0 8px" }}>Try the page with</p>
          <div role="radiogroup" aria-label="Number of test answers" style={segWrap}>
            {ANSWER_COUNTS.map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={count === n}
                onClick={() => n !== count && setCount(n)}
                style={segBtn(count === n)}
              >
                {fmt(n)}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function HardTruthCard({
  topic,
  stats,
  who,
  onShow,
}: {
  topic: TopicData;
  stats: AnswerStats;
  /** Plural name of the kind of person the page is filtered to, if any. */
  who: string | null;
  onShow: () => void;
}) {
  const rows = [
    { term: "Key 0", detail: `“${topic.key0.word}” · in ${stats.key0Sides} of ${topic.groups.length} sides` },
    { term: "Key 1", detail: `“${topic.key1.word}” · in ${stats.key1Sides} ${stats.key1Sides === 1 ? "side" : "sides"}` },
    { term: "Disagreement", detail: topic.disagreement },
  ];
  return (
    <div
      id="hard-truth"
      role="region"
      aria-labelledby="ht-label"
      style={{
        scrollMarginTop: 24,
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
          Based on {fmt(stats.total)} answers{who ? ` from ${who}` : ""} · {stats.agreePct}% agree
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
