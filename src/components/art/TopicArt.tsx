"use client";

import { useEffect, useRef } from "react";
import { Pen, type PersonOpts } from "./pen";

/**
 * A topic as a drawing: the tower reaching for the sun in the middle, and one
 * person per side standing around it, each with a numbered speech bubble (the
 * client's sketch: everyone's viewpoints around the tower). Pressing a person
 * opens that side. People differ (hats, glasses, things in hand) but stay the
 * same for a topic, so each topic has its own picture.
 */
const W = 1200;
const H = 380;
const GROUND = 330;

const LOOKS: PersonOpts[] = [
  { hat: "cap" },
  { glasses: true },
  { hat: "bun" },
  { hat: "brim" },
  { holds: "book" },
  { glasses: true, hat: "bun" },
  { arms: "one" },
  { hat: "cap", glasses: true },
];

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

type Spot = { x: number; y: number; dir: 1 | -1; bx: number; by: number };

function layout(n: number, spread = 380): Spot[] {
  // Alternate left and right of the tower, nearest first, along the curved ground.
  const spots: Spot[] = [];
  const left = Math.ceil(n / 2);
  const right = n - left;
  const ground = (x: number) => GROUND - 34 * (1 - Math.pow((x - W / 2) / (W / 2), 2));
  const place = (count: number, side: -1 | 1) => {
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const x = side < 0 ? 470 - t * spread : 730 + t * spread;
      const y = ground(x) + 2;
      spots.push({ x, y, dir: side < 0 ? 1 : -1, bx: x - 26, by: y - 128 - (i % 2) * 26 });
    }
  };
  place(left, -1);
  place(right, 1);
  // Interleave so side 1 is left-near, side 2 right-near, and so on.
  const out: Spot[] = [];
  for (let i = 0; i < Math.max(left, right); i++) {
    if (i < left) out.push(spots[i]);
    if (i < right) out.push(spots[left + i]);
  }
  return out;
}

export function TopicArt({
  slug,
  sides,
  selected,
  onPick,
  still = false,
}: {
  slug: string;
  sides: { name: string; count: number }[];
  selected?: number | null;
  onPick?: (g: number) => void;
  /** A small picture that fits its box (feed cards): no sideways scrolling on phones. */
  still?: boolean;
}) {
  const base = new Pen();
  base.ground(0, W, GROUND, 18);
  base.sun(W / 2, 52, 22, 12, 2);
  const ramps = base.tower(W / 2, GROUND - 16, 128, 92, 5, 2, false);
  [[1, 0.5], [3, 0.4]].forEach(([r, t]) => {
    const p = Pen.onRamp(ramps[r], t);
    base.person(p.x, p.y, { s: 0.5 - r * 0.05, dir: 1 });
  });
  const seed = hash(slug);
  const spots = layout(sides.length, still ? 190 : 380);
  // Phones: the drawing is wider than the screen and scrolls sideways; start on the tower.
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (el && el.scrollWidth > el.clientWidth) el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
  }, []);

  const svg = (
    <svg viewBox={still ? `230 0 740 ${H - 20}` : `0 0 ${W} ${H}`} className={`sw-topic-art${still ? " is-still" : ""}`} role="group" aria-label="Every side, as people around the tower. Pick one to read it." fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      <g aria-hidden="true">
        {base.strokes.map((s, i) => (
          <path key={i} d={s.d} strokeWidth={s.w} opacity={s.o} />
        ))}
        <g fill="currentColor" stroke="none">
          {base.dots.map((d, i) => (
            <circle key={i} cx={d.x} cy={d.y} r={d.r} />
          ))}
        </g>
      </g>
      {sides.map((side, g) => {
        const sp = spots[g];
        const p = new Pen();
        p.person(sp.x, sp.y, { s: 1.35, dir: sp.dir, ...LOOKS[(seed + g * 7) % LOOKS.length] });
        // A plain bubble with a tail toward its speaker; the number goes inside.
        const bw = 52;
        const bh = 34;
        const tail = sp.x - sp.bx;
        p.line(`M${sp.bx + 10} ${sp.by} H${sp.bx + bw - 10} Q${sp.bx + bw} ${sp.by} ${sp.bx + bw} ${sp.by + 10} V${sp.by + bh - 10} Q${sp.bx + bw} ${sp.by + bh} ${sp.bx + bw - 10} ${sp.by + bh} H${sp.bx + tail + 7} L${sp.bx + tail} ${sp.by + bh + 12} L${sp.bx + tail - 3} ${sp.by + bh} H${sp.bx + 10} Q${sp.bx} ${sp.by + bh} ${sp.bx} ${sp.by + bh - 10} V${sp.by + 10} Q${sp.bx} ${sp.by} ${sp.bx + 10} ${sp.by} Z`, 1.8);
        const on = selected === g;
        const label = `Side ${g + 1}: ${side.name}${side.count ? `, ${side.count} ${side.count === 1 ? "answer" : "answers"}` : ""}`;
        return (
          <g
            key={g}
            role={onPick ? "button" : undefined}
            tabIndex={onPick ? 0 : undefined}
            aria-label={label}
            aria-pressed={onPick ? on : undefined}
            className={`sw-topic-art-side${on ? " is-on" : ""}`}
            onClick={onPick ? () => onPick(g) : undefined}
            onKeyDown={
              onPick
                ? (e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onPick(g);
                    }
                  }
                : undefined
            }
          >
            <title>{label}</title>
            {/* A bigger invisible target than the thin lines. */}
            <rect x={Math.min(sp.bx, sp.x - 24) - 6} y={sp.by - 6} width={Math.max(bw, 48) + 18} height={sp.y - sp.by + 12} fill="transparent" stroke="none" />
            {on && <rect x={sp.bx - 4} y={sp.by - 4} width={bw + 8} height={bh + 8} rx={14} fill="currentColor" stroke="none" opacity={0.1} />}
            {p.strokes.map((s, i) => (
              <path key={i} d={s.d} strokeWidth={on ? (s.w ?? 2.2) + 0.6 : s.w} />
            ))}
            <g fill="currentColor" stroke="none">
              {p.dots.map((d, i) => (
                <circle key={i} cx={d.x} cy={d.y} r={d.r} />
              ))}
              <text x={sp.bx + bw / 2} y={sp.by + bh / 2 + 7} textAnchor="middle" fontSize={20} fontWeight={700} style={{ fontFamily: "var(--font-sans), system-ui, sans-serif" }}>
                {g + 1}
              </text>
            </g>
          </g>
        );
      })}
    </svg>
  );
  if (still) return svg;
  return (
    <div ref={box} className="sw-topic-art-scroll">
      {svg}
    </div>
  );
}
