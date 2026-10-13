"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "@/components/explore/panels";
import { useTheme } from "@/lib/theme";
import type { Px } from "./TowerScene";

/**
 * One level of the tower: a side, or (truth) the hard truth at the top.
 * `value` is the short number shown next to it ("38%", "12 answers");
 * `weight` orders the sides, biggest at the bottom.
 */
export type Level = { label: string; value: string; weight: number; href: string; truth?: boolean };

// The sky (sun, light, feathers) is WebGL, so it only runs in the browser and loads after the page is on screen.
const TowerScene = dynamic(() => import("./TowerScene"), { ssr: false });

const IMG = "/assets/images/pieter-bruegel-little-tower-of-babel-rotterdam.jpg";
const IMG_SMALL = "/assets/images/pieter-bruegel-little-tower-of-babel-rotterdam-900.jpg";
const ASPECT = 1400 / 1310;

/*
 * Where the tiers are in the painting, as fractions of the cropped image,
 * bottom to top: [middle of the tier, its right edge, its left edge].
 * Measured on Bruegel's "Little" Tower of Babel (Rotterdam).
 */
const TIERS: [number, number, number][] = [
  [0.86, 0.865, 0.1],
  [0.75, 0.865, 0.12],
  [0.645, 0.845, 0.13],
  [0.55, 0.82, 0.15],
  [0.465, 0.795, 0.165],
  [0.39, 0.775, 0.18],
];
/** The unfinished red top, where the hard truth sits. */
const TOP: [number, number, number] = [0.15, 0.7, 0.27];
/** Where the sunlight lands: the very top of the tower. */
const PEAK = { x: 0.6, y: 0.04 };
const BAND = 0.045;
/** Widest label, plus the gap to the screen edge (wide screens). */
const LABEL_W = 300;

type Box = { left: number; top: number; width: number; height: number };
type Layout = { art: Box | null; scene: { w: number; h: number }; wide: boolean };

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/**
 * The hero's tower: Bruegel's "Little" Tower of Babel, fading into the black,
 * with a live sky over it. Each side of the featured question is one tier
 * (biggest group at the bottom), labelled with a line to that tier; the hard
 * truth is the top, where the sunlight lands. Tiers and labels link to that
 * side. On narrow screens the sides are a list under the painting.
 */
export function HeroTower({ levels, topicTitle }: { levels: Level[]; topicTitle: string }) {
  const still = useReducedMotion();
  const light = useTheme() === "light";
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const art = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(true);
  const [ready, setReady] = useState(false);
  const [gl, setGl] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  // Only the hard truth is labelled until the visitor points at the tower (or tabs to a label).
  const [open, setOpen] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const reveal = () => {
    clearTimeout(closeTimer.current);
    setOpen(true);
  };
  // A short delay, so moving from the tower across the gap to a label doesn't hide it.
  const conceal = () => {
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setOpen(false), 350);
  };
  useEffect(() => () => clearTimeout(closeTimer.current), []);
  const [layout, setLayout] = useState<Layout | null>(null);

  // Groups bottom to top by size, then the hard truth at the top.
  const groups = levels.map((l, i) => ({ l, i })).filter((x) => !x.l.truth);
  groups.sort((a, b) => b.l.weight - a.l.weight);
  const truthIndex = levels.findIndex((l) => l.truth);
  const tiers = groups.slice(0, TIERS.length).map((g, k) => ({ ...g, spot: TIERS[k] }));
  if (truthIndex >= 0) tiers.push({ l: levels[truthIndex], i: truthIndex, spot: TOP });

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- WebGL support can only be checked in the browser
    setGl(hasWebGL());
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      const wide = window.innerWidth >= 1000;
      if (!wide) return setLayout({ art: null, scene: { w: r.width, h: r.height }, wide });
      // Fit the painting between the hero text and the label column, bottom-aligned, at most 86% of the screen tall.
      // Its faded left edge (sky, no tower) may slide under the end of the text column.
      const main = el.closest(".sw-hero")?.querySelector(".sw-hero-main");
      const textRight = main ? main.getBoundingClientRect().right - r.left : r.width * 0.5;
      let width = Math.max(360, (r.width - LABEL_W - 26 - textRight) / 0.7);
      let height = width / ASPECT;
      if (height > r.height * 0.86) {
        height = r.height * 0.86;
        width = height * ASPECT;
      }
      const left = Math.min(textRight - width * 0.2, r.width - LABEL_W - 26 - width * 0.9);
      setLayout({ art: { left, top: r.height - height - r.height * 0.02, width, height }, scene: { w: r.width, h: r.height }, wide });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    const io = "IntersectionObserver" in window ? new IntersectionObserver(([e]) => setActive(e.isIntersecting)) : null;
    io?.observe(el);
    return () => {
      ro.disconnect();
      io?.disconnect();
    };
  }, []);

  // A slight tilt toward the pointer, written straight to the style (no re-render per mouse move).
  useEffect(() => {
    if (still) return;
    const onMove = (e: PointerEvent) => {
      const el = art.current;
      if (!el) return;
      const x = e.clientX / window.innerWidth - 0.5;
      const y = e.clientY / window.innerHeight - 0.5;
      el.style.transform = `perspective(1400px) rotateY(${x * 3}deg) rotateX(${-y * 2}deg) translate3d(${x * -8}px, ${y * -5}px, 0)`;
    };
    window.addEventListener("pointermove", onMove);
    return () => window.removeEventListener("pointermove", onMove);
  }, [still]);

  const a = layout?.art;
  const wide = !!(layout?.wide && a);
  // Positions in scene pixels.
  const at = (fx: number, fy: number) => (a ? { x: a.left + fx * a.width, y: a.top + fy * a.height } : { x: 0, y: 0 });
  const callouts = tiers.map((t) => ({ ...t, anchor: at(t.spot[1] - 0.02, t.spot[0]), y: at(0, t.spot[0]).y }));
  for (let k = 1; k < callouts.length; k++) callouts[k].y = Math.min(callouts[k].y, callouts[k - 1].y - 36);
  const labelX = a ? a.left + a.width * 0.9 + 26 : 0;

  // The sun sits up and to the left of the tower top; on phones, in the corner of the painting.
  let sun: Px = { x: 0, y: 0 };
  let peak: Px = { x: 0, y: 0 };
  if (a) {
    peak = at(PEAK.x, PEAK.y);
    // Up and to the left of the top, clear of the headline.
    sun = { x: a.left + a.width * 0.3, y: Math.max(150, a.top - a.height * 0.16) };
  } else if (layout) {
    peak = { x: layout.scene.w * PEAK.x, y: layout.scene.h * PEAK.y };
    sun = { x: layout.scene.w * 0.13, y: layout.scene.h * 0.12 };
  }

  const go = (href: string) => router.push(href);
  const hoverProps = (i: number) => ({
    onPointerEnter: () => setHover(i),
    onPointerLeave: () => setHover((h) => (h === i ? null : h)),
    onFocus: () => setHover(i),
    onBlur: () => setHover((h) => (h === i ? null : h)),
  });

  return (
    <>
      <div ref={box} className="sw-hero-scene">
        <div
          ref={art}
          className="sw-tower-art"
          style={a ? { left: a.left, top: a.top, width: a.width, height: a.height, right: "auto", bottom: "auto" } : undefined}
          onPointerEnter={reveal}
          onPointerLeave={conceal}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- srcset by hand; the mask and tilt need a plain element */}
          <img
            src={IMG}
            srcSet={`${IMG_SMALL} 900w, ${IMG} 1400w`}
            sizes="(min-width: 1000px) 60vw, 100vw"
            alt="Pieter Bruegel's painting The “Little” Tower of Babel: a huge round tower of arches rising in tiers, its unfinished red-brick top in the clouds"
            fetchPriority="high"
          />
          {/* Each tier is a clickable area (invisible); pointing at one highlights its label and line. */}
          <svg viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">
            {tiers.map(({ l, i, spot: [cy, rx, lx] }) => (
              <rect
                key={l.label}
                x={lx}
                y={cy - (l.truth ? 0.1 : BAND)}
                width={rx - lx}
                height={l.truth ? 0.2 : BAND * 2}
                fill="transparent"
                className="sw-tower-band"
                onClick={() => go(l.href)}
                onPointerEnter={() => setHover(i)}
                onPointerLeave={() => setHover((h) => (h === i ? null : h))}
              />
            ))}
          </svg>
        </div>

        {/* Light mode: a line-drawn sun on paper instead of the night sky. */}
        {light && layout && <LineSun at={sun} bright={hover === truthIndex} />}
        {gl && layout && !light && (
          <div style={{ position: "absolute", inset: 0, pointerEvents: "none", opacity: ready ? 1 : 0, transition: "opacity 1.2s ease" }}>
            <TowerScene still={still} active={active} sun={sun} summit={peak} bright={hover === truthIndex} onReady={() => setReady(true)} />
          </div>
        )}

        {/* Wide screens: a column of labels, each with a line to its tier. */}
        {wide && (
          <>
            <svg className="sw-tower-lines" width={layout!.scene.w} height={layout!.scene.h} aria-hidden="true">
              {callouts.map(({ l, i, anchor, y }) => {
                const on = hover === i;
                const shown = open || !!l.truth;
                const elbow = Math.max(anchor.x + 14, labelX - 30);
                return (
                  <g key={l.label} className="sw-tower-callout" opacity={!shown ? 0 : on ? 1 : 0.55}>
                    <polyline
                      points={`${anchor.x},${anchor.y} ${elbow},${y} ${labelX - 4},${y}`}
                      fill="none"
                      style={{ stroke: "var(--fg)" }}
                      strokeWidth={on ? 1.8 : 1}
                    />
                    <circle cx={anchor.x} cy={anchor.y} r={on ? 5 : 3.5} strokeWidth={1.5} style={{ fill: "var(--fg)", stroke: "var(--bg)" }} />
                  </g>
                );
              })}
            </svg>
            <ul
              aria-label={`“${topicTitle}”: one tier per side`}
              style={{ listStyle: "none", margin: 0, padding: 0 }}
              onPointerEnter={reveal}
              onPointerLeave={conceal}
              onFocus={reveal}
              onBlur={conceal}
            >
              {callouts.map(({ l, i, y }) => (
                <li
                  key={l.label}
                  className="sw-tower-label"
                  data-hidden={!open && !l.truth ? "" : undefined}
                  style={{ position: "absolute", left: labelX, top: y, transform: "translateY(-50%)", zIndex: 3 }}
                >
                  <a
                    href={l.href}
                    onClick={(e) => {
                      e.preventDefault();
                      go(l.href);
                    }}
                    {...hoverProps(i)}
                    className="sw-ray-label sw-ray-plain"
                    data-on={hover === i || undefined}
                  >
                    <span className="sw-ray-name">{l.label}</span>
                    <span className="sw-ray-pct">{l.value}</span>
                  </a>
                  {l.truth && (
                    <p className="sw-tower-hint" data-hidden={open ? "" : undefined}>
                      Point at the tower to see every side
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      <figure className="sw-hero-rays" style={{ position: "relative", zIndex: 2, margin: "0 0 8px" }}>
        <figcaption style={{ fontSize: 14, color: "var(--fg3)", marginBottom: 10 }}>
          {`Today’s tower: “${topicTitle}”, one tier per side`}
        </figcaption>
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexWrap: "wrap", gap: 8 }}>
          {[...tiers].reverse().map(({ l, i }) => (
            <li key={l.label}>
              <Link href={l.href} {...hoverProps(i)} className="liquid-glass sw-ray-label">
                <span className="sw-ray-name">{l.label}</span>
                <span className="sw-ray-pct">{l.value}</span>
              </Link>
            </li>
          ))}
        </ul>
      </figure>
    </>
  );
}

/** The sun as a simple ink drawing with a soft yellow glow (light mode). Brighter while the hard truth is pointed at. */
function LineSun({ at, bright }: { at: Px; bright: boolean }) {
  const r = 30;
  const rays = Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2;
    return `M${(Math.cos(a) * (r + 9)).toFixed(1)} ${(Math.sin(a) * (r + 9)).toFixed(1)}L${(Math.cos(a) * (r + 27)).toFixed(1)} ${(Math.sin(a) * (r + 27)).toFixed(1)}`;
  }).join("");
  return (
    <svg
      aria-hidden="true"
      width={200}
      height={200}
      viewBox="-100 -100 200 200"
      style={{ position: "absolute", left: at.x - 100, top: at.y - 100, pointerEvents: "none", overflow: "visible", zIndex: 1 }}
    >
      <defs>
        <radialGradient id="sw-sun-glow">
          <stop offset="0" stopColor="#f4c430" stopOpacity=".85" />
          <stop offset=".55" stopColor="#f4c430" stopOpacity=".35" />
          <stop offset="1" stopColor="#f4c430" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle r={bright ? 90 : 72} fill="url(#sw-sun-glow)" style={{ transition: "r .4s ease" }} />
      <g fill="none" stroke="#1d1b17" strokeWidth={1.8} strokeLinecap="round">
        <circle r={r} />
        <path d={rays} />
      </g>
    </svg>
  );
}
