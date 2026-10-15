"use client";

import Link from "next/link";
import { usePrefs } from "@/components/PrefsProvider";
import { PersonLink } from "@/components/PersonLink";
import { Avatar, FollowButton } from "@/components/explore/panels";
import { countryName } from "@/data/countries";
import { topicHref } from "@/data/content";
import { sortTopics, topicStatLine, type FeedPerson, type TopicListItem } from "@/data/topics/list";

/**
 * The right-hand column of the home feed on wide screens. Kept short on
 * purpose: one welcome box for visitors, the most backed topics, and (signed
 * in) a few people to follow.
 */
export function HomeRail({ topics, signedIn }: { topics: TopicListItem[]; signedIn: boolean }) {
  const { user, openSignin } = usePrefs();
  // Only topics people have answered: an empty topic isn't "backed" by anyone.
  const top = sortTopics(topics.filter((t) => t.answers > 0), "top").slice(0, 5);

  // People who answered, most agreed-with first, without repeats or yourself.
  const seen = new Set<string>(user ? [user.id] : []);
  const people: FeedPerson[] = [];
  for (const t of sortTopics(topics, "hot"))
    for (const p of [t.top, ...(t.voices ?? [])])
      if (p && !seen.has(p.id) && people.length < 4) {
        seen.add(p.id);
        people.push(p);
      }

  return (
    <div className="sw-rail">
      {!signedIn && (
        <section className="sw-card sw-rail-box" aria-labelledby="rail-new">
          <h2 id="rail-new" className="sw-rail-title">
            New to Sunward?
          </h2>
          <p style={{ margin: "6px 0 14px", fontSize: 15, lineHeight: 1.5, color: "var(--fg2)" }}>
            Ask anything, share what you know from your own life, and see which answers hold up.
          </p>
          <button type="button" className="hv-accent-bg sw-rail-cta" onClick={() => openSignin()}>
            Join Sunward
          </button>
        </section>
      )}

      {top.length > 0 && (
        <section className="sw-card sw-rail-box" aria-labelledby="rail-top">
          <h2 id="rail-top" className="sw-rail-title">
            Most backed right now
          </h2>
          <ol className="sw-rail-list">
            {top.map((t, i) => (
              <li key={t.slug}>
                <span className="sw-rail-num">{i + 1}</span>
                <span style={{ minWidth: 0 }}>
                  <Link href={topicHref(t.slug)}>{t.title}</Link>
                  <span className="sw-rail-sub">{topicStatLine(t)}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {signedIn && people.length > 0 && (
        <section className="sw-card sw-rail-box" aria-labelledby="rail-people">
          <h2 id="rail-people" className="sw-rail-title">
            People to follow
          </h2>
          <ul className="sw-rail-list">
            {people.map((p) => (
              <li key={p.id} style={{ alignItems: "center" }}>
                <PersonLink person={p} style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0, color: "var(--fg)" }}>
                  <Avatar name={p.name} size={34} />
                  <span style={{ display: "grid", minWidth: 0 }}>
                    <span style={{ fontWeight: 700, fontSize: 15 }}>{p.name}</span>
                    <span className="sw-rail-sub">{[p.role, countryName(p.country)].filter(Boolean).join(" · ") || "Member"}</span>
                  </span>
                </PersonLink>
                <span style={{ marginLeft: "auto" }}>
                  <FollowButton person={p.id} name={p.name} style={{ fontSize: 13, padding: "5px 12px" }} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
