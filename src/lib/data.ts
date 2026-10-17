/**
 * Server-side reads for pages: topics, their live numbers and answers,
 * profiles. Uses the public (anon) key, so row level security decides what is
 * visible. Without Supabase settings, or before the real-data migration has
 * been run, it falls back to the built-in topics with no answers, so the site
 * always renders.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { connection } from "next/server";
import seed from "@/data/topics/seed.json";
import { emptyStat, toListItem, type FeedAnswer, type TopicListItem, type TopicStat } from "@/data/topics/list";
import { closestGroup } from "@/data/topics/stats";
import { topicFromRow, truthFromCounts, type Answer, type TopicContent, type TopicData, type TopicTruth, type TruthStatus } from "@/data/topics/types";
import { SUPABASE_KEY, SUPABASE_URL, supabaseConfigured } from "@/lib/supabase/config";
import type { SideSummary } from "@/components/topic/side-summaries";

type Freshness = "live" | "minute";
const clients: Partial<Record<Freshness, SupabaseClient>> = {};

/** Live reads skip Next's data cache; the topic list may be up to a minute old. */
function db(freshness: Freshness = "live"): SupabaseClient | null {
  if (!supabaseConfigured) return null;
  clients[freshness] ??= createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) =>
        fetch(input, freshness === "live" ? { ...init, cache: "no-store" } : { ...init, next: { revalidate: 60, tags: ["topics"] } }),
    },
  });
  return clients[freshness]!;
}

/**
 * Client for per-request reads. `connection()` tells Next the page is dynamic
 * up front (supabase-js would otherwise catch Next's signal as a fetch error).
 */
async function live(): Promise<SupabaseClient | null> {
  const client = db("live");
  if (client) await connection();
  return client;
}

function warn(what: string, error: { message: string } | null) {
  if (error) console.warn(`Sunward: couldn't load ${what} from Supabase (${error.message}). Showing built-in topics.`);
}

const SEED_TOPICS: TopicData[] = (seed as { slug: string; title: string; category: string; health: boolean; content: TopicContent }[]).map(
  (t) => topicFromRow({ ...t, status: "published" }),
);

const TOPIC_COLUMNS = "slug, title, category, health, status, content, created_at, truth_updated_at";

/** Published topics, oldest first. */
export async function getTopics(): Promise<TopicData[]> {
  const client = db("minute");
  if (!client) return SEED_TOPICS;
  const { data, error } = await client.from("topics").select(TOPIC_COLUMNS).eq("status", "published").order("created_at");
  if (error || !data) {
    warn("topics", error);
    return SEED_TOPICS;
  }
  return data.map(topicFromRow);
}

/** One published topic (always fresh, so edits show at once), or null. */
export async function getTopic(slug: string): Promise<TopicData | null> {
  const client = await live();
  if (!client) return SEED_TOPICS.find((t) => t.slug === slug) ?? null;
  const { data, error } = await client.from("topics").select(TOPIC_COLUMNS).eq("slug", slug).eq("status", "published").maybeSingle();
  if (error) {
    warn("the topic", error);
    return SEED_TOPICS.find((t) => t.slug === slug) ?? null;
  }
  return data ? topicFromRow(data) : null;
}

type StatRow = {
  slug: string;
  answers: number;
  sides: number[];
  supports: number;
  followers: number;
  week_answers: number;
  last_answer_at: string | null;
  // From the hard-truth migration (20261015); missing before it has been run.
  people?: number;
  backing?: number;
  disagree?: number;
  truth_status?: TruthStatus;
  truth_status_since?: string | null;
};

/** Live numbers for every published topic, keyed by slug. */
export async function getTopicStats(): Promise<Record<string, TopicStat>> {
  const client = await live();
  if (!client) return {};
  const { data, error } = await client.rpc("topic_stats");
  if (error || !data) {
    warn("topic numbers", error);
    return {};
  }
  return Object.fromEntries(
    (data as StatRow[]).map((r) => {
      const truth =
        r.truth_status !== undefined
          ? { people: r.people ?? 0, backing: r.backing ?? 0, disagree: r.disagree ?? 0, status: r.truth_status, since: r.truth_status_since ?? null }
          : truthFromCounts(r.answers, r.supports);
      return [
        r.slug,
        {
          answers: r.answers,
          sides: r.sides ?? [],
          supports: r.supports,
          followers: r.followers,
          weekAnswers: r.week_answers,
          lastAnswerAt: r.last_answer_at,
          people: truth.people,
          backing: truth.backing,
          disagree: truth.disagree,
          truthStatus: truth.status,
          truthStatusSince: truth.since,
        },
      ];
    }),
  );
}

/** Topics with their numbers, for lists and the feed. */
/** The topic list with each topic's top answer and a few of the people who answered (for topic cards). */
export async function getTopicListWithPeople(): Promise<TopicListItem[]> {
  const [list, people] = await Promise.all([getTopicList(), getFeedPeople()]);
  return list.map((t) => ({ ...t, top: people[t.slug]?.top ?? null, voices: people[t.slug]?.voices ?? [] }));
}

export async function getTopicList(): Promise<TopicListItem[]> {
  const [topics, stats] = await Promise.all([getTopics(), getTopicStats()]);
  return topics.map((t) => toListItem(t, stats[t.slug] ?? emptyStat(t.groups.length)));
}

type AnswerRow = {
  id: number;
  user_id: string;
  name: string;
  role: string | null;
  country?: string | null;
  side: number | null;
  viewpoint: string;
  explanation: string;
  source: string | null;
  supports_truth: boolean;
  agrees: number;
  /** Missing before the replies migration has been run. */
  replies?: number;
  created_at: string;
};

export function answerFromRow(topic: Pick<TopicData, "groups">, r: AnswerRow): Answer {
  const text = `${r.viewpoint} ${r.explanation}`;
  // Answers from before sides existed: place them on the closest side.
  const placed = r.side !== null && r.side < topic.groups.length ? r.side : Math.max(0, closestGroup(topic, text));
  return {
    id: Number(r.id),
    group: placed,
    viewpoint: r.viewpoint,
    explanation: r.explanation,
    text,
    key0: r.supports_truth,
    person: r.user_id,
    name: r.name,
    role: r.role,
    country: r.country ?? null,
    source: r.source,
    agree: r.agrees,
    replies: r.replies ?? 0,
    createdAt: r.created_at,
  };
}

/** A topic's visible answers, newest first. */
export async function getTopicAnswers(topic: TopicData): Promise<Answer[]> {
  const client = await live();
  if (!client) return [];
  const { data, error } = await client.rpc("topic_answers", { p_slug: topic.slug });
  if (error || !data) {
    warn("answers", error);
    return [];
  }
  return (data as AnswerRow[]).map((r) => answerFromRow(topic, r));
}

/** Where a topic's hard truth stands; worked out from the answers if the database can't say. */
export async function getTopicTruth(topic: TopicData, answers: Answer[]): Promise<TopicTruth> {
  const fallback = truthFromCounts(answers.length, answers.filter((a) => a.key0).length);
  const client = await live();
  if (!client) return fallback;
  const { data, error } = await client.rpc("topic_truth", { p_slug: topic.slug });
  const r = (data as { people: number; backing: number; disagree: number; truth_status: TruthStatus; truth_status_since: string }[] | null)?.[0];
  if (error || !r) return fallback;
  return { people: r.people, backing: r.backing, disagree: r.disagree, status: r.truth_status, since: r.truth_status_since };
}

/**
 * A topic's AI summaries, checked by an editor: each side's (index = side, null where there is none) and the
 * whole topic's "In short" (stored as side -1). Empty before the summaries migration.
 */
export async function getTopicSummaries(topic: TopicData): Promise<{ sides: (SideSummary | null)[]; inShort: SideSummary | null }> {
  const sides: (SideSummary | null)[] = topic.groups.map(() => null);
  const client = await live();
  if (!client) return { sides, inShort: null };
  const { data, error } = await client.from("side_summaries").select("side, summary, answers_used, updated_at").eq("topic_slug", topic.slug);
  if (error || !data) return { sides, inShort: null };
  let inShort: SideSummary | null = null;
  for (const r of data as SideSummary[]) {
    if (r.side === -1) inShort = r;
    else if (r.side >= 0 && r.side < sides.length) sides[r.side] = r;
  }
  return { sides, inShort };
}

export type TopicUpdate = { id: number; kind: string; title: string; body: string | null; created_at: string };

/** A topic's latest news (new hard truths), newest first. */
export async function getTopicUpdates(slug: string): Promise<TopicUpdate[]> {
  const client = await live();
  if (!client) return [];
  const { data, error } = await client
    .from("topic_updates")
    .select("id, kind, title, body, created_at")
    .eq("topic_slug", slug)
    .order("created_at", { ascending: false })
    .limit(10);
  if (error) return [];
  return (data ?? []) as TopicUpdate[];
}

export type Profile = {
  id: string;
  display_name: string;
  role: string | null;
  created_at: string;
  country: string | null;
  bio: string | null;
  cover: string | null;
  city: string | null;
  languages: string | null;
  show_connections: boolean;
  /** An example profile (see supabase/demo/). */
  is_demo: boolean;
};

export async function getProfile(id: string): Promise<Profile | null> {
  const client = await live();
  if (!client || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const read = (cols: string) => client.from("profiles").select(cols).eq("id", id).maybeSingle();
  let { data, error } = await read("id, display_name, role, created_at, country, bio, cover, city, languages, show_connections, is_demo");
  // Older databases: without the example profiles, connections, profile (bio, cover) or countries migrations.
  if (error) ({ data, error } = await read("id, display_name, role, created_at, country, bio, cover, city, languages, show_connections"));
  if (error) ({ data, error } = await read("id, display_name, role, created_at, country, bio, cover"));
  if (error) ({ data, error } = await read("id, display_name, role, created_at, country"));
  if (error) ({ data } = await read("id, display_name, role, created_at"));
  const row = data as Partial<Profile> | null;
  return row ? ({ country: null, bio: null, cover: null, city: null, languages: null, show_connections: true, is_demo: false, ...row } as Profile) : null;
}

export type PersonStats = { followers: number; following: number };


export async function getPersonStats(id: string): Promise<PersonStats | null> {
  const client = await live();
  if (!client) return null;
  const { data, error } = await client.rpc("person_stats", { p_user: id });
  if (error) return null;
  return ((data as PersonStats[] | null)?.[0] ?? null) as PersonStats | null;
}

export type PersonAnswer = {
  id: number;
  topic_slug: string;
  topic_title: string;
  side: number | null;
  viewpoint: string;
  explanation: string;
  supports_truth: boolean;
  agrees: number;
  created_at: string;
};

export async function getPersonAnswers(id: string): Promise<PersonAnswer[]> {
  const client = await live();
  if (!client) return [];
  const { data } = await client.rpc("person_answers", { p_user: id });
  return (data ?? []) as PersonAnswer[];
}

export type Contribution = { answers: number; topics: number; agrees_received: number; supports: number; early: number };

export const emptyContribution: Contribution = { answers: 0, topics: 0, agrees_received: 0, supports: 0, early: 0 };

export async function getContribution(id: string): Promise<Contribution> {
  const client = await live();
  if (!client) return emptyContribution;
  const { data } = await client.rpc("contribution", { p_user: id });
  return ((data as Contribution[] | null)?.[0] ?? emptyContribution) as Contribution;
}

type FeedRow = { topic_slug: string; answer_id: number; user_id: string; name: string; role: string | null; country: string | null; viewpoint: string; agrees: number; rank: number };

/** Per topic: its top answer and up to three more people who answered (empty before the feed-people migration). */
export async function getFeedPeople(): Promise<Record<string, { top: FeedAnswer; voices: FeedAnswer[] }>> {
  const client = await live();
  if (!client) return {};
  const { data, error } = await client.rpc("feed_people");
  if (error || !data) return {};
  const out: Record<string, { top: FeedAnswer; voices: FeedAnswer[] }> = {};
  for (const r of data as FeedRow[]) {
    const answer: FeedAnswer = { id: r.user_id, name: r.name, role: r.role, country: r.country, answerId: r.answer_id, viewpoint: r.viewpoint, agrees: r.agrees };
    if (r.rank === 1) out[r.topic_slug] = { top: answer, voices: [answer] };
    else out[r.topic_slug]?.voices.push(answer);
  }
  return out;
}
