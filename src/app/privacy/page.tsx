import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PageShell } from "@/components/PageShell";
import { SiteHeader } from "@/components/SiteHeader";
import { CompactFooter } from "@/components/SiteFooter";
import { HEADER_SERIF, eyebrow, sectionH2, tilde } from "@/lib/styles";

export const metadata: Metadata = { title: "Privacy · Sunward" };

const EMAIL = "jmjumuad2@gmail.com";

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section style={{ marginTop: 36 }}>
      <h2 style={{ margin: 0, fontFamily: HEADER_SERIF, fontWeight: 400, fontSize: 32, lineHeight: 1.1 }}>{title}</h2>
      <div style={{ marginTop: 10, fontSize: 18, lineHeight: 1.6, color: "var(--fg2)" }}>{children}</div>
    </section>
  );
}

/** What Sunward keeps about people, who sees it and how to remove it. */
export default function PrivacyPage() {
  return (
    <PageShell>
      <SiteHeader navBase="/" shareHref="/share" />
      <article aria-labelledby="privacy-title" style={{ padding: "56px 0 100px", maxWidth: 760 }}>
        <p style={{ ...eyebrow, margin: "0 0 14px" }}>Last updated October 2026</p>
        <h1 id="privacy-title" style={sectionH2}>
          Privacy <span style={tilde}>~</span>
        </h1>
        <p style={{ margin: "20px 0 0", fontSize: 20, color: "var(--fg2)" }}>
          Sunward keeps as little as it can. Here is everything, in plain words.
        </p>

        <Part title="What everyone can see">
          Your first name, the role you chose (for example “Teacher”), your answers and replies, how many people agree with them, and the numbers on
          your profile page. Your email address is never shown to anyone.
        </Part>
        <Part title="What only you can see">
          Your email, your search history (your latest 50 searches, which you can remove one by one or clear at any time on your account
          page), your notifications, the topics and people you follow, the questions you asked, and the answers you reported.
        </Part>
        <Part title="What our editors can see">
          Questions people ask (to turn them into topics) and reported answers with the reason given, so they can hide answers that break
          the rules.
        </Part>
        <Part title="Where it is kept">
          Accounts and answers are stored with Supabase, our database provider. The site is hosted on Vercel. We don&apos;t sell your data,
          show ads, or use tracking cookies; the only cookies keep you signed in. The fonts load from Google Fonts. To show “From elsewhere” results, what you type in search is also sent, without your name or account, to Wikipedia and to PubMed (the US National Library of Medicine). Your light or dark choice is kept in your own browser.
        </Part>
        <Part title="Removing your data">
          You can edit or delete any answer and clear your search history yourself. To delete your account and everything you shared, email{" "}
          <a href={`mailto:${EMAIL}?subject=Delete%20my%20Sunward%20account`}>{EMAIL}</a> and we will do it within 30 days.
        </Part>
      </article>
      <CompactFooter />
    </PageShell>
  );
}
