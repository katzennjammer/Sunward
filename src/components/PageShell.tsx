"use client";

import { usePrefs } from "./PrefsProvider";
import { container } from "@/lib/styles";

/**
 * Outer page wrapper: applies the "Larger text" zoom and the centered
 * content column. `overlay` renders outside the column (e.g. dialogs),
 * matching the design's DOM structure.
 */
export function PageShell({
  children,
  overlay,
  className,
}: {
  children: React.ReactNode;
  overlay?: React.ReactNode;
  className?: string;
}) {
  const { large } = usePrefs();
  return (
    <div className={className} style={{ zoom: large ? 1.15 : 1, minHeight: "100vh" }}>
      <div style={container}>{children}</div>
      {overlay}
    </div>
  );
}
