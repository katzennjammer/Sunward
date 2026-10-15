import { getSupabase } from "@/lib/supabase/client";

/** One chat in the signed-in person's list (from the my_conversations function). */
export type Conv = {
  id: number;
  other_id: string;
  other_name: string;
  other_role: string | null;
  other_country: string | null;
  last_body: string | null;
  last_sender: string | null;
  last_at: string;
  unread: number;
  /** They wrote first and you haven't accepted yet. */
  is_request: boolean;
  /** You wrote first and they haven't accepted yet (at most 3 messages until they do). */
  waiting: boolean;
  blocked: boolean;
  /** When the other person last read the chat (for "Seen"). */
  other_read_at: string | null;
};

export type Message = { id: number; conversation_id: number; sender: string; body: string; created_at: string };

/** Messages before acceptance, as the database allows. */
export const REQUEST_LIMIT = 3;

export async function fetchConversations(): Promise<Conv[] | null> {
  const supabase = getSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase.rpc("my_conversations");
  if (error) return null;
  return (data ?? []) as Conv[];
}

/** Opens (or finds) the chat with someone. Returns its id, or an error to show. */
export async function startConversation(other: string): Promise<{ id: number } | { error: string }> {
  const supabase = getSupabase();
  if (!supabase) return { error: "Messages aren't connected yet." };
  const { data, error } = await supabase.rpc("start_conversation", { p_other: other });
  if (error) {
    if (error.code === "42501") return { error: /lot of chats|example profile/.test(error.message) ? error.message : "You can't message this person." };
    if (error.code === "PGRST202" || error.code === "42883") return { error: "Messages aren't switched on yet (the messages migration hasn't been run)." };
    return { error: "Couldn't open the chat. Please try again." };
  }
  return { id: Number(data) };
}

/** "Now", "5m", "3h", "Mon", "12 Oct": short like Messenger's list. */
export function shortTime(iso: string) {
  const d = new Date(iso);
  const s = (Date.now() - d.getTime()) / 1000;
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 6 * 86400) return d.toLocaleDateString("en-GB", { weekday: "short" });
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/** Label between messages sent far apart: "14:05", "Mon 14:05" or "12 Oct 2026, 14:05". */
export function dayTime(iso: string) {
  const d = new Date(iso);
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const days = (Date.now() - d.getTime()) / 86_400_000;
  if (new Date().toDateString() === d.toDateString()) return time;
  if (days < 6) return `${d.toLocaleDateString("en-GB", { weekday: "short" })} ${time}`;
  return `${d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}, ${time}`;
}
