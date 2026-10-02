import { container } from "@/lib/styles";

/**
 * Outer page wrapper with the centered content column. `overlay` renders outside the column (e.g. dialogs),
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
  return (
    <div className={className} style={{ minHeight: "100vh" }}>
      <div style={container}>{children}</div>
      {overlay}
    </div>
  );
}
