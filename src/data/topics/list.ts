/**
 * Topic list items for the feed, cards, search results and the All topics
 * page: a topic plus its live numbers from the database (`topic_stats()`).
 * Pure functions, safe on the server and in the browser.
 */
import { firstSentence } from "./stats";
import { MIN_ANSWERS, type ClaimKind, type TopicData, type TruthStatus } from "./types";

/** One row of `topic_stats()`. */
export type TopicStat = {
  answers: number;
  /** Answers per side, in side order. */
  sides: number[];
  /** Answers that mention the hard truth's key idea. */
  supports: number;
  followers: number;
  weekAnswers: number;
  lastAnswerAt: string | null;
  /** One voice per person on the hard truth (answers and I agree / I disagree). */
  people: number;
  backing: number;
  disagree: number;
  truthStatus: TruthStatus;
  truthStatusSince: string | null;
};

export const emptyStat = (sides: number): TopicStat => ({
  answers: 0,
  sides: Array.from({ length: sides }, () => 0),
  supports: 0,
  followers: 0,
  weekAnswers: 0,
  lastAnswerAt: null,
  people: 0,
  backing: 0,
  disagree: 0,
  truthStatus: "draft",
  truthStatusSince: null,
});

/** Someone who answered a topic, for the feed ("Top answer by…", "Priya, Chen and 34 others answered"). */
export type FeedPerson = { id: string; name: string; role: string | null; country: string | null };
export type FeedAnswer = FeedPerson & { answerId: number; viewpoint: string; agrees: number };

export type TopicListItem = {
  slug: string;
  title: string;
  category: string;
  health: boolean;
  answers: number;
  /** Enough people to show agreement numbers. */
  enough: boolean;
  /** Share of people who back the hard truth, or null until there are enough of them. */
  agreePct: number | null;
  /** How the hard truth stands, and since when (the later of: reached this standing, reworded). */
  status: TruthStatus;
  heldSince: string | null;
  people: number;
  /** People who back the hard truth (answers saying it, plus "I agree"). */
  backing: number;
  disagree: number;
  groups: number;
  sideNames: string[];
  perSide: number[];
  disputedSides: number;
  /** First sentence of the hard truth, plain text. */
  hardTruth: string;
  claim: ClaimKind;
  followers: number;
  weekAnswers: number;
  createdAt: string | null;
  truthUpdatedAt: string | null;
  /** Newest of: last answer, hard-truth update. */
  lastActivity: string | null;
  /** Decorative painting (the first side's). */
  img: string | null;
  pos: string | null;
  /** The most agreed-with answer and a few more people who answered (feed only). */
  top?: FeedAnswer | null;
  voices?: FeedPerson[];
};

const latest = (...dates: (string | null)[]) =>
  dates.filter((d): d is string => !!d).sort().at(-1) ?? null;

export function toListItem(t: TopicData, s: TopicStat | undefined): TopicListItem {
  const stat = s ?? emptyStat(t.groups.length);
  const enough = stat.people >= MIN_ANSWERS;
  return {
    slug: t.slug,
    title: t.title,
    category: t.category,
    health: t.health,
    answers: stat.answers,
    enough,
    agreePct: enough ? Math.round((stat.backing / stat.people) * 100) : null,
    status: stat.truthStatus,
    heldSince: latest(stat.truthStatusSince, t.truthUpdatedAt),
    people: stat.people,
    backing: stat.backing,
    disagree: stat.disagree,
    groups: t.groups.length,
    sideNames: t.groups.map((g) => g.name),
    perSide: t.groups.map((_, i) => stat.sides[i] ?? 0),
    disputedSides: t.groups.filter((g) => g.claim === "disputed").length,
    hardTruth: firstSentence(t.hardTruth.text),
    claim: t.hardTruth.claim,
    followers: stat.followers,
    weekAnswers: stat.weekAnswers,
    createdAt: t.createdAt,
    truthUpdatedAt: t.truthUpdatedAt,
    lastActivity: latest(stat.lastAnswerAt, t.truthUpdatedAt),
    img: t.groups[0]?.img ?? null,
    pos: t.groups[0]?.pos ?? null,
  };
}

const fmt = (n: number) => n.toLocaleString("en-US");

/** "214 answers · 76% agree", "12 answers so far", "No answers yet". */
export function topicStatLine(t: Pick<TopicListItem, "answers" | "agreePct">) {
  if (t.agreePct !== null) return `${fmt(t.answers)} answers · ${t.agreePct}% back it`;
  if (t.answers > 0) return `${fmt(t.answers)} ${t.answers === 1 ? "answer" : "answers"} so far`;
  return "No answers yet";
}

/** "2 days ago", "just now", "3 weeks ago". */
export function timeAgo(iso: string | null, now = Date.now()) {
  if (!iso) return "";
  const s = Math.max(0, (now - new Date(iso).getTime()) / 1000);
  const units: [number, string][] = [
    [60 * 60 * 24 * 365, "year"],
    [60 * 60 * 24 * 30, "month"],
    [60 * 60 * 24 * 7, "week"],
    [60 * 60 * 24, "day"],
    [60 * 60, "hour"],
    [60, "minute"],
  ];
  for (const [size, name] of units) {
    const n = Math.floor(s / size);
    if (n >= 1) return `${n} ${name}${n === 1 ? "" : "s"} ago`;
  }
  return "just now";
}

export type FeedSort = "hot" | "new" | "top" | "reliable" | "disputed";

/** "3 months", "1 year", "2 days": how long a standing has held. */
export function heldFor(iso: string | null, now = Date.now()) {
  return timeAgo(iso, now).replace(/ ago$/, "").replace("just now", "today");
}

/** Orders topics for the home feed. */
export function sortTopics(list: TopicListItem[], sort: FeedSort): TopicListItem[] {
  const by = <T,>(f: (t: TopicListItem) => T) => f;
  const recent = (iso: string | null, days: number) => !!iso && Date.now() - new Date(iso).getTime() < days * 864e5;
  const score = {
    // Activity this week, followers, a fresh hard truth, then size.
    hot: by((t) => t.weekAnswers * 3 + t.followers + (recent(t.truthUpdatedAt, 7) ? 10 : 0) + t.answers * 0.2),
    new: by((t) => (t.createdAt ? new Date(t.createdAt).getTime() : 0)),
    // Measured agreement first (strongest hard truths), then the most answered.
    top: by((t) => (t.agreePct ?? -1) * 1e6 + t.answers),
    // Hard truths that have held longest (fewest people disagreeing), then popular beliefs.
    reliable: by((t) => {
      const rank = { hard_truth: 3, popular: 2, disputed: 1, draft: 0 }[t.status];
      const days = t.heldSince ? (Date.now() - new Date(t.heldSince).getTime()) / 864e5 : 0;
      return rank * 1e9 + days * 1e3 - t.disagree;
    }),
    // Closest to a split when measured; otherwise the most disputed sides.
    disputed: by((t) => (t.agreePct !== null ? 1e6 - Math.abs(t.agreePct - 50) * 1e3 : t.disputedSides * 100 + t.answers)),
  }[sort];
  return [...list].sort((a, b) => score(b) - score(a) || (b.lastActivity ?? "").localeCompare(a.lastActivity ?? "") || a.title.localeCompare(b.title));
}
