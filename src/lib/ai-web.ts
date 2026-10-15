/**
 * "AI overview from the web": the AI service searches the web and summarises
 * what outside sources say about a question, citing each one. Server only.
 *
 * Uses Alibaba Cloud Model Studio's own (DashScope) API, because its
 * OpenAI-compatible API doesn't return the sources. Switched off unless
 * AI_WEB_SEARCH=on, since every search costs money. Each question is searched
 * at most once a day (cached). See AI_SETUP.md.
 */
import { unstable_cache } from "next/cache";

const KEY = process.env.AI_API_KEY ?? "";
const BASE = (process.env.AI_BASE_URL ?? "").replace(/\/+$/, "");
/** The DashScope text-generation address: set it, or it's worked out from an Alibaba AI_BASE_URL (".../compatible-mode/v1"). */
const URL_ =
  process.env.AI_WEB_SEARCH_URL ||
  (BASE.endsWith("/compatible-mode/v1") ? BASE.replace(/\/compatible-mode\/v1$/, "/api/v1/services/aigc/text-generation/generation") : "");
const MODEL = process.env.AI_WEB_SEARCH_MODEL || process.env.AI_MODEL || "";

export const webSearchConfigured = process.env.AI_WEB_SEARCH === "on" && Boolean(KEY && URL_ && MODEL);

export type WebSource = { n: number; title: string; url: string };
export type WebOverview = {
  /** Short points, each with [n] markers that point at `sources`. */
  points: string[];
  sources: WebSource[];
  model: string;
  at: string;
};

const PROMPT = (q: string) =>
  `Search the web for reliable sources (health bodies, universities, research reviews, major reference works) about this question, ` +
  `then summarise what they say for an ordinary reader.\n\nQuestion: ${q}\n\n` +
  `Rules: write 3 to 5 short bullet points, each starting with "- ". Each point is one or two plain sentences and ends with the ` +
  `numbers of the sources it comes from, like [1] or [2][3]. Say where sources disagree. Use only what the sources say; no ` +
  `advice of your own and no personal medical advice. Write in the same language as the question. No headings, no other text.`;

async function search(question: string): Promise<WebOverview> {
  const res = await fetch(URL_, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${KEY}` },
    body: JSON.stringify({
      model: MODEL,
      input: { messages: [{ role: "user", content: PROMPT(question) }] },
      parameters: {
        enable_search: true,
        search_options: { search_strategy: "agent", enable_source: true },
        result_format: "message",
      },
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`The AI service said ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const json = (await res.json()) as {
    output?: {
      choices?: { message?: { content?: string } }[];
      search_info?: { search_results?: { index?: number; title?: string; url?: string }[] };
    };
  };
  const text = json.output?.choices?.[0]?.message?.content ?? "";
  const sources = (json.output?.search_info?.search_results ?? [])
    .filter((s) => typeof s.url === "string" && /^https?:\/\//.test(s.url))
    .map((s, i) => ({ n: Number(s.index) || i + 1, title: String(s.title || s.url).trim().slice(0, 200), url: s.url! }));
  const points = text
    .split(/\n+/)
    .map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim())
    .filter((l) => l.length > 8)
    .slice(0, 6)
    .map((l) => l.replace(/\*\*/g, "").slice(0, 600));
  // Without sources there is nothing to check the summary against: show nothing rather than unsourced claims.
  if (!points.length || !sources.length) throw new Error("No sourced overview came back.");
  return { points, sources, model: MODEL, at: new Date().toISOString() };
}

const cached = unstable_cache(search, ["web-overview-v1"], { revalidate: 60 * 60 * 24 });

/** The overview for a question (cached a day), or null if it's off or failed. */
export async function webOverview(question: string): Promise<WebOverview | null> {
  if (!webSearchConfigured) return null;
  const q = question.trim().replace(/\s+/g, " ").slice(0, 200);
  if (q.length < 4) return null;
  try {
    return await cached(q.toLowerCase());
  } catch (e) {
    console.warn(`Sunward: web overview failed (${(e as Error).message})`);
    return null;
  }
}
