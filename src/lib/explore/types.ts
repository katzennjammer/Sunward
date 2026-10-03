/**
 * Shapes shared by the data pipeline (scripts/) and the Explore page.
 *
 * Raw viewpoints come out of `scripts/generate-viewpoints.ts`; the processed
 * topic file (clusters, Key 0, hard truth, layout hints) comes out of
 * `scripts/process-viewpoints.ts` and is served from /public/data.
 */

/** One person's viewpoint, before any processing. */
export type RawViewpoint = {
  id: string;
  /** "Student", "Nurse", … */
  role: string;
  /** "Mia, 16" */
  who: string;
  /** One-line summary of their side. */
  head: string;
  /** Their explanation in their own words. */
  text: string;
  source: string;
  agree: number;
};

export type RawTopicFile = {
  slug: string;
  title: string;
  /** Path in the topic tree, root first, e.g. ["Health", "Fitness", "Get fit"]. */
  path: string[];
  /** "local" = template generator, "ai" = written by Claude, later "forum:<name>" etc. */
  source: string;
  createdAt: string;
  viewpoints: RawViewpoint[];
};

/** A processed viewpoint. Keys are short because 10,000 of these ship to the browser. */
export type Viewpoint = {
  id: string;
  /** role */
  r: string;
  /** who */
  w: string;
  /** head */
  h: string;
  /** text; the shared keyword (Key 0) is wrapped in [brackets] */
  t: string;
  /** source */
  s: string;
  /** agree count */
  a: number;
  /** home cluster index */
  c: number;
  /** other clusters this viewpoint also touches, strongest first */
  l: number[];
  /** distance from its cluster's centre, 0 (typical) … 1 (fringe) */
  d: number;
  /** stable pseudo-random 0…1, used to spread points on a face */
  j: number;
};

export type Cluster = {
  id: number;
  name: string;
  summary: string;
  /** Distinctive keywords, strongest first */
  keywords: string[];
  size: number;
  /** Indexes into `viewpoints` of the most typical members */
  representatives: number[];
  /** Share of this cluster's viewpoints that mention Key 0 (0…1) */
  key0Share: number;
};

export type ProcessedTopic = {
  slug: string;
  title: string;
  path: string[];
  dataSource: string;
  /** "local" = TF-IDF + k-means + heuristics, "ai" = same clustering, named and summarised by Claude */
  processedBy: string;
  processedAt: string;
  key0: { word: string; share: number; clustersWithIt: number };
  key1: { word: string; clusters: number[] } | null;
  /** Normal wording; Key 0 in [brackets] */
  hardTruth: string;
  /** Where the groups disagree, if anything stands out */
  disagreement: string | null;
  clusters: Cluster[];
  /** Cosine similarity between cluster centres, used to place related clusters on neighbouring faces */
  similarity: number[][];
  viewpoints: Viewpoint[];
};

/** Datasets the pipeline builds for the Explore page. */
export const EXPLORE_SIZES = [100, 1000, 10000] as const;
export type ExploreSize = (typeof EXPLORE_SIZES)[number];

export const exploreDataUrl = (slug: string, n: number) => `/data/${slug}-${n}.json`;
