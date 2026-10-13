/**
 * Shape of a topic. Topics live in the database (`topics.content`, see
 * supabase/migrations/20261013000000_real_data.sql); src/data/topics/seed.json
 * holds the first ones, used to seed the database and when accounts aren't
 * connected. Every view on a topic page reads the same TopicData and the same
 * real answers, so their numbers always agree.
 *
 * Text that should be highlighted marks the key word with [brackets].
 */

/** How a claim is labelled. See CLAIM_LABELS for the wording. */
export type ClaimKind = "hard-truth" | "popular" | "disputed";

/** Labels on the sides (set by editors). A topic's own hard truth gets its standing from people instead: see TRUTH_STATUS. */
export const CLAIM_LABELS: Record<ClaimKind, { label: string; explain: string }> = {
  "hard-truth": { label: "Backed by evidence", explain: "Shared across groups and backed by evidence." },
  popular: { label: "Popular belief", explain: "Many people say it, but there is no strong evidence." },
  disputed: { label: "Disputed ?", explain: "Groups disagree, or the evidence goes against it." },
};

/** One side of a question. */
export type TopicGroup = {
  name: string;
  claim: ClaimKind;
  /** Why the side has its label. */
  claimNote: string;
  summary: string;
  keywords: string[];
  /** Evidence the editors link for the label (reviews, guidelines). */
  sources?: TopicSource[];
  /** Decorative painting for the side (public-domain), and its CSS object-position. */
  img?: string;
  pos?: string;
};

/** A source the topic's editors cite (with a link). */
export type TopicSource = { title: string; url: string };

/** What's stored in `topics.content`. */
export type TopicContent = {
  hardTruth: { text: string; claim: ClaimKind; note: string };
  key0: {
    word: string;
    idea: string;
    /**
     * Regular-expression source (case-insensitive) that decides whether an
     * answer mentions the key idea. The database uses the same pattern to set
     * `answers.supports_truth`, so keep it to plain alternatives like
     * "habit|every day|routine".
     */
    match: string;
  };
  key1: { word: string };
  disagreement: string;
  sides: TopicGroup[];
  sources?: TopicSource[];
};

export type TopicStatus = "draft" | "published" | "hidden";

export type TopicData = {
  slug: string;
  title: string;
  category: string;
  health: boolean;
  status: TopicStatus;
  hardTruth: TopicContent["hardTruth"];
  key0: TopicContent["key0"];
  key1: TopicContent["key1"];
  disagreement: string;
  groups: TopicGroup[];
  sources: TopicSource[];
  createdAt: string | null;
  /** When the hard truth last changed. */
  truthUpdatedAt: string | null;
};

/** A real answer, as every view on the topic page uses it. */
export type Answer = {
  id: number;
  /** Index into `TopicData.groups`. */
  group: number;
  viewpoint: string;
  explanation: string;
  /** viewpoint + explanation, for searching and highlighting. */
  text: string;
  /** Mentions the hard truth's key idea (set by the database). */
  key0: boolean;
  /** The writer's user id. */
  person: string;
  name: string;
  role: string | null;
  /** Cited source, or null for "own experience". */
  source: string | null;
  /** People who agree with this answer. */
  agree: number;
  /** ISO country code, if the writer gave one. */
  country: string | null;
  /** Visible replies under it. */
  replies: number;
  createdAt: string;
};

/**
 * A topic shows agreement numbers (the % meter, Brain Form, 3D maze, Who says
 * what) once it has this many answers. Before that it asks people to be among
 * the first.
 */
export const MIN_ANSWERS = 30;

/**
 * How a topic's hard truth stands with people. Worked out by the database
 * (truth_status_for in supabase/migrations/20261015000000_truth.sql); these
 * numbers are only for wording and must match it.
 */
export type TruthStatus = "draft" | "hard_truth" | "popular" | "disputed";
export const HARD_TRUTH_PCT = 90;
export const POPULAR_PCT = 50;
export const TRUTH_STATUS: Record<TruthStatus, { label: string; explain: string }> = {
  draft: { label: "Draft", explain: `Fewer than ${MIN_ANSWERS} people have had their say, so it can't be called yet.` },
  hard_truth: { label: "Hard truth", explain: `At least ${HARD_TRUTH_PCT}% of ${MIN_ANSWERS} or more people back it.` },
  popular: { label: "Popular belief", explain: `Between ${POPULAR_PCT}% and ${HARD_TRUTH_PCT - 1}% of people back it: many, but not nearly all.` },
  disputed: { label: "Disputed", explain: `Fewer than half of the people who had their say back it.` },
};

/** Where a topic's hard truth stands: one voice per person (their answer, or their I agree / I disagree). */
export type TopicTruth = {
  people: number;
  backing: number;
  disagree: number;
  status: TruthStatus;
  /** When it reached this standing. */
  since: string | null;
};

/** The standing worked out from answers alone (before the database does it, or when it can't be reached). */
export function truthFromCounts(people: number, backing: number, disagree = 0, since: string | null = null): TopicTruth {
  const pct = people ? (backing / people) * 100 : 0;
  const status: TruthStatus = people < MIN_ANSWERS ? "draft" : pct >= HARD_TRUTH_PCT ? "hard_truth" : pct >= POPULAR_PCT ? "popular" : "disputed";
  return { people, backing, disagree, status, since };
}

export function topicFromRow(row: {
  slug: string;
  title: string;
  category: string;
  health?: boolean | null;
  status?: string | null;
  content: TopicContent;
  created_at?: string | null;
  truth_updated_at?: string | null;
}): TopicData {
  const c = row.content;
  return {
    slug: row.slug,
    title: row.title,
    category: row.category,
    health: !!row.health,
    status: (row.status as TopicStatus) ?? "published",
    hardTruth: c.hardTruth,
    key0: c.key0,
    key1: c.key1 ?? { word: "" },
    disagreement: c.disagreement ?? "",
    groups: c.sides ?? [],
    sources: c.sources ?? [],
    createdAt: row.created_at ?? null,
    truthUpdatedAt: row.truth_updated_at ?? null,
  };
}
