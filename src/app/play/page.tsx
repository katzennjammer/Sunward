import type { Metadata } from "next";
import { PageShell } from "@/components/PageShell";
import { SiteHeader } from "@/components/SiteHeader";
import { CompactFooter } from "@/components/SiteFooter";
import { GuessGame, type GameTopic } from "@/components/play/GuessGame";
import { toListItem } from "@/data/topics/list";
import { plain } from "@/data/topics/stats";
import { getTopicStats, getTopics } from "@/lib/data";

export const metadata: Metadata = {
  title: "Guess the hard truth · Sunward",
  description: "A daily game: guess how many people agree with today's hard truth.",
};

/** Daily game, from topics with enough real answers to measure. The game itself runs in the browser. */
export default async function PlayPage() {
  const [topics, stats] = await Promise.all([getTopics(), getTopicStats()]);
  const items = topics.map((t) => ({ t, item: toListItem(t, stats[t.slug]) }));
  const ready: GameTopic[] = items
    .filter(({ item }) => item.enough)
    .map(({ t, item }) => ({
      slug: t.slug,
      title: t.title,
      hardTruth: plain(t.hardTruth.text),
      key0: t.key0.word,
      agreePct: item.agreePct ?? 0,
      total: item.answers,
      groups: t.groups.map((g, i) => ({ name: g.name, pct: Math.round((item.perSide[i] / item.answers) * 100), claim: g.claim })),
    }));
  const soon = items
    .filter(({ item }) => !item.enough)
    .sort((a, b) => b.item.answers - a.item.answers)
    .slice(0, 3)
    .map(({ item }) => ({ slug: item.slug, title: item.title, answers: item.answers }));

  return (
    <PageShell>
      <SiteHeader navBase="/" shareHref="/share" />
      <GuessGame topics={ready} soon={soon} />
      <CompactFooter />
    </PageShell>
  );
}
