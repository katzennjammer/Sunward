/**
 * TEST DATA generator. Builds 100 / 1,000 / 10,000 answers for a topic from
 * its groups' hand-written sentences ("says" + optional "why"), gives each a
 * person (role, name, age), a source and an agree count. Same topic + size +
 * seed always gives the same answers, so layouts are stable between visits.
 *
 * Every combination of sentences is used once before any repeats; repeats
 * get a different opener ("Honestly, …") and a different person.
 */
import type { Answer, TopicData } from "./types";

/** Small fast seeded PRNG (mulberry32). Returns floats in [0, 1). */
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

const pick = <T,>(rnd: () => number, list: readonly T[]): T => list[Math.floor(rnd() * list.length)];

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Splits `total` across `weights` so the counts add up exactly (largest remainder). */
export function splitCounts(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  const raw = weights.map((w) => (total * w) / sum);
  const counts = raw.map(Math.floor);
  let left = total - counts.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => [r - Math.floor(r), i] as const).sort((a, b) => b[0] - a[0]);
  for (let k = 0; left > 0; k++, left--) counts[order[k % order.length][1]]++;
  return counts;
}

/* ---------------------------------------------------------------- people */

const ROLES: [role: string, minAge: number, maxAge: number, weight: number][] = [
  ["Student", 15, 26, 14],
  ["Parent", 28, 50, 12],
  ["Grandparent", 60, 88, 7],
  ["Teacher", 25, 64, 6],
  ["Farmer", 22, 75, 5],
  ["Fisherman", 20, 70, 3],
  ["Nurse", 23, 62, 6],
  ["Doctor", 29, 68, 3],
  ["Professor", 35, 72, 3],
  ["Office worker", 22, 63, 12],
  ["Factory worker", 19, 64, 6],
  ["Shop owner", 26, 70, 5],
  ["Driver", 24, 66, 4],
  ["Cook", 20, 65, 4],
  ["Coach", 22, 60, 3],
  ["Retired", 62, 90, 7],
];
const ROLE_TOTAL = ROLES.reduce((a, r) => a + r[3], 0);

const NAMES = [
  "Mia", "Rosa", "Tomás", "Kofi", "Lena", "Sam", "Aisha", "Ben", "Chen", "Dara", "Elif", "Femi", "Grace", "Hugo",
  "Ines", "Jamal", "Kai", "Lucia", "Mateo", "Nadia", "Omar", "Priya", "Quinn", "Ravi", "Sofia", "Tariq", "Uma",
  "Viktor", "Wen", "Yara", "Zoe", "Amara", "Bao", "Carmen", "Diego", "Emeka", "Farah", "Gabriel", "Hana", "Ivan",
  "Joy", "Kenji", "Leila", "Marco", "Nia", "Olu", "Pedro", "Rania", "Sven", "Thandi", "Ana", "Jonas", "Maya",
  "Noah", "Lin", "Ade", "Eva", "Arjun", "Mei", "Luis",
];

/** "Nurse" → "nurses", "Retired" → "retired people", for labels like "from nurses". */
export function rolePlural(role: string) {
  if (role === "Retired") return "retired people";
  if (role === "Fisherman") return "fishermen";
  if (role === "Coach") return "coaches";
  return role.toLowerCase() + "s";
}

export type Person = { id: number; name: string; role: string; age: number };

/**
 * Test person #id. Always the same name, role and age for the same id, so a
 * person is recognisable across topics (profiles, follows).
 */
export function personById(id: number): Person {
  const p = person(seededRandom(0x5eed + id * 2654435761));
  return { id, ...p };
}

/**
 * Who wrote the k-th answer of a topic at a given size: the people 0…count-1,
 * in a different order per topic. Everyone in that range answers every topic
 * exactly once (one answer per person per topic). 7919 is prime, so the
 * stride visits every id.
 */
const personForAnswer = (slug: string, count: number, k: number) => (hash(slug) + k * 7919) % count;

function person(rnd: () => number) {
  let r = rnd() * ROLE_TOTAL;
  let role = ROLES[0];
  for (const x of ROLES) {
    r -= x[3];
    if (r <= 0) {
      role = x;
      break;
    }
  }
  return { role: role[0], name: pick(rnd, NAMES), age: role[1] + Math.floor(rnd() * (role[2] - role[1] + 1)) };
}

/* ---------------------------------------------------------------- answers */

// Openers for repeated sentence combinations. Each is followed by the sentence with a lower-cased first letter
// (except "I"), e.g. "Honestly, cutting soda…".
const OPENERS = ["Honestly, ", "For me, ", "In my experience, ", "From what I've seen, ", "Simple: ", "Truth is, "];

function reword(text: string, round: number) {
  if (round === 0) return text;
  const opener = OPENERS[(round - 1) % OPENERS.length];
  const first = /^I\b/.test(text) ? text : text[0].toLowerCase() + text.slice(1);
  return opener + first;
}

/** Strips [brackets] used to mark keywords. */
export const plain = (s: string) => s.replace(/\[|\]/g, "");

export function key0Regex(topic: TopicData) {
  return new RegExp(topic.key0.match, "i");
}

/** Generates `count` test answers spread across the topic's groups by weight. */
export function generateAnswers(topic: TopicData, count: number, seed = 20261003): Answer[] {
  const rnd = seededRandom(seed + count + hash(topic.slug));
  const re = key0Regex(topic);
  const counts = splitCounts(
    count,
    topic.groups.map((g) => g.weight),
  );

  // Per group: every says × (why | nothing) combination, in a shuffled order.
  const combos = topic.groups.map((g) => {
    const list: [number, number][] = [];
    g.says.forEach((_, s) => {
      list.push([s, -1]);
      g.why.forEach((__, w) => list.push([s, w]));
    });
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  });
  const used = topic.groups.map(() => 0);

  const groupOf: number[] = [];
  counts.forEach((c, g) => {
    for (let i = 0; i < c; i++) groupOf.push(g);
  });
  for (let i = groupOf.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [groupOf[i], groupOf[j]] = [groupOf[j], groupOf[i]];
  }

  // Per group: chance to add a key-0 closing line to an answer that doesn't mention key 0 yet, so the group
  // reaches its target (hard-truth groups a bit above the topic target, disputed ones well below).
  const fill = topic.groups.map((g, gi) => {
    const shift = g.claim === "hard-truth" ? 0.08 : g.claim === "disputed" ? -0.22 : -0.04;
    const target = Math.min(0.95, Math.max(0.15, topic.key0.share + shift));
    const base = combos[gi].filter(([s, w]) => re.test(w < 0 ? g.says[s] : `${g.says[s]} ${g.why[w]}`)).length / combos[gi].length;
    return base >= target ? 0 : (target - base) / (1 - base);
  });

  const maxAgree = Math.max(6, Math.round(count / 25));
  return groupOf.map((g, i) => {
    const grp = topic.groups[g];
    const list = combos[g];
    const k = used[g]++;
    const [s, w] = list[k % list.length];
    let base = w < 0 ? grp.says[s] : `${grp.says[s]} ${grp.why[w]}`;
    if (!re.test(base) && rnd() < fill[g]) base += " " + pick(rnd, topic.key0.lines);
    const text = reword(base, Math.floor(k / list.length));
    const who = personById(personForAnswer(topic.slug, count, i));
    const source = grp.sources.length && rnd() < 0.22 ? pick(rnd, grp.sources) : null;
    return {
      id: i + 1,
      group: g,
      text,
      key0: re.test(text),
      person: who.id,
      name: who.name,
      role: who.role,
      age: who.age,
      source,
      agree: Math.round(rnd() ** 3 * maxAgree),
    };
  });
}

/** Numbers shown on the topic page and in the Trending feed. */
export function answerStats(topic: TopicData, answers: Answer[]) {
  const perGroup = topic.groups.map(() => ({ count: 0, key0: 0 }));
  const roles = new Set<string>();
  let key0 = 0;
  for (const a of answers) {
    perGroup[a.group].count++;
    roles.add(a.role);
    if (a.key0) {
      perGroup[a.group].key0++;
      key0++;
    }
  }
  const total = answers.length;
  const re = key0Regex(topic);
  return {
    total,
    key0,
    agreePct: total ? Math.round((key0 / total) * 100) : 0,
    kindsOfPeople: roles.size,
    /** Groups whose featured person mentions key 0. */
    key0Sides: topic.groups.filter((g) => re.test(plain(g.side.text))).length,
    key1Sides: topic.groups.filter((g) => g.side.k1).length,
    perGroup: perGroup.map((g, i) => ({
      ...g,
      pct: total ? (g.count / total) * 100 : 0,
      /** People who agree with the group's featured person. */
      sideAgree: Math.round(g.count * topic.groups[i].side.agreeShare),
    })),
  };
}
export type AnswerStats = ReturnType<typeof answerStats>;
