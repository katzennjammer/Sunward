import type { CSSProperties } from "react";
import type { Pen } from "./pen";

/**
 * Draws a Pen's lines as one SVG in the current text colour. Give `label` when
 * the drawing means something (it becomes the image's description); without
 * one it's decorative and hidden from screen readers. `animate` draws the
 * lines in when it first appears.
 */
export function Drawing({
  pen,
  width,
  height,
  label,
  className,
  style,
  fit = "meet",
  animate = false,
}: {
  pen: Pen;
  width: number;
  height: number;
  label?: string;
  className?: string;
  style?: CSSProperties;
  /** "slice" fills the box and crops the edges, like object-fit: cover (keeping the bottom, where the ground is). */
  fit?: "meet" | "slice";
  animate?: boolean;
}) {
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio={fit === "slice" ? "xMidYMax slice" : "xMidYMid meet"}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={className}
      style={{ display: "block", width: "100%", height: "100%", ...style }}
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {pen.strokes.map((s, i) => (
        <path
          key={i}
          d={s.d}
          strokeWidth={s.w}
          opacity={s.o}
          strokeDasharray={s.dash}
          pathLength={animate && !s.dash ? 1 : undefined}
          className={animate && !s.dash ? "sw-ink" : undefined}
          style={animate && !s.dash ? { animationDelay: `${Math.min(i * 0.03, 2.4).toFixed(2)}s` } : undefined}
        />
      ))}
      <g fill="currentColor" stroke="none" className={animate ? "sw-ink-eyes" : undefined}>
        {pen.dots.map((d, i) => (
          <circle key={i} cx={d.x} cy={d.y} r={d.r} />
        ))}
      </g>
    </svg>
  );
}
