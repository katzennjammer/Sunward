/**
 * Shape of a topic's content. Every topic page (hard-truth card, hexagonal
 * prism, Brain Form, 3D maze) and the home page's Trending feed read from
 * the same TopicData, so their numbers always agree.
 *
 * TEST DATA: until there is a database, each group holds hand-written
 * sentences that the generator in ./answers.ts combines into answers.
 * Text that should be highlighted marks the keyword with [brackets].
 */

/** How a claim is labelled. See CLAIM_LABELS for the wording. */
export type ClaimKind = "hard-truth" | "popular" | "disputed";

export const CLAIM_LABELS: Record<ClaimKind, { label: string; explain: string }> = {
  "hard-truth": { label: "Hard truth", explain: "Shared across groups and backed by evidence." },
  popular: { label: "Popular belief", explain: "Many people say it, but there is no strong evidence." },
  disputed: { label: "Disputed ?", explain: "Groups disagree, or the evidence goes against it." },
};

/** The person who represents a group on the prism and in the Brain Form. */
export type FeaturedSide = {
  role: string;
  who: string;
  img: string;
  /** CSS object-position for the portrait */
  pos: string;
  head: string;
  /** Short label used in the Brain Form view */
  short: string;
  /** Their answer; the topic's key 0 word is wrapped in [brackets] */
  text: string;
  source: string;
  /** Share of the group that agrees with this person (0–1); the count scales with the data size. */
  agreeShare: number;
  /** Also shares Key 1 with other sides */
  k1?: boolean;
};

export type TopicGroup = {
  name: string;
  /** Share of all answers, in percent (a topic's groups add up to 100). */
  weight: number;
  claim: ClaimKind;
  /** Why the group has its label. */
  claimNote: string;
  summary: string;
  keywords: string[];
  side: FeaturedSide;
  /** First sentences of answers in this group, in people's own words. */
  says: string[];
  /** Optional second sentences that fit after any of `says`. */
  why: string[];
  /** Sources people in this group cite (names, not links). */
  sources: string[];
};

export type TopicData = {
  slug: string;
  title: string;
  category: string;
  health?: boolean;
  hardTruth: {
    /** Keyword in [brackets] */
    text: string;
    claim: ClaimKind;
    note: string;
  };
  key0: {
    word: string;
    idea: string;
    /**
     * Regular-expression source (case-insensitive) that decides whether an
     * answer mentions key 0. A string, not a RegExp, so the data can be passed
     * from server to client components.
     */
    match: string;
    /** Share of answers that should mention key 0 (the agreement meter's target). */
    share: number;
    /** Closing sentences that express key 0; the generator adds one to enough answers to reach `share`. */
    lines: string[];
  };
  key1: { word: string };
  disagreement: string;
  /** Who shares viewpoints here (home page "Featured topic"). */
  sharedBy: string;
  groups: TopicGroup[];
};

export const ANSWER_COUNTS = [100, 1000, 10000] as const;
export type AnswerCount = (typeof ANSWER_COUNTS)[number];
export const DEFAULT_COUNT: AnswerCount = 1000;

export type Answer = {
  id: number;
  /** Index into `TopicData.groups`. */
  group: number;
  text: string;
  /** Mentions the key 0 idea. */
  key0: boolean;
  /** Test person who wrote it (see personById); each person answers a topic at most once. */
  person: number;
  role: string;
  name: string;
  age: number;
  /** Cited source, or null for "own experience". */
  source: string | null;
  /** People who agree with this answer. */
  agree: number;
};
