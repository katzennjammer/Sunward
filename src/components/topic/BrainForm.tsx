"use client";

/* eslint-disable @next/next/no-img-element -- plain <img> keeps the design's exact sizing */

import { useEffect, useMemo, useRef, useState } from "react";
import { key0Regex, key1Regex, markFirst, type AnswerStats } from "@/data/topics/stats";
import type { Answer, TopicData } from "@/data/topics/types";
import { fmt } from "@/components/explore/panels";
import { Marked } from "@/lib/marked";
import { SERIF, markStyle } from "@/lib/styles";
import { useTheme } from "@/lib/theme";

const sideMark = markStyle(5, 5, true);
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

/** Where each group's card sits, in % of the stage. */
const nodePos = (n: number) =>
  Array.from({ length: n }, (_, i) => {
    const a = ((i * 360) / n - 90) * (Math.PI / 180);
    return { x: 50 + 39 * Math.cos(a), y: 50 + 42 * Math.sin(a) };
  });

type Cloud = { idx: Int32Array; xs: Float32Array; ys: Float32Array; cx: number; cy: number; R: number; dot: number };

/** Closed card size and how far its centre is kept from the stage edges (matches the card styles below). */
const cardBox = (compact: boolean) =>
  compact ? { hw: 66, hh: 40, mx: 70, my: 36 } : { hw: 105, hh: 64, mx: 110, my: 55 };
/** Key 0 circle diameter, and the radius the clouds keep clear of (circle plus its glow). */
const centerSize = (compact: boolean) => (compact ? 128 : 150);
const centerClear = (compact: boolean) => centerSize(compact) / 2 + 16;

/** Distance from (cx, cy) along unit (ux, uy) to the edge of the box centred at (bx, by). */
function rayToBox(cx: number, cy: number, ux: number, uy: number, bx: number, by: number, hw: number, hh: number) {
  let tEnter = -Infinity;
  for (const [c, u, b, h] of [
    [cx, ux, bx, hw],
    [cy, uy, by, hh],
  ]) {
    if (Math.abs(u) < 1e-9) continue;
    const t1 = (b - h - c) / u;
    const t2 = (b + h - c) / u;
    tEnter = Math.max(tEnter, Math.min(t1, t2));
  }
  return tEnter;
}

/**
 * One dot per answer, packed in a sunflower pattern in the free space between
 * the key 0 circle and the group's card, so no card hides the crowd. Key 0
 * answers form the core.
 */
function buildClouds(answers: Answer[], groups: number, w: number, h: number, compact: boolean): Cloud[] {
  const pos = nodePos(groups);
  const box = cardBox(compact);
  const members: number[][] = Array.from({ length: groups }, () => []);
  answers.forEach((a, i) => members[a.group].push(i));
  const maxR = 0.16 * Math.min(w, h);
  const CENTER_R = centerClear(compact);
  // One scale for every cloud (area ∝ answers): the biggest group gets maxR, the rest stay in proportion.
  const biggest = Math.max(1, ...members.map((m) => m.length));
  const k = Math.min(4, maxR / Math.sqrt(biggest));
  const cxs = w / 2;
  const cys = h / 2;
  return members.map((list, g) => {
    list.sort((a, b) => Number(answers[b].key0) - Number(answers[a].key0));
    const n = list.length;
    // Card centre, clamped like the card itself.
    const bx = Math.min(Math.max((pos[g].x / 100) * w, box.mx), w - box.mx);
    const by = Math.min(Math.max((pos[g].y / 100) * h, box.my), h - box.my);
    const len = Math.hypot(bx - cxs, by - cys) || 1;
    const ux = (bx - cxs) / len;
    const uy = (by - cys) / len;
    const toCard = rayToBox(cxs, cys, ux, uy, bx, by, box.hw + 6, box.hh + 6);
    const gap = Math.max(16, toCard - CENTER_R);
    // Size the cloud by group size (area ∝ answers). Where the gap along the spoke is short, stretch it
    // sideways into an oval instead of shrinking it, so every group keeps its true size.
    const Rt = Math.max(8, k * Math.sqrt(n));
    const a = Math.min(Rt, gap / 2); // half-length along the spoke
    const b = Math.min(maxR * 0.85, (Rt * Rt) / a); // half-width across it
    const mid = CENTER_R + gap / 2;
    const cx = cxs + ux * mid;
    const cy = cys + uy * mid;
    const dot = Math.max(0.7, Math.min(3.6, (Math.sqrt(a * b) / Math.sqrt(Math.max(1, n))) * 0.46));
    const xs = new Float32Array(n);
    const ys = new Float32Array(n);
    for (let k = 0; k < n; k++) {
      const rr = Math.sqrt((k + 0.5) / n);
      const along = a * rr * Math.cos(k * GOLDEN);
      const across = b * rr * Math.sin(k * GOLDEN);
      xs[k] = cx + ux * along - uy * across;
      ys[k] = cy + uy * along + ux * across;
    }
    return { idx: Int32Array.from(list), xs, ys, cx, cy, R: Math.max(a, b), dot };
  });
}

/**
 * Brain Form: the hard truth's key word in the centre, the six sides around
 * it, and between them a cloud with one dot per real answer, so the crowd
 * behind each side is visible at any size. Hover a dot to read it, click to
 * open it. Each side's card opens to its most agreed-with answer.
 */
export function BrainForm({
  topic,
  answers,
  stats,
  top,
  openGroup,
  pickAnswer,
  mine = null,
}: {
  topic: TopicData;
  answers: Answer[];
  stats: AnswerStats;
  /** Each side's most agreed-with answer (or null). */
  top: (Answer | null)[];
  openGroup: (g: number) => void;
  pickAnswer: (i: number) => void;
  /** The visitor's own group from "Where do you stand?", marked "You". */
  mine?: number | null;
}) {
  const groups = topic.groups;
  const pos = nodePos(groups.length);
  const theme = useTheme();
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 900, h: 680 });
  const [open, setOpen] = useState<number | null>(null);
  const [hover, setHover] = useState<{ i: number; x: number; y: number; r: number } | null>(null);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const compact = size.w < 560;
  const clouds = useMemo(() => buildClouds(answers, groups.length, size.w, size.h, compact), [answers, groups.length, size, compact]);

  // Draw the dots (only when data, size or theme change; hover is a separate DOM ring).
  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(size.w * dpr);
    c.height = Math.round(size.h * dpr);
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size.w, size.h);
    const css = getComputedStyle(c);
    const fgRgb = css.getPropertyValue("--fg-rgb").trim().split(/\s+/).join(",");
    const key0Color = css.getPropertyValue("--accent").trim() || "#ff7a4d";
    for (const cl of clouds) {
      for (let k = 0; k < cl.idx.length; k++) {
        ctx.fillStyle = answers[cl.idx[k]].key0 ? key0Color : `rgba(${fgRgb},.42)`;
        ctx.beginPath();
        ctx.arc(cl.xs[k], cl.ys[k], cl.dot, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, [clouds, answers, size, theme]);

  const findDot = (x: number, y: number) => {
    let best: { i: number; x: number; y: number; r: number } | null = null;
    let bestD = Infinity;
    for (const cl of clouds) {
      const reach = Math.max(6, cl.dot * 2.5);
      if (Math.hypot(x - cl.cx, y - cl.cy) > cl.R + reach) continue;
      for (let k = 0; k < cl.idx.length; k++) {
        const d = Math.hypot(x - cl.xs[k], y - cl.ys[k]);
        if (d < reach && d < bestD) {
          bestD = d;
          best = { i: cl.idx[k], x: cl.xs[k], y: cl.ys[k], r: cl.dot };
        }
      }
    }
    return best;
  };

  const local = (e: React.PointerEvent) => {
    const r = stageRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  // Sides whose answers share the second key word are linked around the ring.
  const k1re = key1Regex(topic);
  const k1 = groups.flatMap((_, i) => (answers.some((a) => a.group === i && k1re.test(a.text)) ? [i] : []));
  const re = key0Regex(topic);
  const k1Links = k1.length > 1 ? k1.map((a, i) => [a, k1[(i + 1) % k1.length]] as const) : [];
  const hovered = hover ? answers[hover.i] : null;
  // Narrow screens use smaller cards so the six don't overlap (an opened card still shows everything).
  const openW = Math.min(compact ? 300 : 350, size.w - 16);

  return (
    <div
      style={{
        border: "1px solid rgb(var(--fg-rgb) / .18)",
        borderRadius: 28,
        padding: 20,
        background: "var(--sunk)",
      }}
    >
      <div style={{ display: "flex", flexWrap: "wrap", gap: "10px 24px", fontSize: 15, color: "var(--fg3)", padding: "4px 8px 0" }}>
        <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ width: 10, height: 10, borderRadius: "50%", background: "var(--accent)" }} />
          {`Mentions the hard truth “${topic.key0.word}”`}
        </span>
        <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ width: 10, height: 10, borderRadius: "50%", background: "rgb(var(--fg-rgb) / .42)" }} />
          Doesn&apos;t mention it
        </span>
        <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ width: 24, height: 0, borderTop: "2px dashed var(--fg)" }} />
          {`Shares key 1 “${topic.key1.word}”`}
        </span>
        <span>Each dot is one answer. Hover to read, click to open; click a person for their group.</span>
      </div>
      <div
        ref={stageRef}
        onPointerMove={(e) => {
          if (e.pointerType !== "mouse" || (e.target as HTMLElement).closest("button")) {
            if (hover) setHover(null);
            return;
          }
          const p = local(e);
          const d = findDot(p.x, p.y);
          if (d?.i !== hover?.i) setHover(d);
        }}
        onPointerLeave={() => setHover(null)}
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("button")) return;
          const r = stageRef.current!.getBoundingClientRect();
          const d = findDot(e.clientX - r.left, e.clientY - r.top);
          if (d) pickAnswer(d.i);
        }}
        style={{ position: "relative", height: compact ? 700 : 760, marginTop: 8, cursor: hover ? "pointer" : "default" }}
      >
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden={true}
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "visible" }}
        >
          {pos.map((p, i) => (
            <line
              key={"a" + i}
              x1={50}
              y1={50}
              x2={p.x}
              y2={p.y}
              stroke="var(--accent)"
              strokeWidth={2}
              vectorEffect="non-scaling-stroke"
              opacity={open === null || open === i ? 0.9 : 0.3}
            />
          ))}
          {k1Links.map(([a, b], i) => (
            <line
              key={"b" + i}
              x1={pos[a].x}
              y1={pos[a].y}
              x2={pos[b].x}
              y2={pos[b].y}
              style={{ stroke: "var(--fg)" }}
              strokeWidth={1.5}
              strokeDasharray="6 6"
              vectorEffect="non-scaling-stroke"
              opacity={0.55}
            />
          ))}
        </svg>
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}
        />
        {hover && (
          <span
            aria-hidden="true"
            style={{
              position: "absolute",
              left: hover.x - Math.max(5, hover.r + 3),
              top: hover.y - Math.max(5, hover.r + 3),
              width: Math.max(10, hover.r * 2 + 6),
              height: Math.max(10, hover.r * 2 + 6),
              borderRadius: "50%",
              border: "2px solid var(--maze-hover)",
              pointerEvents: "none",
            }}
          />
        )}
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            transform: "translate(-50%,-50%)",
            width: centerSize(compact),
            height: centerSize(compact),
            borderRadius: "50%",
            background: "var(--accent)",
            color: "var(--on-accent)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
            boxShadow: "0 0 0 8px rgb(255 122 77 / .15),0 0 0 16px rgb(255 122 77 / .07)",
            pointerEvents: "none",
          }}
        >
          <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: ".16em" }}>HARD TRUTH</span>
          <span style={{ fontFamily: SERIF, fontSize: (topic.key0.word.length > 10 ? 22 : 32) - (compact ? 3 : 0), lineHeight: 1.05, padding: "0 14px" }}>
            {topic.key0.word}
          </span>
          <span style={{ fontSize: 13 }}>
            {stats.enough ? `${stats.key0Sides} of ${groups.length} sides · ${stats.agreePct}%` : `${fmt(stats.key0)} ${stats.key0 === 1 ? "answer says" : "answers say"} it`}
          </span>
        </div>
        {groups.map((g, i) => {
          const isOpen = open === i;
          const box = cardBox(compact);
          const mx = isOpen ? openW / 2 + 4 : box.mx;
          const my = isOpen ? (compact ? 170 : 190) : box.my;
          const best = top[i];
          return (
            <div
              key={g.name}
              style={{
                position: "absolute",
                left: `clamp(${mx}px, ${pos[i].x}%, calc(100% - ${mx}px))`,
                top: `clamp(${my}px, ${pos[i].y}%, calc(100% - ${my}px))`,
                transform: "translate(-50%,-50%)",
                zIndex: isOpen ? 10 : 2,
                transition: "left .4s ease, top .4s ease",
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setOpen(isOpen ? null : i);
                  openGroup(i);
                }}
                aria-expanded={isOpen}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "stretch",
                  gap: compact && !isOpen ? 6 : 10,
                  textAlign: "left",
                  font: "inherit",
                  color: "var(--fg)",
                  background: "var(--surface)",
                  border: `${mine === i ? 2 : 1}px solid ${isOpen || mine === i ? "var(--accent)" : "rgb(var(--fg-rgb) / .3)"}`,
                  borderRadius: 20,
                  padding: compact && !isOpen ? "8px 10px" : "12px 14px",
                  cursor: "pointer",
                  width: isOpen ? openW : compact ? 132 : 210,
                  maxWidth: "calc(100vw - 72px)",
                  boxShadow: "0 18px 50px rgba(0,0,0,.3)",
                  transition: "width .3s ease",
                }}
              >
                <span style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  {g.img && (
                    <img
                      src={g.img}
                      alt=""
                      style={{ width: compact ? 32 : 44, height: compact ? 32 : 44, borderRadius: "50%", objectFit: "cover", objectPosition: g.pos, flex: "none" }}
                    />
                  )}
                  <span style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                    <span style={{ fontSize: compact ? 10 : 12, fontWeight: 700, letterSpacing: ".12em", textTransform: "uppercase", color: "var(--accent-text)" }}>
                      Side {i + 1}
                      {mine === i && <span style={{ marginLeft: 6, color: "var(--on-accent)", background: "var(--accent)", borderRadius: 999, padding: "1px 6px" }}>You</span>}
                    </span>
                    <span style={{ fontSize: compact ? 13 : 16, lineHeight: 1.25 }}>{g.name}</span>
                  </span>
                </span>
                <span style={{ fontSize: 14, color: "var(--fg3)", display: compact && !isOpen ? "none" : undefined }}>
                  {fmt(stats.perGroup[i].count)} {stats.perGroup[i].count === 1 ? "answer" : "answers"}
                  {stats.enough ? ` · ${Math.round(stats.perGroup[i].pct)}%` : ""}
                  {stats.perGroup[i].count ? ` · ${Math.round((stats.perGroup[i].key0 / stats.perGroup[i].count) * 100)}% say it` : ""}
                </span>
                {isOpen && (
                  <span
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 10,
                      paddingTop: 10,
                      borderTop: "1px solid rgb(var(--fg-rgb) / .18)",
                    }}
                  >
                    {best ? (
                      <>
                        <span style={{ fontSize: 19, fontWeight: 700, lineHeight: 1.3 }}>
                          <Marked text={markFirst(best.viewpoint, re)} markStyle={sideMark} />
                        </span>
                        <span style={{ fontSize: 17, lineHeight: 1.5, color: "var(--fg2)" }}>
                          <Marked text={markFirst(best.explanation, re)} markStyle={sideMark} />
                        </span>
                        <span style={{ fontSize: 14, color: "var(--fg3)" }}>
                          {best.name}
                          {best.role ? ` · ${best.role}` : ""} · {fmt(best.agree)} agree
                        </span>
                      </>
                    ) : (
                      <span style={{ fontSize: 16, lineHeight: 1.5, color: "var(--fg2)" }}>{g.summary}</span>
                    )}
                  </span>
                )}
              </button>
            </div>
          );
        })}
        {hovered && hover && (
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              left: Math.max(8, Math.min(hover.x + 14, size.w - 288)),
              top: hover.y > size.h - 150 ? hover.y - 130 : hover.y + 14,
              width: Math.min(280, size.w - 16),
              zIndex: 20,
              pointerEvents: "none",
              background: "var(--inv-bg)",
              color: "var(--inv-fg)",
              borderRadius: 14,
              padding: "10px 14px",
              fontSize: 15,
              lineHeight: 1.4,
              boxShadow: "0 12px 30px rgba(0,0,0,.4)",
            }}
          >
            <span style={{ display: "block", fontWeight: 700, fontSize: 12, letterSpacing: ".1em", color: "var(--inv-muted)" }}>
              {hovered.name.toUpperCase()}
              {hovered.role ? ` · ${hovered.role.toUpperCase()}` : ""} · {groups[hovered.group].name.toUpperCase()}
            </span>
            <strong>{hovered.viewpoint}</strong> {hovered.explanation}
          </div>
        )}
      </div>
    </div>
  );
}
