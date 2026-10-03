"use client";

import { useSearchParams } from "next/navigation";
import { CreateTopicPrompt } from "@/components/CreateTopic";

/**
 * When a search had no exact match the home page sends people to a topic
 * with ?q=…; this tells them what they searched for and offers to create
 * their own topic instead.
 */
export function SearchQueryNote() {
  const q = useSearchParams().get("q")?.trim();
  if (!q) return null;
  return (
    <p
      style={{
        margin: "20px 0 0",
        padding: "14px 20px",
        border: "1px solid rgb(var(--fg-rgb) / .25)",
        borderRadius: 18,
        fontSize: 17,
        color: "var(--fg2)",
        overflowWrap: "anywhere",
      }}
    >
      {`You searched for “${q}”. `}
      <CreateTopicPrompt query={q} tone="dark" />
    </p>
  );
}
