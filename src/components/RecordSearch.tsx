"use client";

import { useEffect } from "react";
import { usePrefs } from "./PrefsProvider";
import { recordSearch } from "@/lib/me";

/** Adds this search to the signed-in person's history (nothing for signed-out visitors). */
export function RecordSearch({ query, topicSlug }: { query: string; topicSlug: string | null }) {
  const { user } = usePrefs();
  const userId = user?.id;
  useEffect(() => {
    if (userId && query) void recordSearch(userId, query, topicSlug);
  }, [userId, query, topicSlug]);
  return null;
}
