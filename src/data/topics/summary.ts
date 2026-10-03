/**
 * Per-topic headline numbers for lists (search suggestions, topic cards,
 * the All topics page, search results). Computed from the same generated
 * answers the topic page shows at its default size, so a list never says a
 * different number than the page it links to. Server-only (imports every
 * topic's content); pass the result to client components as props.
 */
import { TOPIC_DATA } from "./index";
import { answerStats, generateAnswers, plain } from "./answers";
import { DEFAULT_COUNT, type ClaimKind } from "./types";

export type TopicListItem = {
  slug: string;
  title: string;
  category: string;
  answers: number;
  agreePct: number;
  groups: number;
  /** First sentence of the hard truth, plain text. */
  hardTruth: string;
  claim: ClaimKind;
};

let cache: Record<string, TopicListItem> | null = null;

export function getTopicList(): Record<string, TopicListItem> {
  if (cache) return cache;
  cache = Object.fromEntries(
    Object.values(TOPIC_DATA).map((t) => {
      const s = answerStats(t, generateAnswers(t, DEFAULT_COUNT));
      return [
        t.slug,
        {
          slug: t.slug,
          title: t.title,
          category: t.category,
          answers: s.total,
          agreePct: s.agreePct,
          groups: t.groups.length,
          hardTruth: plain(t.hardTruth.text).split(/(?<=\.)\s/)[0],
          claim: t.hardTruth.claim,
        },
      ];
    }),
  );
  return cache;
}

/** "1,000 answers · 75% agree" */
export const topicStatLine = (t: TopicListItem) => `${t.answers.toLocaleString("en-US")} answers · ${t.agreePct}% agree`;
