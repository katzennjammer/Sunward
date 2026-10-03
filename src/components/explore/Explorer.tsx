"use client";

import dynamic from "next/dynamic";
import {
  useCallback,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import {
  ANSWER_COUNTS,
  CLAIM_LABELS,
  answerStats,
  generateAnswers,
  seededRandom,
  type AnswerCount,
  type ExploreTopic,
} from "@/data/fitness";
import { buildLayout, type ShapeKind } from "@/lib/maze";
import { HEADER_SERIF, eyebrow } from "@/lib/styles";
import { useTheme } from "@/lib/theme";
import { ClaimBadge, ClaimLegend } from "./claims";
import type { FaceInfo, SceneApi } from "./ExploreScene";

const ExploreScene = dynamic(() => import("./ExploreScene"), {
  ssr: false,
  loading: () => (
    <p style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", margin: 0, color: "var(--fg3)" }}>
      Loading the 3D view…
    </p>
  ),
});

/* ---------------------------------------------------------------- styles */

const fmt = (n: number) => n.toLocaleString("en-US");

const srOnly: CSSProperties = {
  position: "absolute",
  width: 1,
  height: 1,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
};

const segWrap: CSSProperties = {
  display: "inline-flex",
  flexWrap: "wrap",
  padding: 4,
  gap: 2,
  border: "1px solid rgb(var(--fg-rgb) / .3)",
  borderRadius: 999,
  maxWidth: "100%",
};
const segBtn = (on: boolean): CSSProperties => ({
  font: "inherit",
  fontSize: 16,
  fontWeight: 700,
  whiteSpace: "nowrap",
  border: 0,
  borderRadius: 999,
  padding: "9px 16px",
  cursor: "pointer",
  background: on ? "var(--accent)" : "transparent",
  color: on ? "var(--on-accent)" : "var(--fg)",
});
const pillBtn: CSSProperties = {
  font: "inherit",
  fontSize: 17,
  fontWeight: 700,
  color: "var(--fg)",
  background: "transparent",
  border: "1px solid rgb(var(--fg-rgb) / .45)",
  borderRadius: 999,
  padding: "12px 22px",
  cursor: "pointer",
};
const accentBtn: CSSProperties = { ...pillBtn, color: "var(--on-accent)", background: "var(--accent)", border: "1px solid var(--accent)" };
const zoomBtn: CSSProperties = {
  font: "inherit",
  fontSize: 24,
  lineHeight: 1,
  width: 44,
  height: 44,
  color: "var(--fg)",
  background: "var(--control-bg)",
  border: "1px solid rgb(var(--fg-rgb) / .35)",
  borderRadius: "50%",
  cursor: "pointer",
};
const linkBtn: CSSProperties = {
  font: "inherit",
  fontSize: 16,
  fontWeight: 700,
  color: "var(--accent-text)",
  background: "none",
  border: 0,
  padding: 0,
  cursor: "pointer",
};
const panelH3: CSSProperties = {
  margin: 0,
  fontFamily: HEADER_SERIF,
  fontWeight: 400,
  fontSize: "clamp(28px,3vw,34px)",
  lineHeight: 1.1,
  color: "var(--fg)",
};

/* -------------------------------------------------------------- helpers */

const motionQuery = "(prefers-reduced-motion: reduce)";
function useReducedMotion() {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(motionQuery);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia(motionQuery).matches,
    () => false,
  );
}

type Selection = { kind: "none" } | { kind: "group"; g: number } | { kind: "answer"; i: number };

export function TestDataBadge() {
  return (
    <span
      style={{
        display: "inline-block",
        fontSize: 13,
        fontWeight: 700,
        letterSpacing: ".12em",
        textTransform: "uppercase",
        color: "var(--warn)",
        border: "1px dashed rgba(242,177,52,.8)",
        borderRadius: 999,
        padding: "4px 11px",
        whiteSpace: "nowrap",
      }}
    >
      Test data
    </span>
  );
}

/* --------------------------------------------------------------- explorer */

/** "Explore answers in 3D": hard truth with agreement meter, the 3D shape, and a details panel. */
export function Explorer({ topic }: { topic: ExploreTopic }) {
  const [count, setCount] = useState<AnswerCount>(1000);
  const [shape, setShape] = useState<ShapeKind>("prism");
  const [showTruth, setShowTruth] = useState(false);
  const [sel, setSel] = useState<Selection>({ kind: "none" });
  const [hovered, setHovered] = useState(-1);
  const [front, setFront] = useState(0);
  const [listLimit, setListLimit] = useState(100);
  const reducedMotion = useReducedMotion();
  const theme = useTheme();

  const apiRef = useRef<SceneApi | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);

  const answers = useMemo(() => generateAnswers(topic, count), [topic, count]);
  const key0 = useMemo(() => Uint8Array.from(answers, (a) => (a.key0 ? 1 : 0)), [answers]);
  const stats = useMemo(() => answerStats(topic, answers), [topic, answers]);
  const layout = useMemo(
    () =>
      buildLayout(
        shape,
        answers.map((a) => a.group),
        answers.map((a) => a.key0),
        seededRandom(count * 31 + (shape === "cube" ? 7 : 0)),
      ),
    [shape, answers, count],
  );
  const faces = useMemo<FaceInfo[]>(
    () =>
      topic.groups.map((g, i) => ({
        name: g.name,
        claim: g.claim,
        claimLabel: CLAIM_LABELS[g.claim].label,
        count: stats.perGroup[i].count,
        pct: stats.perGroup[i].pct,
      })),
    [topic, stats],
  );
  const groupAnswers = useMemo(() => topic.groups.map((_, g) => answers.filter((a) => a.group === g)), [topic, answers]);

  const selected = sel.kind === "answer" ? sel.i : -1;
  const N = topic.groups.length;

  const resetSelection = () => {
    setSel({ kind: "none" });
    setHovered(-1);
  };

  const openGroup = useCallback((g: number) => {
    setSel({ kind: "group", g });
    setListLimit(100);
  }, []);

  const goSide = (g: number) => {
    apiRef.current?.goToSide(g);
    openGroup(g);
  };
  const step = (d: number) => goSide((((front + d) % N) + N) % N);

  const onHover = useCallback((a: number, clientX: number, clientY: number) => {
    setHovered(a);
    const tip = tipRef.current;
    const stage = stageRef.current;
    if (!tip || !stage || a < 0) return;
    const r = stage.getBoundingClientRect();
    const x = clientX - r.left;
    const y = clientY - r.top;
    const w = Math.min(280, r.width - 24);
    const left = Math.max(12, Math.min(x + 16, r.width - w - 12));
    const top = y > r.height - 140 ? Math.max(12, y - 120) : y + 18;
    tip.style.transform = `translate(${left}px, ${top}px)`;
    tip.style.width = `${w}px`;
  }, []);
  const onPickAnswer = useCallback((i: number) => setSel({ kind: "answer", i }), []);
  const onPickFace = useCallback((g: number) => openGroup(g), [openGroup]);
  const onFrontFace = useCallback((g: number) => setFront(g), []);

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const api = apiRef.current;
    if (!api) return;
    const keys: Record<string, () => void> = {
      ArrowLeft: () => step(-1),
      ArrowRight: () => step(1),
      ArrowUp: () => api.nudge(-0.35, 0),
      ArrowDown: () => api.nudge(0.35, 0),
      "+": () => api.zoomBy(0.8),
      "=": () => api.zoomBy(0.8),
      "-": () => api.zoomBy(1.25),
      _: () => api.zoomBy(1.25),
      "0": () => api.reset(),
      Enter: () => openGroup(front),
      " ": () => openGroup(front),
      h: () => setShowTruth((v) => !v),
      Escape: resetSelection,
    };
    const fn = keys[e.key];
    if (fn) {
      e.preventDefault();
      fn();
    }
  };

  const hoveredAnswer = hovered >= 0 ? answers[hovered] : null;
  const live =
    sel.kind === "answer"
      ? `Answer ${answers[sel.i]?.id} selected`
      : sel.kind === "group"
        ? `${topic.groups[sel.g].name} opened`
        : "";

  return (
    <section aria-labelledby="explore-title" style={{ padding: "8px 0 100px" }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px 16px", marginBottom: 14 }}>
        <p style={{ ...eyebrow, margin: 0 }}>Explore answers in 3D</p>
        <TestDataBadge />
      </div>
      <h2
        id="explore-title"
        style={{
          margin: 0,
          fontFamily: HEADER_SERIF,
          fontWeight: 400,
          fontSize: "clamp(36px,4.2vw,60px)",
          lineHeight: 1.02,
          color: "var(--fg)",
          textWrap: "balance",
        }}
      >
        Every answer, on every side
      </h2>
      <p style={{ margin: "14px 0 0", maxWidth: 720, fontSize: 18, color: "var(--fg2)" }}>
        Each side of the shape is one group of similar answers. Each short line on a side is one person&apos;s
        answer. The red line is the hard truth: it runs across every side, through answers that share it. These
        answers are generated test data, not real people.
      </p>

      <HardTruthCard topic={topic} stats={stats} showTruth={showTruth} setShowTruth={setShowTruth} />

      {/* Controls */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: "14px 22px",
          margin: "32px 0 18px",
        }}
      >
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
                resetSelection();
              }}
              style={segBtn(count === n)}
            >
              {fmt(n)}
            </button>
          ))}
        </div>
        <div role="radiogroup" aria-label="Shape" style={segWrap}>
          {(
            [
              ["prism", "Hexagonal prism"],
              ["cube", "Cube"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={shape === k}
              onClick={() => {
                if (k === shape) return;
                setShape(k);
                setFront(0);
                if (sel.kind === "answer") setSel({ kind: "none" });
                setHovered(-1);
              }}
              style={segBtn(shape === k)}
            >
              {label}
            </button>
          ))}
        </div>
        <TruthToggle on={showTruth} set={setShowTruth} />
      </div>

      <div className="sw-explore-grid">
        <div style={{ minWidth: 0 }}>
          <div
            ref={stageRef}
            tabIndex={0}
            role="group"
            aria-roledescription="3D view"
            aria-label={`${topic.title} in 3D, ${fmt(count)} answers. Drag in any direction to turn, scroll or pinch to zoom. Keys: left and right arrows change side, up and down tilt, plus and minus zoom, 0 resets, Enter opens the side's group, H shows the hard truth.`}
            onKeyDown={onKey}
            style={{
              position: "relative",
              height: "clamp(380px, 64vh, 660px)",
              borderRadius: 28,
              overflow: "hidden",
              border: "1px solid rgb(var(--fg-rgb) / .18)",
              background: "var(--stage)",
            }}
          >
            <ExploreScene
              layout={layout}
              topicTitle={topic.title}
              faces={faces}
              key0={key0}
              showTruth={showTruth}
              hovered={hovered}
              selected={selected}
              reducedMotion={reducedMotion}
              theme={theme}
              apiRef={apiRef}
              onHover={onHover}
              onPickAnswer={onPickAnswer}
              onPickFace={onPickFace}
              onFrontFace={onFrontFace}
            />

            {/* Hover tooltip, positioned from onHover */}
            <div
              ref={tipRef}
              aria-hidden="true"
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                pointerEvents: "none",
                visibility: hoveredAnswer ? "visible" : "hidden",
                background: "var(--inv-bg)",
                color: "var(--inv-fg)",
                borderRadius: 14,
                padding: "10px 14px",
                fontSize: 15,
                lineHeight: 1.4,
                boxShadow: "0 12px 30px rgba(0,0,0,.4)",
                zIndex: 2,
              }}
            >
              {hoveredAnswer && (
                <>
                  <span style={{ display: "block", fontWeight: 700, fontSize: 12, letterSpacing: ".1em", color: "var(--inv-muted)" }}>
                    {topic.groups[hoveredAnswer.group].name.toUpperCase()}
                    {hoveredAnswer.key0 ? " · KEY 0" : ""}
                  </span>
                  {hoveredAnswer.text}
                </>
              )}
            </div>

            <div style={{ position: "absolute", top: 14, right: 14, display: "grid", gap: 8, zIndex: 1 }}>
              <button type="button" aria-label="Zoom in" style={zoomBtn} onClick={() => apiRef.current?.zoomBy(0.8)}>
                +
              </button>
              <button type="button" aria-label="Zoom out" style={zoomBtn} onClick={() => apiRef.current?.zoomBy(1.25)}>
                −
              </button>
              <button
                type="button"
                aria-label="Reset view"
                title="Reset view"
                style={{ ...zoomBtn, fontSize: 18 }}
                onClick={() => apiRef.current?.reset()}
              >
                ⟲
              </button>
            </div>
            <p
              style={{
                position: "absolute",
                left: 14,
                bottom: 12,
                right: 70,
                margin: 0,
                fontSize: 14,
                color: "var(--fg4)",
                pointerEvents: "none",
              }}
            >
              Drag any way to turn · scroll or pinch to zoom · tap a line for one answer, or a side&apos;s title for
              the whole group
            </p>
          </div>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "center",
              alignItems: "center",
              gap: "12px 20px",
              marginTop: 18,
            }}
          >
            <button type="button" onClick={() => step(-1)} className="hv-outline" style={pillBtn}>
              ← Previous side
            </button>
            <div aria-live="polite" style={{ fontSize: 17, color: "var(--fg2)", textAlign: "center", minWidth: 0 }}>
              Side {front + 1} of {N} · {topic.groups[front].name}
            </div>
            <button type="button" onClick={() => step(1)} className="hv-accent-bg" style={accentBtn}>
              Next side →
            </button>
          </div>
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
            {live}
          </p>
          {sel.kind === "answer" && answers[sel.i] ? (
            <AnswerPanel
              topic={topic}
              answer={answers[sel.i]}
              onTruth={layout.onTruth.has(sel.i)}
              openGroup={(g) => goSide(g)}
              back={resetSelection}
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
              back={resetSelection}
            />
          ) : (
            <OverviewPanel topic={topic} stats={stats} openGroup={goSide} />
          )}
        </aside>
      </div>

      {/* Legend */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,300px),1fr))",
          gap: "24px 48px",
          marginTop: 32,
          padding: "24px clamp(18px,2.4vw,28px)",
          border: "1px solid rgb(var(--fg-rgb) / .18)",
          borderRadius: 24,
        }}
      >
        <div>
          <p style={{ ...eyebrow, fontSize: 13, margin: "0 0 14px" }}>What the labels mean</p>
          <ClaimLegend />
        </div>
        <div>
          <p style={{ ...eyebrow, fontSize: 13, margin: "0 0 14px" }}>What the lines mean</p>
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 10, fontSize: 16, color: "var(--fg2)" }}>
            <LineKey color="var(--maze-line)" label="One person's answer" />
            <LineKey color="#ff2d1f" thick label="The hard truth, running across every side" />
            <LineKey color="var(--key0)" label={`An answer that mentions ${topic.key0.word} (with “Show the hard truth” on)`} />
            <LineKey color="var(--maze-hover)" label="The answer under your pointer" />
          </ul>
        </div>
      </div>
    </section>
  );
}

/* ----------------------------------------------------------- sub-parts */

function LineKey({ color, label, thick }: { color: string; label: string; thick?: boolean }) {
  return (
    <li style={{ display: "flex", alignItems: "center", gap: 12 }}>
      <span
        aria-hidden="true"
        style={{ flex: "none", width: 30, height: thick ? 5 : 3, background: color, borderRadius: 2 }}
      />
      {label}
    </li>
  );
}

function TruthToggle({ on, set }: { on: boolean; set: (fn: (v: boolean) => boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => set((v) => !v)}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 12,
        font: "inherit",
        fontSize: 16,
        fontWeight: 700,
        color: "var(--fg)",
        background: on ? "rgba(224,57,43,.18)" : "transparent",
        border: `1px solid ${on ? "#e0392b" : "rgb(var(--fg-rgb) / .3)"}`,
        borderRadius: 999,
        padding: "8px 16px 8px 10px",
        cursor: "pointer",
      }}
    >
      <span
        aria-hidden="true"
        style={{
          position: "relative",
          width: 40,
          height: 24,
          borderRadius: 999,
          background: on ? "#e0392b" : "rgb(var(--fg-rgb) / .25)",
          transition: "background .2s",
          flex: "none",
        }}
      >
        <span
          style={{
            position: "absolute",
            top: 3,
            left: on ? 19 : 3,
            width: 18,
            height: 18,
            borderRadius: "50%",
            background: "#f3eee2",
            transition: "left .2s",
          }}
        />
      </span>
      Show the hard truth
    </button>
  );
}

function HardTruthCard({
  topic,
  stats,
  showTruth,
  setShowTruth,
}: {
  topic: ExploreTopic;
  stats: ReturnType<typeof answerStats>;
  showTruth: boolean;
  setShowTruth: (fn: (v: boolean) => boolean) => void;
}) {
  return (
    <div
      role="region"
      aria-labelledby="explore-ht"
      style={{
        marginTop: 28,
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,320px),1fr))",
        gap: "24px 44px",
        alignItems: "center",
        padding: "clamp(22px,3.4vw,40px)",
        background: "var(--inv-bg)",
        color: "var(--inv-fg)",
        borderRadius: 28,
      }}
    >
      <div style={{ minWidth: 0 }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, marginBottom: 14 }}>
          <p
            id="explore-ht"
            style={{ margin: 0, fontSize: 14, fontWeight: 700, letterSpacing: ".16em", textTransform: "uppercase", color: "var(--inv-accent)" }}
          >
            The hard truth · key 0
          </p>
          <ClaimBadge kind={topic.hardTruth.claim} />
        </div>
        <p
          style={{
            margin: 0,
            fontFamily: HEADER_SERIF,
            fontSize: "clamp(24px,2.6vw,34px)",
            lineHeight: 1.2,
            textWrap: "pretty",
          }}
        >
          {topic.hardTruth.text}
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
        <button
          type="button"
          aria-pressed={showTruth}
          onClick={() => setShowTruth((v) => !v)}
          style={{
            marginTop: 16,
            font: "inherit",
            fontSize: 16,
            fontWeight: 700,
            color: showTruth ? "var(--inv-bg)" : "var(--inv-fg)",
            background: showTruth ? "var(--inv-fg)" : "transparent",
            border: "1px solid var(--inv-fg)",
            borderRadius: 999,
            padding: "10px 18px",
            cursor: "pointer",
          }}
        >
          {showTruth ? "Hide the hard truth" : "Show the hard truth in 3D"}
        </button>
      </div>
    </div>
  );
}

function OverviewPanel({
  topic,
  stats,
  openGroup,
}: {
  topic: ExploreTopic;
  stats: ReturnType<typeof answerStats>;
  openGroup: (g: number) => void;
}) {
  return (
    <>
      <h3 style={panelH3}>The {topic.groups.length} groups</h3>
      <p style={{ margin: "8px 0 16px", fontSize: 16, color: "var(--fg3)" }}>
        Pick a group, or tap a line on the shape to read one answer.
      </p>
      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
        {topic.groups.map((g, i) => (
          <li key={g.name}>
            <button
              type="button"
              onClick={() => openGroup(i)}
              className="hv-outline"
              style={{
                width: "100%",
                display: "grid",
                gridTemplateColumns: "auto minmax(0,1fr)",
                gap: "4px 12px",
                textAlign: "left",
                font: "inherit",
                color: "var(--fg)",
                background: "rgb(var(--fg-rgb) / .04)",
                border: "1px solid rgb(var(--fg-rgb) / .2)",
                borderRadius: 16,
                padding: "12px 14px",
                cursor: "pointer",
              }}
            >
              <span style={{ fontFamily: HEADER_SERIF, fontSize: 22, color: "var(--accent-text)", lineHeight: 1.1 }}>
                {String(i + 1).padStart(2, "0")}
              </span>
              <span style={{ fontSize: 18, fontWeight: 700, lineHeight: 1.25 }}>{g.name}</span>
              <span />
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px 10px", fontSize: 15, color: "var(--fg3)" }}>
                <ClaimBadge kind={g.claim} style={{ fontSize: 11, padding: "3px 8px" }} />
                {fmt(stats.perGroup[i].count)} people · {Math.round(stats.perGroup[i].pct)}%
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

function GroupPanel({
  topic,
  g,
  stats,
  list,
  limit,
  more,
  pickAnswer,
  back,
}: {
  topic: ExploreTopic;
  g: number;
  stats: ReturnType<typeof answerStats>;
  list: { id: number; text: string; key0: boolean }[];
  limit: number;
  more: () => void;
  pickAnswer: (i: number) => void;
  back: () => void;
}) {
  const grp = topic.groups[g];
  const s = stats.perGroup[g];
  return (
    <>
      <button type="button" onClick={back} style={linkBtn}>
        ← All groups
      </button>
      <p style={{ ...eyebrow, fontSize: 13, margin: "16px 0 6px" }}>
        Group {String(g + 1).padStart(2, "0")} of {topic.groups.length}
      </p>
      <h3 style={panelH3}>{grp.name}</h3>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, marginTop: 12 }}>
        <ClaimBadge kind={grp.claim} />
      </div>
      <p style={{ margin: "8px 0 0", fontSize: 15, color: "var(--fg3)" }}>{grp.claimNote}</p>
      <p style={{ margin: "16px 0 0", fontSize: 20 }}>
        <strong style={{ fontFamily: HEADER_SERIF, fontWeight: 400, fontSize: 30, color: "var(--accent-text)" }}>{fmt(s.count)}</strong>{" "}
        people say this · {s.pct.toFixed(1)}%
      </p>
      <p style={{ margin: "12px 0 0", fontSize: 17, color: "var(--fg2)" }}>{grp.summary}</p>
      <ul aria-label="Keywords" style={{ listStyle: "none", margin: "14px 0 0", padding: 0, display: "flex", flexWrap: "wrap", gap: 8 }}>
        {grp.keywords.map((k) => (
          <li
            key={k}
            style={{ fontSize: 15, border: "1px solid rgb(var(--fg-rgb) / .35)", borderRadius: 999, padding: "3px 12px" }}
          >
            {k}
          </li>
        ))}
      </ul>
      <p style={{ margin: "14px 0 0", fontSize: 15, color: "var(--fg3)" }}>
        {fmt(s.key0)} of them ({s.count ? Math.round((s.key0 / s.count) * 100) : 0}%) mention {topic.key0.word}.
      </p>
      <p style={{ ...eyebrow, fontSize: 13, margin: "20px 0 8px" }}>Answers</p>
      <ul
        tabIndex={0}
        aria-label={`Answers in ${grp.name}`}
        style={{
          listStyle: "none",
          margin: 0,
          padding: 0,
          maxHeight: 340,
          overflowY: "auto",
          borderTop: "1px solid rgb(var(--fg-rgb) / .18)",
          overscrollBehavior: "contain",
        }}
      >
        {list.slice(0, limit).map((a) => (
          <li key={a.id}>
            <button
              type="button"
              onClick={() => pickAnswer(a.id - 1)}
              className="hv-color"
              style={{
                display: "block",
                width: "100%",
                textAlign: "left",
                font: "inherit",
                fontSize: 15,
                lineHeight: 1.45,
                color: "var(--fg2)",
                background: "none",
                border: 0,
                borderBottom: "1px solid rgb(var(--fg-rgb) / .12)",
                padding: "10px 4px",
                cursor: "pointer",
              }}
            >
              {a.key0 && (
                <span aria-label="mentions key 0" style={{ color: "var(--key0)", fontWeight: 700 }}>
                  ●{" "}
                </span>
              )}
              {a.text}
            </button>
          </li>
        ))}
      </ul>
      {list.length > limit && (
        <button type="button" onClick={more} style={{ ...linkBtn, marginTop: 12 }}>
          Show more ({fmt(list.length - limit)} left)
        </button>
      )}
    </>
  );
}

function AnswerPanel({
  topic,
  answer,
  onTruth,
  openGroup,
  back,
}: {
  topic: ExploreTopic;
  answer: { id: number; group: number; text: string; key0: boolean };
  onTruth: boolean;
  openGroup: (g: number) => void;
  back: () => void;
}) {
  const grp = topic.groups[answer.group];
  return (
    <>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 10 }}>
        <button type="button" onClick={back} style={linkBtn}>
          ← All groups
        </button>
        <TestDataBadge />
      </div>
      <p style={{ ...eyebrow, fontSize: 13, margin: "16px 0 10px" }}>Answer #{fmt(answer.id)}</p>
      <blockquote
        style={{
          margin: 0,
          fontFamily: HEADER_SERIF,
          fontSize: "clamp(24px,2.4vw,30px)",
          lineHeight: 1.25,
          color: "var(--fg)",
        }}
      >
        “{answer.text}”
      </blockquote>
      <dl style={{ margin: "20px 0 0", display: "grid", gap: 0, fontSize: 16 }}>
        <div style={{ padding: "12px 0", borderTop: "1px solid rgb(var(--fg-rgb) / .18)" }}>
          <dt style={{ ...eyebrow, fontSize: 12 }}>Group</dt>
          <dd style={{ margin: "4px 0 0" }}>
            <button type="button" onClick={() => openGroup(answer.group)} style={{ ...linkBtn, fontSize: 18, textAlign: "left" }}>
              {grp.name} →
            </button>
            <div style={{ marginTop: 6 }}>
              <ClaimBadge kind={grp.claim} style={{ fontSize: 11, padding: "3px 8px" }} />
            </div>
          </dd>
        </div>
        <div style={{ padding: "12px 0", borderTop: "1px solid rgb(var(--fg-rgb) / .18)" }}>
          <dt style={{ ...eyebrow, fontSize: 12 }}>Mentions key 0 ({topic.key0.word})</dt>
          <dd style={{ margin: "4px 0 0", fontSize: 18, fontWeight: 700, color: answer.key0 ? "var(--key0)" : "var(--fg3)" }}>
            {answer.key0 ? "Yes" : "No"}
          </dd>
        </div>
        {onTruth && (
          <div style={{ padding: "12px 0", borderTop: "1px solid rgb(var(--fg-rgb) / .18)", color: "var(--fg2)" }}>
            <dt style={srOnly}>Hard truth</dt>
            <dd style={{ margin: 0 }}>The red hard-truth line passes through this answer.</dd>
          </div>
        )}
      </dl>
    </>
  );
}
