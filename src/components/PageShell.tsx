import { container } from "@/lib/styles";

/**
 * Outer page wrapper with the centered content column. `overlay` renders outside the column (e.g. dialogs),
 * matching the design's DOM structure.
 */
export function PageShell({
  children,
  overlay,
  className,
  wide = false,
}: {
  children: React.ReactNode;
  overlay?: React.ReactNode;
  className?: string;
  /** Use more of wide screens (home feed width), e.g. for profiles. */
  wide?: boolean;
}) {
  return (
    <div className={className} style={{ minHeight: "100vh" }}>
      <div style={wide ? { ...container, maxWidth: 1560, padding: "0 clamp(14px,2.4vw,32px)" } : container}>{children}</div>
      {overlay}
    </div>
  );
}
