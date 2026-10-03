/**
 * Demo content for Sunward.
 *
 * Everything the pages display that would normally come from a database lives
 * here. Swap these exports for DB queries later; the shapes are the contract.
 *
 * Text that contains a highlighted keyword marks it with square brackets,
 * e.g. "…small daily [habits] keep you…". See `splitMarked` in lib/marked.ts.
 */

const IMG = "/assets/images/";

/* ------------------------------------------------------------------ Types */

export type TopicSummary = {
  slug: string;
  title: string;
  viewpoints: number;
};

export type Side = {
  role: string;
  who: string;
  img: string;
  /** CSS object-position for the portrait */
  pos: string;
  head: string;
  /** Short label used in the Brain Form view */
  short: string;
  /** Explanation; the shared keyword is wrapped in [brackets] */
  text: string;
  source: string;
  agree: number;
  /** Shares Key 1 with other sides */
  k1?: boolean;
};

export type ConsensusRow = { term: string; detail: string };

export type TopicDetail = {
  slug: string;
  title: string;
  category: string;
  viewpoints: number;
  kindsOfPeople: number;
  hardTruth: {
    /** Normal wording; keyword in [brackets] */
    normal: string;
    /** Label shown above the hard truth on the topic page */
    label: string;
  };
  consensus: ConsensusRow[];
  key0: { word: string; sidesLabel: string };
  key1: { word: string };
  sides: Side[];
  /** Extra facts shown when the topic is featured on the home page */
  featured: { sharedBy: string; keyWord: string };
};

export type TopicCardItem = {
  slug: string;
  title: string;
  viewpoints: number;
  img: string;
  alt: string;
  pos: string;
  shape: "oval" | "arch";
};

export type Contributor = { label: string; img: string; pos: string };

/* ----------------------------------------------------------------- Topics */

/** All searchable topics (used by home search suggestions). */
export const TOPICS: TopicSummary[] = (
  [
    ["How do I lose weight?", 214, "lose-weight"],
    ["How do I get fit?", 188, "get-fit"],
    ["How do I sleep better?", 161, "sleep"],
    ["How do I study for exams?", 143, "exams"],
    ["How do I save money?", 122, "money"],
    ["How do I stop worrying?", 109, "worry"],
    ["Is coffee bad for me?", 97, "coffee"],
    ["How do I make friends?", 84, "friends"],
    ["How do I grow tomatoes?", 58, "tomatoes"],
    ["How do I learn a new language?", 77, "language"],
    ["How do I eat healthy on a budget?", 66, "budget-food"],
  ] as const
).map(([title, viewpoints, slug]) => ({ title, viewpoints, slug }));

export const topicHref = (slug: string) => `/topic/${slug}`;

/** "Try:" chips under the home search box. */
export const EXAMPLE_TOPIC_SLUGS = ["sleep", "coffee", "exams"];

/** Topics offered in the Share form's topic picker (and accepted via ?t=). */
export const SHARE_TOPIC_SLUGS = ["lose-weight", "get-fit", "sleep", "exams"];

/** Default topic for the Share form. */
export const DEFAULT_SHARE_TOPIC = "How do I lose weight?";

/** "Popular questions right now" row under the home hero. */
export const POPULAR_QUESTION_SLUGS = ["lose-weight", "get-fit", "sleep"];

/** "Popular topics" cards on the home page. */
export const POPULAR_TOPIC_CARDS: TopicCardItem[] = [
  {
    slug: "lose-weight",
    title: "How do I lose weight?",
    viewpoints: 214,
    img: IMG + "van-willem-vincent-gogh-die-kartoffelesser-03850.jpg",
    alt: "Van Gogh's The Potato Eaters",
    pos: "50% 50%",
    shape: "oval",
  },
  {
    slug: "get-fit",
    title: "How do I get fit?",
    viewpoints: 188,
    img: IMG + "pieter-bruegel-the-elder-the-harvesters-google-art-project.jpg",
    alt: "Bruegel's The Harvesters: farm workers cutting wheat and resting",
    pos: "30% 50%",
    shape: "arch",
  },
  {
    slug: "sleep",
    title: "How do I sleep better?",
    viewpoints: 161,
    img: IMG + "van-gogh-starry-night-google-art-project.jpg",
    alt: "Van Gogh's The Starry Night",
    pos: "60% 50%",
    shape: "oval",
  },
  {
    slug: "exams",
    title: "How do I study for exams?",
    viewpoints: 143,
    img: IMG + "rembrandt-the-philosopher-in-meditation.jpg",
    alt: "Rembrandt's Philosopher in Meditation: a figure by a window beside a spiral staircase",
    pos: "30% 50%",
    shape: "arch",
  },
];

/* ---------------------------------------------------------- Site numbers */

export const SITE_STATS = [
  { value: "1,240", label: "viewpoints shared" },
  { value: "36", label: "topics" },
  { value: "12", label: "hard truths found" },
];

export const TOTAL_TOPICS = 36;

/* ------------------------------------------------------- Who contributes */

export const CONTRIBUTORS: Contributor[] = [
  { label: "Student", img: IMG + "johannes-vermeer-the-lacemaker-c-1669-1671.jpg", pos: "48% 22%" },
  { label: "Grandmother", img: IMG + "whistlers-mother-high-res.jpg", pos: "62% 30%" },
  { label: "Farmer", img: IMG + "jean-francois-millet-the-sower-google-art-project.jpg", pos: "50% 22%" },
  { label: "Fisherman", img: IMG + "winslow-homer-the-herring-net.jpg", pos: "52% 40%" },
  { label: "Professor", img: IMG + "johannes-vermeer-the-geographer-google-art-project.jpg", pos: "52% 30%" },
];

/** "I am a…" choices on the Share form. */
export const ROLES = [
  "Student",
  "Parent",
  "Grandparent",
  "Teacher",
  "Farmer",
  "Fisherman",
  "Nurse or doctor",
  "Professor",
  "Worker",
  "Other",
];

/* ------------------------------------------------- Topic detail (demo) */

const LOSE_WEIGHT: TopicDetail = {
  slug: "lose-weight",
  title: "How do I lose weight?",
  category: "Health",
  viewpoints: 214,
  kindsOfPeople: 9,
  hardTruth: {
    normal:
      "Weight comes off when small daily [habits] keep you eating a little less than you burn, for a long time.",
    label: "The hard truth · all 6 sides agree",
  },
  consensus: [
    { term: "Key 0", detail: "“habit” · in 6 of 6 sides" },
    { term: "Key 1", detail: "“snacking / eating late” · in 3 sides" },
    { term: "Disagreement", detail: "Whether counting calories is needed" },
  ],
  key0: { word: "habit", sidesLabel: "6 of 6 sides" },
  key1: { word: "snacking / eating late" },
  featured: {
    sharedBy: "Students, parents, farmers, fishermen, nurses, a grandmother and a professor of nutrition",
    keyWord: "“habit”",
  },
  sides: [
    {
      role: "Student",
      who: "Mia, 16",
      img: IMG + "johannes-vermeer-the-lacemaker-c-1669-1671.jpg",
      pos: "48% 22%",
      head: "Cut the sugary drinks first.",
      short: "Swap soda for water",
      text: "I stopped buying soda at lunch and carried a water bottle instead. Once water was a [habit], I lost more than on any diet I tried.",
      source: "own experience",
      agree: 132,
    },
    {
      role: "Grandmother",
      who: "Rosa, 74",
      img: IMG + "whistlers-mother-high-res.jpg",
      pos: "62% 30%",
      head: "Small plates and long walks.",
      short: "Small plates, daily walks",
      text: "We never counted anything. Walking to the market every morning was a [habit], and we ate from small plates, so we ate less without noticing.",
      source: "own experience",
      agree: 208,
    },
    {
      role: "Farmer",
      who: "Tomás, 52",
      img: IMG + "jean-francois-millet-the-sower-google-art-project.jpg",
      pos: "50% 20%",
      head: "Watch what you eat after dark.",
      short: "No big meals late",
      text: "Work in the fields burns plenty. What puts weight back on is the [habit] of a big meal late at night, when the body is resting.",
      source: "own experience",
      agree: 97,
      k1: true,
    },
    {
      role: "Fisherman",
      who: "Kofi, 47",
      img: IMG + "winslow-homer-the-herring-net.jpg",
      pos: "52% 40%",
      head: "Eat what you need, not what is there.",
      short: "Stop bored snacking",
      text: "At sea you eat what you need and nothing more. On land, snacking out of boredom is a [habit] you have to break on purpose.",
      source: "own experience",
      agree: 118,
      k1: true,
    },
    {
      role: "Professor",
      who: "Dr. Lena Park, nutrition",
      img: IMG + "johannes-vermeer-the-geographer-google-art-project.jpg",
      pos: "52% 30%",
      head: "A diet you can keep beats a perfect one.",
      short: "Keep a small deficit",
      text: "Most diets fail because they end. Long-term studies agree that a small calorie deficit kept as a daily [habit] is what lasts over years.",
      source: "[link to study]",
      agree: 176,
    },
    {
      role: "Nurse & parent",
      who: "Sam, 38",
      img: IMG + "rembrandt-the-anatomy-lesson-of-dr-nicolaes-tulp.jpg",
      pos: "82% 35%",
      head: "Sleep is part of it.",
      short: "Sleep enough first",
      text: "On night shifts I eat whatever is near. When I am tired, grazing becomes a [habit]. Sleeping enough made the biggest change for me.",
      source: "own experience",
      agree: 121,
      k1: true,
    },
  ],
};

const TOPIC_DETAILS: Record<string, TopicDetail> = {
  [LOSE_WEIGHT.slug]: LOSE_WEIGHT,
};

/** Topic shown on the home page's "Featured topic · this week". */
export const FEATURED_TOPIC = LOSE_WEIGHT;

/* --------------------------------------------------------------- Queries */

export function getTopicSummary(slug: string): TopicSummary | undefined {
  return TOPICS.find((t) => t.slug === slug);
}

/**
 * Detail content for a topic page. The design only has content for
 * "How do I lose weight?" and shows it for every topic link, so any known
 * topic without its own detail falls back to that demo topic.
 */
export function getTopicDetail(slug: string): TopicDetail | undefined {
  if (TOPIC_DETAILS[slug]) return TOPIC_DETAILS[slug];
  if (getTopicSummary(slug)) return LOSE_WEIGHT;
  return undefined;
}

export function getShareTopicTitle(slug: string | null | undefined): string | undefined {
  if (!slug || !SHARE_TOPIC_SLUGS.includes(slug)) return undefined;
  return getTopicSummary(slug)?.title;
}

export const SHARE_TOPIC_TITLES = SHARE_TOPIC_SLUGS.map((s) => getTopicSummary(s)!.title);

/* ------------------------------------------------- Explore (at scale) */

/** Topics with a generated, processed dataset in /public/data (see scripts/). */
export const EXPLORE_TOPICS: Record<string, { title: string; path: string[] }> = {
  "get-fit": { title: "How do I get fit?", path: ["Health", "Fitness", "Get fit"] },
};

export const exploreHref = (slug: string) => `/explore/${slug}`;
