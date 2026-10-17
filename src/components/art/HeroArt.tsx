import { Drawing } from "./Drawing";
import { heroScene, heroSunRays } from "./scenes";

/** The landing page sun, drawn in, its rays slowly turning. */
export function HeroSun({ className }: { className?: string }) {
  const rays = heroSunRays(100, 100, 40);
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round">
      <circle className="sw-ink" pathLength={1} cx={100} cy={100} r={40} />
      <path className="sw-ink" pathLength={1} d="M78 90 Q86 72 108 68" strokeWidth={1.8} opacity={0.6} style={{ animationDelay: ".5s" }} />
      <g className="sw-hero-rays">
        {rays.map((d, i) => (
          <path key={i} d={d} pathLength={1} className="sw-ink" style={{ animationDelay: `${(0.6 + i * 0.05).toFixed(2)}s` }} />
        ))}
      </g>
    </svg>
  );
}

/** The tower everyone builds, and the crowd round it. */
export function HeroTower({ className }: { className?: string }) {
  return (
    <div className={className}>
      <Drawing {...heroScene()} fit="slice" animate />
    </div>
  );
}
