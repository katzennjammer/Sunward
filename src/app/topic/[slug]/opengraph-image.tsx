import { ImageResponse } from "next/og";
import { plain } from "@/data/topics/stats";
import { TRUTH_STATUS } from "@/data/topics/types";
import { getTopic, getTopicAnswers, getTopicTruth } from "@/lib/data";

export const alt = "A hard truth on Sunward";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The picture shown when a topic link is shared (WhatsApp, Facebook, …): the hard truth and how many back it. */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const topic = await getTopic((await params).slug);
  if (!topic) return new ImageResponse(<div style={{ width: "100%", height: "100%", display: "flex", background: "#000" }} />, size);
  const truth = await getTopicTruth(topic, await getTopicAnswers(topic));
  const pct = truth.people ? Math.round((truth.backing / truth.people) * 100) : 0;
  const standing =
    truth.status === "draft" ? `Draft · ${truth.people} people so far` : `${TRUTH_STATUS[truth.status].label} · ${pct}% of ${truth.people.toLocaleString("en-US")} people back it`;
  const text = plain(topic.hardTruth.text);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "64px 72px", background: "#000", color: "#f7f4ee" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 30 }}>
          <div style={{ width: 30, height: 30, borderRadius: 999, border: "3px solid #f7f4ee" }} />
          Sunward
          <div style={{ marginLeft: "auto", fontSize: 26, color: "#bdb9b1" }}>{topic.title}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div style={{ fontSize: 24, letterSpacing: 4, color: "#bdb9b1", textTransform: "uppercase" }}>The hard truth</div>
          <div style={{ fontSize: text.length > 120 ? 46 : 56, lineHeight: 1.15 }}>{`“${text}”`}</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 28 }}>
          <div style={{ padding: "8px 18px", borderRadius: 999, border: "2px solid #f7f4ee", ...(truth.status === "hard_truth" ? { background: "#f7f4ee", color: "#000" } : {}) }}>{standing}</div>
          <div style={{ color: "#bdb9b1" }}>See every side →</div>
        </div>
      </div>
    ),
    size,
  );
}
