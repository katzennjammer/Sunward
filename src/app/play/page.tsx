import type { Metadata } from "next";
import { PageShell } from "@/components/PageShell";
import { SiteHeader } from "@/components/SiteHeader";
import { CompactFooter } from "@/components/SiteFooter";
import { GuessGame, type GameTopic } from "@/components/play/GuessGame";
import { TOPIC_DATA } from "@/data/topics";
import { answerStats, generateAnswers, plain } from "@/data/topics/answers";
import { DEFAULT_COUNT } from "@/data/topics/types";

export const metadata: Metadata = {
  title: "Guess the hard truth · Sunward",
  description: "A daily game: guess how many people agree with today's hard truth.",
};

/** Daily game. The topic data is computed here (same numbers as the topic pages) and the game runs in the browser. */
export default function PlayPage() {
  const topics: GameTopic[] = Object.values(TOPIC_DATA).map((t) => {
    const s = answerStats(t, generateAnswers(t, DEFAULT_COUNT));
    return {
      slug: t.slug,
      title: t.title,
      hardTruth: plain(t.hardTruth.text),
      key0: t.key0.word,
      agreePct: s.agreePct,
      total: s.total,
      groups: t.groups.map((g, i) => ({ name: g.name, pct: Math.round(s.perGroup[i].pct), claim: g.claim })),
    };
  });
  return (
    <PageShell>
      <SiteHeader navBase="/" signIn="link" shareHref="/share" />
      <GuessGame topics={topics} />
      <CompactFooter />
    </PageShell>
  );
}
