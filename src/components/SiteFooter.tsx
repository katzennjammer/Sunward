import { SERIF, borderTop18, eyebrow } from "@/lib/styles";
import { CONTACT_EMAIL } from "@/lib/contact";

const colLabel = { ...eyebrow, margin: "0 0 14px" };
const EMAIL = CONTACT_EMAIL;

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
          <div style={{ fontFamily: SERIF, fontSize: 44, lineHeight: 1, letterSpacing: "-.02em", color: "var(--fg)" }}>
            Sunward <span style={{ fontStyle: "italic" }}>~</span>
          </div>
          <p style={{ margin: "18px 0 0", fontSize: 18, color: "var(--fg3)", maxWidth: 320 }}>
            Everyone knows something. Every side, one place.
          </p>
        </div>
        <div>
          <p style={colLabel}>Contact</p>
          <p style={{ margin: 0, fontSize: 18 }}>
            <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
          </p>
          <p style={{ margin: "6px 0 0", fontSize: 18 }}>
            <a href="tel:09412324321">09412324321</a>
          </p>
        </div>
        <div>
          <p style={colLabel}>Location</p>
          <p style={{ margin: 0, fontSize: 18 }}>Central, Hong Kong</p>
        </div>
        <div>
          <p style={colLabel}>Follow</p>
          <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 18 }}>
            <a href={`mailto:${EMAIL}`}>{EMAIL} →</a>
            {/* TODO: add the real Facebook, Instagram and LinkedIn URLs as href and drop role/aria-disabled */}
            <a role="link" aria-disabled="true">
              Facebook →
            </a>
            <a role="link" aria-disabled="true">
              Instagram →
            </a>
            <a role="link" aria-disabled="true">
              LinkedIn →
            </a>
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
          color: "var(--fg4)",
        }}
      >
        <span>
          © 2026 Sunward · <a href="/about">About</a> · <a href="/privacy">Privacy</a>
        </span>
        <span>Drawings: Sunward. Home page sun and tower: public domain, via Wikimedia Commons</span>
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
        color: "var(--fg4)",
      }}
    >
      <span>
        © 2026 Sunward · <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
      </span>
      <span>
        <a href="/about">About</a> · <a href="/privacy">Privacy</a>
      </span>
    </footer>
  );
}
