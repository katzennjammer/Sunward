import type { Metadata } from "next";
import { PageShell } from "@/components/PageShell";
import { SiteHeader } from "@/components/SiteHeader";
import { CompactFooter } from "@/components/SiteFooter";
import { GuessGame, type GameTopic } from "@/components/play/GuessGame";
import { toListItem } from "@/data/topics/list";
import { plain } from "@/data/topics/stats";
import { getTopicStats, getTopics } from "@/lib/data";

export const metadata: Metadata = {
  title: "Spot the hard truth · Sunward",
  description: "A daily game: people hear all of these. Only one is backed by the evidence. Which is it?",
};

/** Daily game: one confusing question a day; the game itself runs in the browser. */
export default async function PlayPage() {
  const [topics, stats] = await Promise.all([getTopics(), getTopicStats()]);
  const game: GameTopic[] = topics.map((t) => {
    const item = toListItem(t, stats[t.slug]);
    return {
      slug: t.slug,
      title: t.title,
      hardTruth: plain(t.hardTruth.text),
      status: item.status,
      people: item.people,
      backing: Math.round(((item.agreePct ?? 0) / 100) * item.people),
      claims: t.groups.map((g) => ({ name: g.name, summary: g.summary, claim: g.claim, note: g.claimNote })),
    };
  });
  return (
    <PageShell>
      <SiteHeader navBase="/" shareHref="/share" />
      <GuessGame topics={game} />
      <CompactFooter />
    </PageShell>
  );
}
