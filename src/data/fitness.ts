/**
 * TEST DATA for the "Explore answers in 3D" view.
 *
 * There is no AI grouping yet, so the topic "How do I get fit?" gets six
 * hand-written groups and a seeded generator that builds short, varied
 * answers from sentence fragments. Same size + same seed = same answers, so
 * the 3D layout is stable between visits. Swap `generateAnswers` for a real
 * query later; the `Answer` / `ExploreTopic` shapes are the contract.
 */

/** How a claim is labelled. See CLAIM_LABELS for the wording. */
export type ClaimKind = "hard-truth" | "popular" | "disputed";

export const CLAIM_LABELS: Record<ClaimKind, { label: string; explain: string }> = {
  "hard-truth": { label: "Hard truth", explain: "Shared across groups and backed by evidence." },
  popular: { label: "Popular belief", explain: "Many people say it, but there is no strong evidence." },
  disputed: { label: "Disputed ?", explain: "Groups disagree, or the evidence goes against it." },
};

export type ExploreGroup = {
  name: string;
  /** Share of all answers, in percent (all groups add up to 100). */
  weight: number;
  summary: string;
  keywords: string[];
  claim: ClaimKind;
  /** Why the group has its label (shown in the panel). */
  claimNote: string;
  /** Chance that an answer in this group mentions key 0. */
  key0Rate: number;
  /** Things people in this group do, in base verb form ("take the stairs"). */
  actions: string[];
  /** Endings used when the answer does NOT mention key 0. */
  tails: string[];
  /** Optional second sentences. */
  extras: string[];
};

export type Answer = {
  id: number;
  /** Index into `ExploreTopic.groups`. */
  group: number;
  text: string;
  /** Mentions the key 0 idea (consistency / doing it regularly). */
  key0: boolean;
};

export type ExploreTopic = {
  slug: string;
  title: string;
  hardTruth: { text: string; claim: ClaimKind; note: string };
  key0: { word: string; idea: string };
  groups: ExploreGroup[];
};

export const ANSWER_COUNTS = [100, 1000, 10000] as const;
export type AnswerCount = (typeof ANSWER_COUNTS)[number];

/* ---------------------------------------------------------------- Topic */

export const GET_FIT: ExploreTopic = {
  slug: "get-fit",
  title: "How do I get fit?",
  hardTruth: {
    text: "Fitness comes from moving regularly, in small amounts you can keep up for months. Doing it consistently matters more than which plan you pick.",
    claim: "hard-truth",
    note: "Every group mentions doing it regularly, and long-term exercise studies agree that consistency predicts results.",
  },
  key0: { word: "consistency", idea: "doing it regularly" },
  groups: [
    {
      name: "Move a little every day",
      weight: 22,
      summary: "Fit comes from everyday movement, like walking, stairs and chores, not from the gym.",
      keywords: ["walking", "stairs", "daily steps", "sitting less"],
      claim: "hard-truth",
      claimNote: "Said in every age group, and step-count studies back it up.",
      key0Rate: 0.9,
      actions: [
        "take the stairs instead of the lift",
        "walk to the shop instead of driving",
        "get off the bus one stop early",
        "stand up and stretch every hour",
        "go for a short walk after dinner",
        "dance in the kitchen while cooking",
        "cycle to work",
        "walk during phone calls",
        "play outside with the kids",
        "do the gardening by hand",
        "park at the far end of the car park",
        "walk the dog the long way round",
      ],
      tails: [
        "when I get the chance",
        "and it adds up more than you think",
        "because the gym never stuck for me",
        "so I sit less",
        "since my knees don't like running",
        "and count it as exercise",
      ],
      extras: [
        "It's free and you can start today.",
        "Ten minutes is better than nothing.",
        "You don't need special clothes for it.",
        "My step counter keeps me honest.",
        "Sitting all day was my real problem.",
      ],
    },
    {
      name: "Build strength",
      weight: 18,
      summary: "Lifting, push-ups and carrying heavy things keep muscles and bones strong at any age.",
      keywords: ["weights", "push-ups", "muscle", "bones"],
      claim: "hard-truth",
      claimNote: "Strength training has strong evidence, and most groups mention it.",
      key0Rate: 0.75,
      actions: [
        "lift weights",
        "do push-ups and squats at home",
        "carry the shopping instead of using a trolley",
        "use resistance bands in front of the TV",
        "do a short bodyweight routine",
        "train with a friend at the gym",
        "do heavy farm work",
        "do pull-ups on a bar in the doorway",
        "add a little more weight when it feels easy",
      ],
      tails: [
        "and back pain often goes away",
        "because muscle protects your joints",
        "since strong legs keep you independent when you're old",
        "even with light weights",
        "and keep it simple",
      ],
      extras: [
        "Good form matters more than heavy weights.",
        "Strength makes everything else easier.",
        "Start with your own body weight.",
        "Rest a day between hard sessions.",
        "It also helps your bones.",
      ],
    },
    {
      name: "Get your heart working",
      weight: 15,
      summary: "Cardio such as running, swimming or cycling until you're out of breath builds stamina.",
      keywords: ["running", "swimming", "out of breath", "stamina"],
      claim: "popular",
      claimNote: "Lots of people say it. The evidence is good, but the groups disagree about how hard you need to go.",
      key0Rate: 0.72,
      actions: [
        "run until I'm out of breath",
        "swim a few lengths",
        "cycle up hills",
        "do intervals on the rowing machine",
        "skip rope for a few minutes",
        "walk fast enough that talking is hard",
        "join a dance class",
        "play football with friends",
        "hike in the hills",
      ],
      tails: [
        "and stamina builds fast",
        "because your heart is a muscle too",
        "since it clears the head",
        "but I started very slowly",
        "and the stairs get easier",
      ],
      extras: [
        "Get a bit out of breath, not exhausted.",
        "A running app helped me start.",
        "Mix it up so you don't get bored.",
        "My resting heart rate dropped a lot.",
      ],
    },
    {
      name: "Eat to fuel your body",
      weight: 17,
      summary: "What you eat decides how much energy you have to move and how well you recover.",
      keywords: ["protein", "vegetables", "water", "energy"],
      claim: "disputed",
      claimNote: "The groups disagree on what to eat: high protein, low carb, or just less processed food.",
      key0Rate: 0.6,
      actions: [
        "eat more protein",
        "cook at home instead of buying takeaway",
        "drink water before every meal",
        "cut out sugary drinks",
        "eat a proper breakfast",
        "fill half the plate with vegetables",
        "keep snacks out of the house",
        "eat a banana before training",
        "stop eating late at night",
      ],
      tails: [
        "because you can't out-train a bad diet",
        "and energy goes way up",
        "since food is fuel",
        "but I still have treats",
        "and skip the expensive supplements",
      ],
      extras: [
        "Low carb works for me, but not for my sister.",
        "Protein shakes are not necessary.",
        "Keep it boring and simple.",
        "Fruit is the best snack.",
        "I plan meals on Sunday.",
      ],
    },
    {
      name: "Rest and sleep",
      weight: 14,
      summary: "Muscles get stronger while you rest, so sleep and rest days count as training.",
      keywords: ["sleep", "rest days", "recovery", "stress"],
      claim: "popular",
      claimNote: "Many people say it. The evidence for sleep is solid, but the claims about rest days vary a lot.",
      key0Rate: 0.65,
      actions: [
        "sleep at least seven hours",
        "take a rest day after hard training",
        "go to bed before midnight",
        "stretch before sleeping",
        "put the phone away an hour before bed",
        "take a nap after night shifts",
        "ease off when muscles are sore",
        "walk gently on rest days",
      ],
      tails: [
        "because muscles grow while you rest",
        "since tired training leads to injuries",
        "and injuries happen less",
        "and it changed everything",
        "even though it feels lazy",
      ],
      extras: [
        "Overtraining set me back months.",
        "Stress makes recovery slower.",
        "Rest is part of the plan, not a break from it.",
        "Coffee after 3pm ruined my sleep.",
      ],
    },
    {
      name: "Start small, stay consistent",
      weight: 14,
      summary: "Tiny habits you keep for months beat big plans you give up after two weeks.",
      keywords: ["habits", "routine", "small steps", "patience"],
      claim: "hard-truth",
      claimNote: "This is the key 0 idea itself, and research on habits supports it.",
      key0Rate: 0.95,
      actions: [
        "start with five minutes",
        "do one push-up and build from there",
        "put out running shoes the night before",
        "write workouts on a calendar",
        "pick a sport that is actually fun",
        "set a tiny goal I can't fail",
        "train with a friend at a fixed time",
        "add one small thing each week",
      ],
      tails: [
        "and stop waiting for motivation",
        "because big plans never lasted",
        "since starting is the hardest part",
        "and forget about being perfect",
        "and be patient with yourself",
      ],
      extras: [
        "Motivation fades, routines don't.",
        "Missing one day is fine; missing two starts a new habit.",
        "Progress takes months, not weeks.",
        "Small wins kept me going.",
      ],
    },
  ],
};

const EXPLORE_TOPICS: Record<string, ExploreTopic> = { [GET_FIT.slug]: GET_FIT };

export function getExploreTopic(slug: string): ExploreTopic | undefined {
  return EXPLORE_TOPICS[slug];
}

/* ------------------------------------------------------------ Generator */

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

// Openers that all take a base-form verb after them ("I take…", "Try to take…").
const OPENERS = [
  "I",
  "Honestly, I",
  "What worked for me: I",
  "Try to",
  "My advice is to",
  "Just",
  "My doctor told me to",
  "At 60, I",
  "As a nurse, I tell people to",
  "My grandmother taught me to",
  "After my injury I learned to",
  "Since the kids were born I",
  "The trick is to",
  "Like most farmers, I",
];

// Endings that carry the key 0 idea (consistency / doing it regularly).
const KEY0_TAILS = [
  "every single day",
  "as a daily habit",
  "on most days, no matter what",
  "at the same time each day",
  "even on busy days",
  "three times a week, every week",
  "regularly, not just when I feel like it",
  "and keep doing it for months",
];
const KEY0_EXTRAS = [
  "Consistency beats intensity.",
  "Doing it regularly is what made the difference.",
  "It only works if you keep it up.",
  "The routine matters more than the workout.",
];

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

/**
 * Generates `count` test answers spread across the topic's groups by weight.
 * Deterministic for a given topic, count and seed.
 */
export function generateAnswers(topic: ExploreTopic, count: number, seed = 20261003): Answer[] {
  const rnd = seededRandom(seed + count);
  const counts = splitCounts(
    count,
    topic.groups.map((g) => g.weight),
  );
  const groupOf: number[] = [];
  counts.forEach((c, g) => {
    for (let i = 0; i < c; i++) groupOf.push(g);
  });
  // Shuffle so ids don't run group by group.
  for (let i = groupOf.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [groupOf[i], groupOf[j]] = [groupOf[j], groupOf[i]];
  }

  return groupOf.map((g, i) => {
    const grp = topic.groups[g];
    const key0 = rnd() < grp.key0Rate;
    const opener = pick(rnd, OPENERS);
    const action = pick(rnd, grp.actions);
    const tail = key0 ? pick(rnd, KEY0_TAILS) : pick(rnd, grp.tails);
    let text = `${opener} ${action} ${tail}.`;
    text = text[0].toUpperCase() + text.slice(1);
    const r = rnd();
    if (r < 0.45) text += " " + pick(rnd, grp.extras);
    else if (key0 && r < 0.6) text += " " + pick(rnd, KEY0_EXTRAS);
    return { id: i + 1, group: g, text, key0 };
  });
}

/** Per-group and overall numbers shown in the panel and the agreement meter. */
export function answerStats(topic: ExploreTopic, answers: Answer[]) {
  const perGroup = topic.groups.map(() => ({ count: 0, key0: 0 }));
  let key0 = 0;
  for (const a of answers) {
    perGroup[a.group].count++;
    if (a.key0) {
      perGroup[a.group].key0++;
      key0++;
    }
  }
  const total = answers.length;
  return {
    total,
    key0,
    agreePct: total ? Math.round((key0 / total) * 100) : 0,
    perGroup: perGroup.map((g) => ({ ...g, pct: total ? (g.count / total) * 100 : 0 })),
  };
}
export type AnswerStats = ReturnType<typeof answerStats>;
