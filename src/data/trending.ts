/**
 * Home page "Trending" feed, computed from the topic data so every number
 * matches what the topic page shows at its default size. Server-only use
 * (it imports every topic's content).
 */
import type { TrendingTab } from "./content";
import { TOPIC_DATA } from "./topics";
import { answerStats, generateAnswers, plain } from "./topics/answers";
import { DEFAULT_COUNT } from "./topics/types";

const fmt = (n: number) => n.toLocaleString("en-US");
const firstSentence = (s: string) => plain(s).split(/(?<=\.)\s/)[0];

/** Newest topics, newest first (static until topics have creation dates). */
const NEWEST: [slug: string, when: string][] = [
  ["budget-food", "Started today"],
  ["language", "Started yesterday"],
  ["tomatoes", "Started 2 days ago"],
  ["friends", "Started 3 days ago"],
];

export function getTrending(): TrendingTab[] {
  const topics = Object.values(TOPIC_DATA).map((t) => ({ t, s: answerStats(t, generateAnswers(t, DEFAULT_COUNT)) }));
  const groups = topics.flatMap(({ t, s }) => t.groups.map((g, i) => ({ t, g, i, pct: s.perGroup[i].pct })));

  return [
    {
      id: "hottest",
      label: "Hottest hard truths",
      blurb: "The hard truths the most people agree with.",
      items: [...topics]
        .sort((a, b) => b.s.agreePct - a.s.agreePct)
        .slice(0, 4)
        .map(({ t, s }) => ({
          slug: t.slug,
          title: t.title,
          line: firstSentence(t.hardTruth.text),
          stat: `${s.agreePct}% agree · ${fmt(s.total)} answers`,
        })),
    },
    {
      id: "disputed",
      label: "Most disputed right now",
      blurb: "Claims where groups disagree, or the evidence goes against them.",
      items: groups
        .filter((x) => x.g.claim === "disputed")
        .sort((a, b) => b.pct - a.pct)
        .slice(0, 4)
        .map(({ t, g, i, pct }) => ({
          slug: t.slug,
          title: t.title,
          line: `${g.name}.`,
          stat: `${Math.round(pct)}% say it · groups disagree`,
          group: i,
        })),
    },
    {
      id: "little-known",
      label: "Little-known truths",
      blurb: "Backed by evidence, but only a few people mention them.",
      items: groups
        .filter((x) => x.g.claim === "hard-truth")
        .sort((a, b) => a.pct - b.pct)
        .slice(0, 4)
        .map(({ t, g, i, pct }) => ({
          slug: t.slug,
          title: t.title,
          line: `${g.name}.`,
          stat: `Only ${Math.round(pct)}% say it · backed by evidence`,
          group: i,
        })),
    },
    {
      id: "newest",
      label: "Newest topics",
      blurb: "Questions people started most recently.",
      items: NEWEST.map(([slug, when]) => ({
        slug,
        title: TOPIC_DATA[slug].title,
        line: TOPIC_DATA[slug].title,
        stat: `${when} · ${TOPIC_DATA[slug].groups.length} groups so far`,
      })),
    },
  ];
}
