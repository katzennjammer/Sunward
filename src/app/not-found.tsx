import Link from "next/link";
import { PageShell } from "@/components/PageShell";
import { SiteHeader } from "@/components/SiteHeader";
import { CompactFooter } from "@/components/SiteFooter";
import { Drawing } from "@/components/art/Drawing";
import { lostScene } from "@/components/art/scenes";
import { sectionH2, tilde } from "@/lib/styles";

/** Any address that isn't a page (or a topic or person that doesn't exist). */
export default function NotFound() {
  return (
    <PageShell>
      <SiteHeader navBase="/" shareHref="/share" />
      <section aria-labelledby="lost-title" style={{ padding: "56px 0 100px", display: "grid", justifyItems: "center", textAlign: "center" }}>
        <div style={{ width: "min(360px, 80vw)", aspectRatio: "400/320", color: "var(--fg)" }}>
          <Drawing {...lostScene()} animate />
        </div>
        <h1 id="lost-title" style={{ ...sectionH2, marginTop: 24 }}>
          This page isn&apos;t here <span style={tilde}>~</span>
        </h1>
        <p style={{ margin: "16px 0 0", maxWidth: 520, fontSize: 19, color: "var(--fg2)" }}>
          It may have moved, or the link has a typo. Try the topics, or search for what you were looking for.
        </p>
        <p style={{ margin: "26px 0 0", display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 12 }}>
          <Link href="/topics" className="hv-accent-bg" style={{ fontSize: 17, fontWeight: 700, color: "var(--on-accent)", background: "var(--accent)", borderRadius: 999, padding: "12px 22px" }}>
            See all topics
          </Link>
          <Link href="/search" style={{ fontSize: 17, fontWeight: 700, color: "var(--fg)", border: "1.5px solid var(--fg)", borderRadius: 999, padding: "11px 22px" }}>
            Search
          </Link>
        </p>
      </section>
      <CompactFooter />
    </PageShell>
  );
}
