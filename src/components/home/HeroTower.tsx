"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useReducedMotion } from "@/components/explore/panels";
import type { LabelSpot, Level } from "./TowerScene";

// WebGL only runs in the browser, and the scene loads after the page is on screen.
const TowerScene = dynamic(() => import("./TowerScene"), { ssr: false });

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/**
 * The hero's 3D Tower of Babel rising toward the sun, with a soft CSS glow while it
 * loads (and instead of it without WebGL). Rendering pauses while the hero is
 * off screen. Narrow screens get the tiers as a list under the scene.
 */
export function HeroTower({ levels, topicTitle }: { levels: Level[]; topicTitle: string }) {
  const still = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(true);
  const [ready, setReady] = useState(false);
  const [gl, setGl] = useState<boolean | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [spots, setSpots] = useState<LabelSpot[]>([]);
  const onLabels = useCallback((s: LabelSpot[]) => setSpots(s), []);
  const router = useRouter();

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- WebGL support can only be checked in the browser
    setGl(hasWebGL());
    const el = box.current;
    if (!el || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(([e]) => setActive(e.isIntersecting), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <>
      <div ref={box} className="sw-hero-scene">
        {/* Glow where the sunlight meets the tower: shown until the scene is ready */}
        <div
          aria-hidden="true"
          className="sw-hero-glow"
          style={{ opacity: ready ? 0 : 1, transition: "opacity 1.2s ease" }}
        />
        {gl && (
          <div style={{ position: "absolute", inset: 0, opacity: ready ? 1 : 0, transition: "opacity 1.2s ease" }}>
            <TowerScene levels={levels} still={still} active={active} hover={hover} onHover={setHover} onLabels={onLabels} onReady={() => setReady(true)} />
          </div>
        )}
        {/* Labels beside the tower (wide screens); the 3D scene draws the line from each one to its tier. */}
        {ready && spots.length > 0 && (
          <ul aria-label={`“${topicTitle}”: one tier per side`} style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {spots.map(({ i, x, y }) => {
              const l = levels[i];
              return (
                <li key={l.label} style={{ position: "absolute", left: x, top: y, transform: "translateY(-50%)", zIndex: 3 }}>
                  <a
                    href={l.href}
                    onClick={(e) => {
                      e.preventDefault();
                      router.push(l.href);
                    }}
                    onPointerEnter={() => setHover(i)}
                    onPointerLeave={() => setHover((h) => (h === i ? null : h))}
                    onFocus={() => setHover(i)}
                    onBlur={() => setHover((h) => (h === i ? null : h))}
                    className="liquid-glass sw-ray-label"
                    data-on={hover === i || undefined}
                    style={{ ["--ray" as string]: l.color }}
                  >
                    <span className="sw-ray-dot" aria-hidden="true" />
                    <span className="sw-ray-name">{l.label}</span>
                    <span className="sw-ray-pct">{l.truth ? `${l.pct}% agree` : `${l.pct}%`}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <figure className="sw-hero-rays" style={{ position: "relative", zIndex: 2, margin: "0 0 8px" }}>
        <figcaption style={{ fontSize: 14, color: "var(--fg3)", marginBottom: 10 }}>
          {`Today’s tower: “${topicTitle}”, one tier per side`}
        </figcaption>
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexWrap: "wrap", gap: 8 }}>
          {levels.map((r) => (
            <li key={r.label}>
              <Link href={r.href} className="liquid-glass sw-ray-label" style={{ ["--ray" as string]: r.color }}>
                <span className="sw-ray-dot" aria-hidden="true" />
                <span className="sw-ray-name">{r.label}</span>
                <span className="sw-ray-pct">{r.truth ? `${r.pct}% agree` : `${r.pct}%`}</span>
              </Link>
            </li>
          ))}
        </ul>
      </figure>
    </>
  );
}
