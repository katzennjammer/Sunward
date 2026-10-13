"use client";

import { createContext, useContext } from "react";

/** An AI summary of what the people on one side said (checked by an editor). */
export type SideSummary = { side: number; summary: string; answers_used: number; updated_at: string };

/** Per side (by index), or null where there's no summary yet. Provided by TopicView. */
export const SideSummariesContext = createContext<(SideSummary | null)[]>([]);

export function useSideSummary(side: number): SideSummary | null {
  return useContext(SideSummariesContext)[side] ?? null;
}
