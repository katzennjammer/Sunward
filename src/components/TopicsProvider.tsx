"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { TopicSummary } from "@/data/content";

const TopicsContext = createContext<TopicSummary[]>([]);

/** The published topics (from the root layout), for menus, search suggestions and pickers. */
export function TopicsProvider({ topics, children }: { topics: TopicSummary[]; children: ReactNode }) {
  return <TopicsContext.Provider value={topics}>{children}</TopicsContext.Provider>;
}

export function useTopics(): TopicSummary[] {
  return useContext(TopicsContext);
}
