"use client";

import { createContext, useContext } from "react";
import type { Answer } from "@/data/topics/types";

/**
 * What a visitor can do with an answer anywhere on a topic page (panels, the
 * 3D maze, the answers list): agree, report, and know which are their own.
 * Provided by TopicView, which owns the answers.
 */
export type AnswerActions = {
  /** The signed-in person's id, or null. */
  me: string | null;
  /** Answers the signed-in person agrees with. */
  agreed: ReadonlySet<number>;
  /** Agree / take it back (opens sign-in when signed out). */
  toggleAgree: (a: Answer) => void;
  /** Report an answer; resolves to an error message, or null when sent. Opens sign-in when signed out. */
  report: (a: Answer, reason: string) => Promise<string | null>;
  /** Answers the person reported in this visit. */
  reported: ReadonlySet<number>;
};

export const AnswerActionsContext = createContext<AnswerActions | null>(null);

export function useAnswerActions(): AnswerActions | null {
  return useContext(AnswerActionsContext);
}

export const REPORT_REASONS = ["Spam or advertising", "Rude or hateful", "Harmful or dangerous advice", "Not about this topic", "Something else"];
