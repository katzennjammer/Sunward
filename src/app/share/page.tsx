import type { Metadata } from "next";
import { ShareView } from "@/components/share/ShareView";
import { getTopics } from "@/lib/data";

export const metadata: Metadata = {
  title: "Share a viewpoint · Sunward",
};

export default async function SharePage({ searchParams }: PageProps<"/share">) {
  const qs = await searchParams;
  const t = typeof qs.t === "string" ? qs.t : undefined;
  const side = typeof qs.side === "string" && /^\d+$/.test(qs.side) ? Number(qs.side) : undefined;
  const topics = (await getTopics()).map((x) => ({
    slug: x.slug,
    title: x.title,
    groups: x.groups.map(({ name, summary, keywords, claim }) => ({ name, summary, keywords, claim })),
  }));
  const valid = topics.find((x) => x.slug === t);
  return (
    <ShareView
      topics={topics}
      initialSlug={valid?.slug}
      initialSide={valid && side !== undefined && side < valid.groups.length ? side : undefined}
      openSignin={qs.signin === "1"}
    />
  );
}
