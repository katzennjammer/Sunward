import { SERIF, borderTop18, eyebrow } from "@/lib/styles";

const colLabel = { ...eyebrow, margin: "0 0 14px" };

/** Large footer used on the Home page. */
export function SiteFooter() {
  return (
    <footer style={{ padding: "90px 0 40px", borderTop: borderTop18 }}>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,230px),1fr))",
          gap: 48,
        }}
      >
        <div>
          <div style={{ fontFamily: SERIF, fontSize: 44, lineHeight: 1, color: "#ff7a4d" }}>
            Tower of Icarus <span style={{ fontStyle: "italic" }}>~</span>
          </div>
          <p style={{ margin: "18px 0 0", fontSize: 18, color: "#c9cdbf", maxWidth: 320 }}>
            Everyone knows something. Every side, one place.
          </p>
        </div>
        <div>
          <p style={colLabel}>Contact</p>
          <p style={{ margin: 0, fontSize: 18 }}>[hello@yourproject.org]</p>
          <p style={{ margin: "6px 0 0", fontSize: 18 }}>[+00 000 000 000]</p>
        </div>
        <div>
          <p style={colLabel}>Address</p>
          <p style={{ margin: 0, fontSize: 18 }}>
            [Street and number]
            <br />
            [City, postcode]
            <br />
            [Country]
          </p>
        </div>
        <div>
          <p style={colLabel}>Follow</p>
          <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 18 }}>
            <a href="#">[Social link 1] →</a>
            <a href="#">[Social link 2] →</a>
            <a href="#">[Social link 3] →</a>
          </div>
        </div>
      </div>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          gap: 12,
          marginTop: 72,
          paddingTop: 24,
          borderTop: borderTop18,
          fontSize: 15,
          color: "#b9bdaf",
        }}
      >
        <span>© 2026 Tower of Icarus (working title)</span>
        <span>Paintings: public domain, via Wikimedia Commons</span>
        <span>Design based on Nature Morte by Halo Lab</span>
      </div>
    </footer>
  );
}

/** Slim footer used on the Topic and Share pages. */
export function CompactFooter() {
  return (
    <footer
      style={{
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "space-between",
        gap: 12,
        padding: "28px 0 40px",
        borderTop: borderTop18,
        fontSize: 15,
        color: "#b9bdaf",
      }}
    >
      <span>© 2026 Tower of Icarus (working title) · [hello@yourproject.org]</span>
      <span>Design based on Nature Morte by Halo Lab</span>
    </footer>
  );
}
