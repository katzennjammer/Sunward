/**
 * Numbers and helpers computed from a topic's real answers. Used on the server
 * (lists, feed) and in the browser (topic page), so both always agree.
 */
import { MIN_ANSWERS, type Answer, type TopicData, type TopicGroup } from "./types";

/** Small fast seeded PRNG (mulberry32). Returns floats in [0, 1). Used for stable layouts. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Strips [brackets] used to mark key words. */
export const plain = (s: string) => s.replace(/\[|\]/g, "");

/** First sentence, plain text. */
export const firstSentence = (s: string) => plain(s).split(/(?<=\.)\s/)[0];

export function key0Regex(topic: Pick<TopicData, "key0">) {
  try {
    return new RegExp(topic.key0.match, "i");
  } catch {
    return /$^/;
  }
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Matches any of the key 1 words ("snacking / eating late" → snacking|eating late). */
export function key1Regex(topic: Pick<TopicData, "key1">) {
  const words = topic.key1.word
    .split("/")
    .map((w) => w.trim())
    .filter(Boolean);
  return words.length ? new RegExp(words.map(escapeRe).join("|"), "i") : /$^/;
}

/** Wraps the first match of `re` in [brackets] so <Marked> highlights it. */
export function markFirst(text: string, re: RegExp) {
  const m = re.exec(text);
  if (!m || !m[0]) return text.replace(/\[|\]/g, "");
  const clean = (s: string) => s.replace(/\[|\]/g, "");
  return clean(text.slice(0, m.index)) + "[" + clean(m[0]) + "]" + clean(text.slice(m.index + m[0].length));
}

/** "Nurse or doctor" → "nurses and doctors", "Fisherman" → "fishermen", for labels like "from nurses". */
export function rolePlural(role: string) {
  const r = role.trim();
  const special: Record<string, string> = {
    Retired: "retired people",
    Fisherman: "fishermen",
    Coach: "coaches",
    "Nurse or doctor": "nurses and doctors",
    Other: "other people",
  };
  if (special[r]) return special[r];
  return r.toLowerCase() + (r.endsWith("s") ? "" : "s");
}

const STOP = new Set(["i", "a", "an", "the", "to", "and", "or", "of", "it", "is", "my", "me", "you", "your", "in", "on", "for", "do", "be", "that", "this", "with", "just", "so", "but", "not", "are", "at", "as"]);
const words = (s: string) =>
  s
    .toLowerCase()
    .split(/[^a-z0-9']+/)
    .filter((w) => w.length > 2 && !STOP.has(w))
    .map((w) => w.replace(/(ing|ed|es|s)$/, ""));

/** Closest side to free text, by shared words with the side's name, key words and summary (-1 if none). */
export function closestGroup(topic: { groups: Pick<TopicGroup, "name" | "keywords" | "summary">[] }, text: string): number {
  const q = new Set(words(text));
  if (!q.size) return -1;
  let best = -1;
  let bestScore = 0;
  topic.groups.forEach((g, i) => {
    const bag = words([g.name, g.keywords.join(" "), g.summary].join(" "));
    const strong = words(g.name + " " + g.keywords.join(" "));
    const score = bag.reduce((n, w) => n + (q.has(w) ? 1 : 0), 0) + strong.filter((w) => q.has(w)).length * 3;
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  });
  return best;
}

/** Numbers shown on the topic page, in lists and in the feed. */
export function answerStats(topic: TopicData, answers: Answer[]) {
  const perGroup = topic.groups.map(() => ({ count: 0, key0: 0, agrees: 0 }));
  const roles = new Set<string>();
  const k1 = key1Regex(topic);
  const k1Groups = new Set<number>();
  let key0 = 0;
  let placed = 0;
  for (const a of answers) {
    if (a.role) roles.add(a.role);
    if (a.key0) key0++;
    const g = perGroup[a.group];
    if (!g) continue;
    placed++;
    g.count++;
    g.agrees += a.agree;
    if (a.key0) g.key0++;
    if (k1.test(a.text)) k1Groups.add(a.group);
  }
  const total = answers.length;
  return {
    total,
    key0,
    agreePct: total ? Math.round((key0 / total) * 100) : 0,
    /** Enough answers to show agreement numbers. */
    enough: total >= MIN_ANSWERS,
    kindsOfPeople: roles.size,
    /** Sides where at least half of (3 or more) answers mention the key idea. */
    key0Sides: perGroup.filter((g) => g.count >= 3 && g.key0 / g.count >= 0.5).length,
    /** Sides with at least one answer mentioning key 1. */
    key1Sides: k1Groups.size,
    perGroup: perGroup.map((g) => ({ ...g, pct: placed ? (g.count / placed) * 100 : 0 })),
  };
}
export type AnswerStats = ReturnType<typeof answerStats>;

/** Each side's most agreed-with answer (newest first on a tie), or null. */
export function topAnswers(topic: TopicData, answers: Answer[]): (Answer | null)[] {
  const best: (Answer | null)[] = topic.groups.map(() => null);
  for (const a of answers) {
    const cur = best[a.group];
    if (a.group < 0 || a.group >= best.length) continue;
    if (!cur || a.agree > cur.agree || (a.agree === cur.agree && a.createdAt > cur.createdAt)) best[a.group] = a;
  }
  return best;
}

/** What a side's cover shows instead of any one person's answer: who says it, and who said it first. */
export type SideCover = { first: Answer | null; roles: string; count: number };

export function sideCovers(topic: TopicData, answers: Answer[]): SideCover[] {
  return topic.groups.map((_, i) => {
    const mine = answers.filter((a) => a.group === i);
    const first = mine.reduce<Answer | null>((f, a) => (!f || a.createdAt < f.createdAt ? a : f), null);
    const byRole = new Map<string, number>();
    for (const a of mine) if (a.role) byRole.set(a.role, (byRole.get(a.role) ?? 0) + 1);
    const roles = [...byRole.entries()]
      .sort((x, y) => y[1] - x[1])
      .slice(0, 3)
      .map(([r, n]) => `${n} ${n === 1 ? r.toLowerCase() : rolePlural(r)}`)
      .join(", ");
    return { first, roles, count: mine.length };
  });
}
