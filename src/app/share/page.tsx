import type { Metadata } from "next";
import { ShareView } from "@/components/share/ShareView";
import { getShareTopicTitle } from "@/data/content";

export const metadata: Metadata = {
  title: "Share a viewpoint · Tower of Icarus",
};

export default async function SharePage({ searchParams }: PageProps<"/share">) {
  const qs = await searchParams;
  const t = typeof qs.t === "string" ? qs.t : undefined;
  return <ShareView initialTopic={getShareTopicTitle(t)} openSignin={qs.signin === "1"} />;
}
