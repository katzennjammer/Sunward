import { topicHref } from "@/data/content";

/** One row of `notifications`, as the bell and the dashboard read it. */
export type Note = {
  id: number;
  kind: "topic_update" | "agrees" | "request" | "reply" | "reply_to_you" | "truth_status";
  topic_slug: string | null;
  answer_id: number | null;
  title: string;
  body: string | null;
  count: number;
  actor_name?: string | null;
  created_at: string;
  read_at: string | null;
};

export const NOTE_COLUMNS = "id, kind, topic_slug, answer_id, title, body, count, actor_name, created_at, read_at";
/** Before the replies migration there is no actor_name column. */
export const NOTE_COLUMNS_OLD = "id, kind, topic_slug, answer_id, title, body, count, created_at, read_at";

/** What a notification says, in plain words. */
export function describe(n: Note): { head: string; text: string } {
  const who = n.actor_name || "Someone";
  switch (n.kind) {
    case "agrees":
      return { head: n.count === 1 ? "Someone agrees with you" : `${n.count} people agree with you`, text: `Your answer on “${n.title}”` };
    case "request":
      return { head: "Your question is open", text: `“${n.title}” is ready for answers. You follow it now.` };
    case "reply":
      return { head: `${who} replied to your answer`, text: n.body ? `“${n.body}”` : `On “${n.title}”` };
    case "reply_to_you":
      return { head: `${who} replied to you`, text: n.body ? `“${n.body}”` : `On “${n.title}”` };
    case "truth_status":
      return { head: n.body?.split(":")[0] ?? "The hard truth changed", text: `“${n.title}”: ${n.body?.split(": ").slice(1).join(": ") ?? ""}` };
    default:
      return { head: "New hard truth", text: n.body ? `${n.title}: ${n.body}` : n.title };
  }
}

/** Link to an answer on its topic page, with its replies open. */
export const answerHref = (slug: string, answerId: number) => `${topicHref(slug)}?answer=${answerId}#answer-${answerId}`;

export function noteHref(n: Note) {
  if (!n.topic_slug) return "/account";
  if (n.kind === "topic_update" || n.kind === "truth_status") return `${topicHref(n.topic_slug)}#hard-truth`;
  if ((n.kind === "agrees" || n.kind === "reply" || n.kind === "reply_to_you") && n.answer_id) return answerHref(n.topic_slug, n.answer_id);
  return topicHref(n.topic_slug);
}
