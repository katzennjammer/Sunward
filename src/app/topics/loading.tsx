import { PageShell } from "@/components/PageShell";
import { SiteHeader } from "@/components/SiteHeader";
import { sectionH2 } from "@/lib/styles";

/** Shown straight away while a category's topics load, so a click never looks like it did nothing. */
export default function Loading() {
  return (
    <PageShell wide>
      <SiteHeader navBase="/" shareHref="/share" />
      <section aria-busy="true" style={{ padding: "64px 0 100px" }}>
        <h1 style={{ ...sectionH2, color: "var(--fg3)" }}>Loading topics…</h1>
      </section>
    </PageShell>
  );
}
