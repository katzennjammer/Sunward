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
  category: string;
  /** Health topics show a "this isn't medical advice" note. */
  health?: boolean;
};

export type TopicCardItem = {
  slug: string;
  title: string;
  img: string;
  alt: string;
  pos: string;
  shape: "oval" | "arch";
};

export type Contributor = { label: string; img: string; pos: string };

/* ----------------------------------------------------------------- Topics */

/** Topics marked as health (they show a short medical-advice note). Keep in sync with `health` in src/data/topics. */
const HEALTH_TOPIC_SLUGS = new Set<string>(["lose-weight", "get-fit", "sleep", "worry", "coffee", "budget-food"]);

/** All searchable topics (used by home search suggestions). */
export const TOPICS: TopicSummary[] = (
  [
    ["How do I lose weight?", "lose-weight", "Health"],
    ["How do I get fit?", "get-fit", "Health"],
    ["How do I sleep better?", "sleep", "Health"],
    ["How do I study for exams?", "exams", "Learning"],
    ["How do I save money?", "money", "Money"],
    ["How do I stop worrying?", "worry", "Health"],
    ["Is coffee bad for me?", "coffee", "Health"],
    ["How do I make friends?", "friends", "Life"],
    ["How do I grow tomatoes?", "tomatoes", "Garden"],
    ["How do I learn a new language?", "language", "Learning"],
    ["How do I eat healthy on a budget?", "budget-food", "Health"],
  ] as const
).map(([title, slug, category]) => ({ title, slug, category, health: HEALTH_TOPIC_SLUGS.has(slug) }));

/** Categories with their topic counts, in first-seen order (header menu). Keep in sync with `category` in src/data/topics. */
export const TOPIC_CATEGORIES: { name: string; count: number }[] = [...new Set(TOPICS.map((t) => t.category))].map((name) => ({
  name,
  count: TOPICS.filter((t) => t.category === name).length,
}));

export const topicHref = (slug: string) => `/topic/${slug}`;

/** "Try:" chips under the home search box. */
export const EXAMPLE_TOPIC_SLUGS = ["sleep", "coffee", "exams"];

/** Topics offered in the Share form's topic picker (and accepted via ?t=): every topic. */
export const SHARE_TOPIC_SLUGS = TOPICS.map((t) => t.slug);

/** Default topic for the Share form. */
export const DEFAULT_SHARE_TOPIC = "How do I lose weight?";

/** "Popular questions right now" row under the home hero. */
export const POPULAR_QUESTION_SLUGS = ["lose-weight", "get-fit", "sleep"];

/** "Popular topics" cards on the home page. */
export const POPULAR_TOPIC_CARDS: TopicCardItem[] = [
  {
    slug: "lose-weight",
    title: "How do I lose weight?",
    img: IMG + "van-willem-vincent-gogh-die-kartoffelesser-03850.jpg",
    alt: "Van Gogh's The Potato Eaters",
    pos: "50% 50%",
    shape: "oval",
  },
  {
    slug: "get-fit",
    title: "How do I get fit?",
    img: IMG + "pieter-bruegel-the-elder-the-harvesters-google-art-project.jpg",
    alt: "Bruegel's The Harvesters: farm workers cutting wheat and resting",
    pos: "30% 50%",
    shape: "arch",
  },
  {
    slug: "sleep",
    title: "How do I sleep better?",
    img: IMG + "van-gogh-starry-night-google-art-project.jpg",
    alt: "Van Gogh's The Starry Night",
    pos: "60% 50%",
    shape: "oval",
  },
  {
    slug: "exams",
    title: "How do I study for exams?",
    img: IMG + "rembrandt-the-philosopher-in-meditation.jpg",
    alt: "Rembrandt's Philosopher in Meditation: a figure by a window beside a spiral staircase",
    pos: "30% 50%",
    shape: "arch",
  },
];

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

/** Topic shown on the home page's "Featured topic · this week". */
export const FEATURED_TOPIC_SLUG = "lose-weight";

/* --------------------------------------------------------------- Queries */

export function getTopicSummary(slug: string): TopicSummary | undefined {
  return TOPICS.find((t) => t.slug === slug);
}

export function getShareTopicTitle(slug: string | null | undefined): string | undefined {
  if (!slug || !SHARE_TOPIC_SLUGS.includes(slug)) return undefined;
  return getTopicSummary(slug)?.title;
}

export const SHARE_TOPIC_TITLES = SHARE_TOPIC_SLUGS.map((s) => getTopicSummary(s)!.title);

/* --------------------------------------------------------- Trending feed */

export type TrendingItem = {
  slug: string;
  title: string;
  /** The claim or question shown in the feed. */
  line: string;
  /** Short supporting line, e.g. "78% agree", computed from the topic data. */
  stat: string;
  /** Group to open on the topic page (index into its groups). */
  group?: number;
};

export type TrendingTab = { id: string; label: string; blurb: string; items: TrendingItem[] };
