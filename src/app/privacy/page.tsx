import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PageShell } from "@/components/PageShell";
import { SiteHeader } from "@/components/SiteHeader";
import { CompactFooter } from "@/components/SiteFooter";
import { HEADER_SERIF, eyebrow, sectionH2, tilde } from "@/lib/styles";
import { CONTACT_EMAIL } from "@/lib/contact";

export const metadata: Metadata = { title: "Privacy · Sunward" };

const EMAIL = CONTACT_EMAIL;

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
          Your first name, your profile photo if you add one, the role you chose (for example “Teacher”), your country and bio if you add them, your answers and replies, how
          many people agree with them, the numbers on your profile page, and who follows you and who you follow (you can hide those two lists
          in Edit profile; the numbers still show). Your email address is never shown to anyone.
        </Part>
        <Part title="What only you can see">
          Your email, your search history (your latest 50 searches, which you can remove one by one or clear at any time on your account
          page), your notifications, the topics and people you follow, the people you blocked, the questions you asked, and the answers you
          reported.
        </Part>
        <Part title="Messages">
          Messages are private to the two people in the chat. Someone you don&apos;t follow lands in your message requests first: you can
          accept, delete or block them, and they can send at most 3 messages until you accept. Deleting a chat hides it for you; the other
          person keeps their copy. While a chat is open, the other person can see when you are typing (not what) and when you have read
          their messages. Our editors can&apos;t read messages, except a message that someone in the chat reports.
        </Part>
        <Part title="What our editors can see">
          Questions people ask (to turn them into topics), and reported answers, replies and messages with the reason given, so they can
          remove what breaks the rules.
        </Part>
        <Part title="Example profiles">
          Some profiles are examples written by the Sunward team to show how the site works. Their profile page says so, they are not
          counted when deciding a hard truth, and they can&apos;t be messaged. We will remove them as more people join.
        </Part>
        <Part title="Where it is kept">
          Accounts, answers and profile photos are stored with Supabase, our database provider. Photos are cropped and shrunk on your device before upload, which also drops the camera&apos;s location data. The site is hosted on Vercel. We don&apos;t sell your data,
          show ads, or use tracking cookies; the only cookies keep you signed in. The fonts load from Google Fonts. To show “What other sources say”, what you type in search (and each topic&apos;s question) is also sent, without your name or account, to Wikipedia and to PubMed (the US National Library of Medicine). Each topic&apos;s question, and a search when you press “Get an AI overview”, is also sent to our AI provider (Alibaba Cloud Model Studio) to search the web and sum up what it finds. When someone reads the site in Chinese, the answers and replies people wrote are sent to the same provider to be translated. Your light or dark choice, and your language, are kept in your own browser.
        </Part>
        <Part title="Removing your data">
          You can edit or delete any answer, remove your photo and clear your search history yourself. To delete your account and everything you shared, use
          &quot;Delete your account&quot; at the bottom of your account page: it happens straight away. If you can&apos;t sign in, email{" "}
          <a href={`mailto:${EMAIL}?subject=Delete%20my%20Sunward%20account`}>{EMAIL}</a> and we will do it within 30 days.
        </Part>
      </article>
      <CompactFooter />
    </PageShell>
  );
}
