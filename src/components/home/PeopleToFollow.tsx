"use client";

import { usePrefs } from "@/components/PrefsProvider";
import { PersonLink } from "@/components/PersonLink";
import { Avatar, FollowButton } from "@/components/explore/panels";
import { countryName } from "@/data/countries";
import { sortTopics, type FeedPerson, type TopicListItem } from "@/data/topics/list";

/** A row of people who answered (most agreed-with first), to follow or message from their profile card. */
export function PeopleToFollow({ topics }: { topics: TopicListItem[] }) {
  const { user } = usePrefs();
  const seen = new Set<string>(user ? [user.id] : []);
  const people: FeedPerson[] = [];
  for (const t of sortTopics(topics, "hot"))
    for (const p of [t.top, ...(t.voices ?? [])])
      if (p && !seen.has(p.id) && people.length < 4) {
        seen.add(p.id);
        people.push(p);
      }
  if (!people.length) return null;

  return (
    <section className="sw-card sw-mag-people" aria-labelledby="people-title">
      <h2 id="people-title" style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>
        People to follow
      </h2>
      <ul>
        {people.map((p) => (
          <li key={p.id}>
            <PersonLink person={p} style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0, color: "var(--fg)" }}>
              <Avatar name={p.name} id={p.id} size={36} />
              <span style={{ display: "grid", minWidth: 0 }}>
                <span style={{ fontWeight: 700, fontSize: 15 }}>{p.name}</span>
                <span style={{ fontSize: 13, color: "var(--fg3)" }}>{[p.role, countryName(p.country)].filter(Boolean).join(" · ") || "Member"}</span>
              </span>
            </PersonLink>
            <span style={{ marginLeft: "auto" }}>
              <FollowButton person={p.id} name={p.name} style={{ fontSize: 13, padding: "5px 12px" }} />
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
