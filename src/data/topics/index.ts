import { BUDGET_FOOD } from "./budget-food";
import { COFFEE } from "./coffee";
import { EXAMS } from "./exams";
import { FRIENDS } from "./friends";
import { GET_FIT } from "./get-fit";
import { LANGUAGE } from "./language";
import { LOSE_WEIGHT } from "./lose-weight";
import { MONEY } from "./money";
import { SLEEP } from "./sleep";
import { TOMATOES } from "./tomatoes";
import { WORRY } from "./worry";
import type { TopicData } from "./types";

/** Every topic with full content, keyed by slug. */
export const TOPIC_DATA: Record<string, TopicData> = Object.fromEntries(
  [LOSE_WEIGHT, GET_FIT, SLEEP, EXAMS, MONEY, WORRY, COFFEE, FRIENDS, TOMATOES, LANGUAGE, BUDGET_FOOD].map((t) => [t.slug, t]),
);

export function getTopicData(slug: string): TopicData | undefined {
  return TOPIC_DATA[slug];
}
