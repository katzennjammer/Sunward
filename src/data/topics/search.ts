/**
 * Topic search for the /search page. Scores each topic by how many of the
 * query's words appear in its title, category, hard truth, group names and
 * keywords, and remembers which group matched so results can say why.
 * Server-only (reads every topic's content).
 */
import { TOPIC_DATA } from "./index";
import { plain } from "./answers";

export type SearchHit = { slug: string; score: number; group: number | null };

const STOP = new Set(["how", "do", "i", "is", "a", "an", "the", "to", "for", "me", "my", "of", "on", "and", "can", "what", "should", "be", "it"]);

const words = (q: string) =>
  q
    .toLowerCase()
    .split(/[^a-z0-9']+/)
    .filter((w) => w.length > 1 && !STOP.has(w));

/** Very small stemmer so "sleeping" finds "sleep" and "friends" finds "friend". */
const stem = (w: string) => w.replace(/(ing|ers|er|es|s)$/, "");

export function searchTopics(query: string): SearchHit[] {
  const qs = words(query).map(stem).filter((w) => w.length > 1);
  if (!qs.length) return [];
  const has = (text: string, w: string) => text.toLowerCase().includes(w);
  const hits: SearchHit[] = [];
  for (const t of Object.values(TOPIC_DATA)) {
    let score = 0;
    let bestGroup: number | null = null;
    let bestGroupScore = 0;
    for (const w of qs) {
      if (has(t.title, w)) score += 5;
      if (has(t.category, w)) score += 2;
      if (has(plain(t.hardTruth.text), w)) score += 2;
    }
    t.groups.forEach((g, i) => {
      let gs = 0;
      for (const w of qs) {
        if (has(g.name, w)) gs += 3;
        if (g.keywords.some((k) => has(k, w))) gs += 2;
        if (has(g.summary, w)) gs += 1;
      }
      if (gs > bestGroupScore) {
        bestGroupScore = gs;
        bestGroup = i;
      }
      score += gs;
    });
    if (score > 0) hits.push({ slug: t.slug, score, group: bestGroupScore > 0 ? bestGroup : null });
  }
  return hits.sort((a, b) => b.score - a.score);
}
