import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ContributionStats } from "@/components/ContributionStats";
import { PageShell } from "@/components/PageShell";
import { SiteHeader } from "@/components/SiteHeader";
import { CompactFooter } from "@/components/SiteFooter";
import { ClaimBadge } from "@/components/explore/claims";
import { Avatar, FollowButton } from "@/components/explore/panels";
import { timeAgo } from "@/data/topics/list";
import { getContribution, getPersonAnswers, getProfile, getTopics } from "@/lib/data";
import { HEADER_SERIF, borderTop18, eyebrow } from "@/lib/styles";

const fmt = (n: number) => n.toLocaleString("en-US");

export async function generateMetadata({ params }: PageProps<"/people/[id]">): Promise<Metadata> {
  const p = await getProfile((await params).id);
  return { title: p ? `${p.display_name} · Sunward` : "Sunward", robots: { index: false } };
}

/** A person's public profile: their part in each hard truth and every answer they've shared. */
export default async function PersonPage({ params }: PageProps<"/people/[id]">) {
  const id = (await params).id;
  const person = await getProfile(id);
  if (!person) notFound();
  const [answers, contribution, topics] = await Promise.all([getPersonAnswers(id), getContribution(id), getTopics()]);
  const bySlug = new Map(topics.map((t) => [t.slug, t]));

  return (
    <PageShell>
      <SiteHeader navBase="/" shareHref="/share" />
      <section aria-labelledby="person-name" style={{ padding: "56px 0 40px" }}>
        <p style={{ ...eyebrow, margin: "0 0 20px" }}>Profile</p>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "16px 24px" }}>
          <Avatar name={person.display_name} size={88} />
          <div style={{ minWidth: 0 }}>
            <h1 id="person-name" style={{ margin: 0, fontFamily: HEADER_SERIF, fontWeight: 400, fontSize: "clamp(40px,5vw,64px)", lineHeight: 1, overflowWrap: "anywhere" }}>
              {person.display_name}
            </h1>
            <p style={{ margin: "8px 0 0", fontSize: 19, color: "var(--fg2)" }} suppressHydrationWarning>
              {[person.role, `joined ${timeAgo(person.created_at)}`].filter(Boolean).join(" · ")}
            </p>
          </div>
          <div style={{ marginLeft: "auto" }}>
            <FollowButton person={person.id} name={person.display_name} />
          </div>
        </div>

        <h2 style={{ ...eyebrow, margin: "36px 0 12px" }}>Their part in finding the common truth</h2>
        <ContributionStats c={contribution} />
      </section>

      <section aria-labelledby="person-answers" style={{ padding: "8px 0 100px", borderTop: borderTop18 }}>
        <h2 id="person-answers" style={{ ...eyebrow, margin: "32px 0 8px" }}>
          {`${person.display_name}'s answers`}
        </h2>
        {answers.length === 0 && <p style={{ fontSize: 18, color: "var(--fg2)" }}>No answers yet.</p>}
        <ol style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {answers.map((a) => {
            const t = bySlug.get(a.topic_slug);
            const g = t && a.side !== null ? t.groups[a.side] : undefined;
            return (
              <li key={a.id} style={{ borderTop: "1px solid rgb(var(--fg-rgb) / .18)", padding: "22px 0" }}>
                <Link
                  href={`/topic/${a.topic_slug}${a.side !== null ? `?group=${a.side}#sides-title` : ""}`}
                  className="hv-color"
                  style={{ fontSize: 22, color: "var(--fg)" }}
                >
                  {t?.title ?? a.topic_title}
                </Link>
                <p style={{ margin: "8px 0 0", fontSize: 19, fontWeight: 600, lineHeight: 1.35 }}>{a.viewpoint}</p>
                <p style={{ margin: "4px 0 0", fontSize: 17, lineHeight: 1.5, color: "var(--fg2)" }}>{a.explanation}</p>
                <p style={{ margin: "10px 0 0", display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px 12px", fontSize: 15, color: "var(--fg3)" }}>
                  {g && (
                    <>
                      <span>
                        On the side <strong style={{ color: "var(--fg2)" }}>{g.name}</strong>
                      </span>
                      <ClaimBadge kind={g.claim} style={{ fontSize: 11, padding: "3px 8px" }} />
                    </>
                  )}
                  {a.supports_truth && t && <span>{`☀ Backs the hard truth (“${t.key0.word}”)`}</span>}
                  <span>· {fmt(a.agrees)} {a.agrees === 1 ? "person agrees" : "agree"}</span>
                  <span suppressHydrationWarning>· {timeAgo(a.created_at)}</span>
                </p>
              </li>
            );
          })}
        </ol>
      </section>
      <CompactFooter />
    </PageShell>
  );
}
