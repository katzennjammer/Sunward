"use client";

import dynamic from "next/dynamic";
import { useCallback, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { seededRandom, type AnswerStats } from "@/data/topics/answers";
import { CLAIM_LABELS, type Answer, type TopicData } from "@/data/topics/types";
import { buildLayout, type ShapeKind } from "@/lib/maze";
import { eyebrow } from "@/lib/styles";
import { useTheme } from "@/lib/theme";
import type { FaceInfo, SceneApi } from "./ExploreScene";
import {
  AnswerPanel,
  GroupPanel,
  LineKey,
  OverviewPanel,
  SourcePanel,
  TruthToggle,
  accentBtn,
  fmt,
  pillBtn,
  segBtn,
  segWrap,
  srOnly,
  useReducedMotion,
  zoomBtn,
  type Selection,
} from "./panels";

const ExploreScene = dynamic(() => import("./ExploreScene"), {
  ssr: false,
  loading: () => (
    <p style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", margin: 0, color: "var(--fg3)" }}>
      Loading the 3D view…
    </p>
  ),
});

/* --------------------------------------------------------------- explorer */

/** 3D maze view of a topic's answers: the shape, its controls and a details panel. */
export function Explorer({
  topic,
  answers,
  stats,
  size,
  showTruth,
  setShowTruth,
}: {
  topic: TopicData;
  answers: Answer[];
  stats: AnswerStats;
  /** Size of the test set (100 / 1,000 / 10,000), for profile links. */
  size: number;
  showTruth: boolean;
  setShowTruth: (fn: (v: boolean) => boolean) => void;
}) {
  const count = answers.length;
  const [shape, setShape] = useState<ShapeKind>("prism");
  const [sel, setSel] = useState<Selection>({ kind: "none" });
  const [hovered, setHovered] = useState(-1);
  const [front, setFront] = useState(0);
  const [listLimit, setListLimit] = useState(100);
  // A new data size means new answers: clear the selection (React's "adjust state on prop change" pattern).
  const [prevAnswers, setPrevAnswers] = useState(answers);
  if (prevAnswers !== answers) {
    setPrevAnswers(answers);
    setSel({ kind: "none" });
    setHovered(-1);
  }
  const reducedMotion = useReducedMotion();
  const theme = useTheme();

  const apiRef = useRef<SceneApi | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);

  const key0 = useMemo(() => Uint8Array.from(answers, (a) => (a.key0 ? 1 : 0)), [answers]);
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
    <div>
      <p style={{ margin: "0 0 4px", maxWidth: 760, fontSize: 17, color: "var(--fg2)" }}>
        Each side of the shape is one group. Each short line on a side is one person&apos;s answer. The red line is the
        hard truth: it runs across every side, through answers that share it.
      </p>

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
              openSource={(name) => setSel({ kind: "source", name })}
              size={size}
              back={resetSelection}
            />
          ) : sel.kind === "source" ? (
            <SourcePanel
              topic={topic}
              name={sel.name}
              answers={answers}
              pickAnswer={(a) => setSel({ kind: "answer", i: answers.indexOf(a) })}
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
              pickAnswer={(a) => setSel({ kind: "answer", i: answers.indexOf(a) })}
              openSource={(name) => setSel({ kind: "source", name })}
              back={resetSelection}
            />
          ) : (
            <OverviewPanel topic={topic} stats={stats} openGroup={goSide} />
          )}
        </aside>
      </div>

      {/* Line legend (the claim-label legend sits under all views) */}
      <div
        style={{
          marginTop: 24,
          padding: "20px clamp(18px,2.4vw,28px)",
          border: "1px solid rgb(var(--fg-rgb) / .18)",
          borderRadius: 24,
        }}
      >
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
    </div>
  );
}

