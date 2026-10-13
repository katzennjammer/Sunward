import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { CSSProperties, ReactNode } from "react";
import { contributionBadges } from "@/components/ContributionStats";
import { PageShell } from "@/components/PageShell";
import { SiteHeader } from "@/components/SiteHeader";
import { CompactFooter } from "@/components/SiteFooter";
import { ClaimBadge } from "@/components/explore/claims";
import { Avatar } from "@/components/explore/panels";
import { EditCoverButton, PeopleYouMayKnow, ProfileActions, type ProfilePerson } from "@/components/profile/ProfileParts";
import { coverFor } from "@/data/covers";
import { countryName } from "@/data/countries";
import { timeAgo } from "@/data/topics/list";
import { getContribution, getPersonAnswers, getPersonStats, getProfile, getTopics } from "@/lib/data";
import { HEADER_SERIF } from "@/lib/styles";

const fmt = (n: number) => n.toLocaleString("en-US");
const plural = (n: number, one: string, many: string) => `${fmt(n)} ${n === 1 ? one : many}`;

export async function generateMetadata({ params }: PageProps<"/people/[id]">): Promise<Metadata> {
  const p = await getProfile((await params).id);
  return { title: p ? `${p.display_name} · Sunward` : "Sunward", robots: { index: false } };
}

const card: CSSProperties = { borderRadius: 12, padding: "18px 20px" };
const cardTitle: CSSProperties = { margin: "0 0 12px", fontSize: 20, fontWeight: 700 };

function Fact({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li style={{ display: "flex", alignItems: "flex-start", gap: 12, fontSize: 16, lineHeight: 1.4 }}>
      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="var(--fg3)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none", marginTop: 1 }}>
        {icon}
      </svg>
      <span style={{ minWidth: 0 }}>{children}</span>
    </li>
  );
}

/**
 * A person's profile, laid out like Facebook's: cover painting, big avatar,
 * name with follower counts, Follow / Message (or Edit profile on your own),
 * an Intro card on the left and their answers on the right.
 */
export default async function PersonPage({ params }: PageProps<"/people/[id]">) {
  const id = (await params).id;
  const person = await getProfile(id);
  if (!person) notFound();
  const [answers, contribution, topics, stats] = await Promise.all([getPersonAnswers(id), getContribution(id), getTopics(), getPersonStats(id)]);
  const bySlug = new Map(topics.map((t) => [t.slug, t]));
  const cover = coverFor(person.id, person.cover);
  const badges = contributionBadges(contribution);
  const p: ProfilePerson = { id: person.id, name: person.display_name, role: person.role, country: person.country, bio: person.bio, cover: person.cover };
  const counts = [
    stats && plural(stats.followers, "follower", "followers"),
    stats && `${fmt(stats.following)} following`,
    plural(contribution.answers, "answer", "answers"),
  ].filter(Boolean);

  return (
    <PageShell>
      <SiteHeader navBase="/" shareHref="/share" />

      <section aria-labelledby="person-name" className="sw-profile-top">
        <div className="sw-profile-cover">
          {/* eslint-disable-next-line @next/next/no-img-element -- local public-domain painting */}
          <img src={cover.file} alt="" style={{ display: "block", width: "100%", height: "100%", objectFit: "cover" }} />
          <span className="sw-profile-credit">{`${cover.title} · ${cover.artist}`}</span>
          <EditCoverButton person={p} />
        </div>
        <div className="sw-profile-id">
          <span className="sw-profile-avatar">
            <Avatar name={person.display_name} size={168} />
          </span>
          <div style={{ minWidth: 0, flex: 1 }}>
            <h1 id="person-name" style={{ margin: 0, fontSize: "clamp(30px,3.4vw,40px)", fontWeight: 700, lineHeight: 1.1, overflowWrap: "anywhere" }}>
              {person.display_name}
            </h1>
            <p style={{ margin: "6px 0 0", fontSize: 16, fontWeight: 600, color: "var(--fg2)" }}>{counts.join(" · ")}</p>
            {(person.role || person.country) && <p style={{ margin: "2px 0 0", fontSize: 15, color: "var(--fg3)" }}>{[person.role, countryName(person.country)].filter(Boolean).join(" · ")}</p>}
          </div>
          <div className="sw-profile-actions">
            <ProfileActions person={p} />
          </div>
        </div>
        <nav aria-label="Profile sections" className="sw-profile-tabs">
          <a href="#answers" className="sw-feed-tab" aria-current="true">
            Answers
          </a>
          <a href="#about" className="sw-feed-tab">
            About
          </a>
        </nav>
      </section>

      <div className="sw-profile-cols">
        <aside id="about" style={{ display: "grid", gap: 16, alignContent: "start" }}>
          <section aria-labelledby="intro-title" className="sw-card" style={card}>
            <h2 id="intro-title" style={cardTitle}>
              Intro
            </h2>
            {person.bio && <p style={{ margin: "0 0 14px", fontSize: 16, lineHeight: 1.5, textAlign: "center", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{person.bio}</p>}
            <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 12 }}>
              {person.role && (
                <Fact icon={<path d="M4 8h16v11H4zM9 8V5h6v3" />}>
                  <strong>{person.role}</strong>
                </Fact>
              )}
              {person.country && (
                <Fact icon={<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Zm0-9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" />}>
                  From <strong>{countryName(person.country)}</strong>
                </Fact>
              )}
              <Fact icon={<path d="M8 3v3M16 3v3M4 8h16M5 5h14v15H5z" />}>
                <span suppressHydrationWarning>{`Joined ${timeAgo(person.created_at)}`}</span>
              </Fact>
              {stats && (
                <Fact icon={<path d="M16 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 17.5V19M10 10.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM20 19v-1.5a3.5 3.5 0 0 0-2.6-3.4M15 3.6a3.5 3.5 0 0 1 0 6.8" />}>
                  Followed by <strong>{plural(stats.followers, "person", "people")}</strong>
                </Fact>
              )}
            </ul>
          </section>

          <section aria-labelledby="part-title" className="sw-card" style={card}>
            <h2 id="part-title" style={cardTitle}>
              Their part in the truth
            </h2>
            <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 12 }}>
              <Fact icon={<path d="M12 20h9M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4Z" />}>
                <strong>{plural(contribution.answers, "answer", "answers")}</strong> on {plural(contribution.topics, "topic", "topics")}
              </Fact>
              <Fact icon={<path d="M7 11v9H4v-9zM7 11l4-8a2 2 0 0 1 2 2v4h6a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 17.8 20H7" />}>
                <strong>{plural(contribution.agrees_received, "person agrees", "people agree")}</strong> with them
              </Fact>
              <Fact icon={<><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6 19 19M5 19l1.4-1.4M17.6 6.4 19 5" /></>}>
                <strong>{plural(contribution.supports, "answer backs", "answers back")}</strong> a hard truth
              </Fact>
            </ul>
            {badges.length > 0 && (
              <ul aria-label="Badges" style={{ listStyle: "none", margin: "14px 0 0", padding: 0, display: "flex", flexWrap: "wrap", gap: 8 }}>
                {badges.map((b) => (
                  <li key={b.name} title={b.why} style={{ fontSize: 14, fontWeight: 600, padding: "5px 12px", borderRadius: 999, background: "rgb(255 122 77 / .14)", color: "var(--accent-text)" }}>
                    {`☀ ${b.name}`}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>

        <div style={{ minWidth: 0 }}>
          <PeopleYouMayKnow owner={person.id} />
          <section id="answers" aria-labelledby="answers-title">
            <h2 id="answers-title" className="sw-card" style={{ ...card, ...cardTitle, margin: "0 0 14px", padding: "14px 20px" }}>
              Answers
            </h2>
            {answers.length === 0 && (
              <p className="sw-card" style={{ ...card, margin: 0, fontSize: 17, color: "var(--fg2)" }}>
                {`${person.display_name} hasn't answered anything yet.`}
              </p>
            )}
            <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 14 }}>
              {answers.map((a) => {
                const t = bySlug.get(a.topic_slug);
                const g = t && a.side !== null ? t.groups[a.side] : undefined;
                return (
                  <li key={a.id} className="sw-card sw-stretch-card" style={card}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
                      <Avatar name={person.display_name} size={40} />
                      <p style={{ margin: 0, fontSize: 14, color: "var(--fg3)", lineHeight: 1.35 }}>
                        <strong style={{ fontSize: 15, color: "var(--fg)" }}>{person.display_name}</strong> answered{" "}
                        <Link href={`/topic/${a.topic_slug}`} style={{ fontWeight: 600 }}>
                          {t?.title ?? a.topic_title}
                        </Link>
                        <span style={{ display: "block" }} suppressHydrationWarning>
                          {timeAgo(a.created_at)}
                        </span>
                      </p>
                    </div>
                    <Link href={`/topic/${a.topic_slug}${a.side !== null ? `?group=${a.side}#sides-title` : ""}`} className="hv-color sw-stretch" style={{ display: "block", fontFamily: HEADER_SERIF, fontSize: 24, lineHeight: 1.25, color: "var(--fg)" }}>
                      {a.viewpoint}
                    </Link>
                    <p className="sw-clamp-3" style={{ margin: "6px 0 0", fontSize: 16, lineHeight: 1.5, color: "var(--fg2)" }}>
                      {a.explanation}
                    </p>
                    <p style={{ margin: "12px 0 0", paddingTop: 10, borderTop: "1px solid rgb(var(--fg-rgb) / .12)", display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px 14px", fontSize: 14, color: "var(--fg3)" }}>
                      {g && (
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                          On the side <strong style={{ color: "var(--fg2)" }}>{g.name}</strong>
                          <ClaimBadge kind={g.claim} style={{ fontSize: 11, padding: "3px 8px" }} />
                        </span>
                      )}
                      {a.supports_truth && <span style={{ color: "var(--accent-text)", fontWeight: 600 }}>☀ Backs the hard truth</span>}
                      <span>{plural(a.agrees, "person agrees", "people agree")}</span>
                    </p>
                  </li>
                );
              })}
            </ol>
          </section>
        </div>
      </div>
      <CompactFooter />
    </PageShell>
  );
}
