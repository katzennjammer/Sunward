/**
 * The AI service used to summarise answers, on the server only. Works with any
 * provider that speaks the common "OpenAI-compatible" chat format (Alibaba
 * Cloud Qwen / Model Studio, Azure OpenAI, DeepSeek, OpenRouter, …), set on
 * Vercel as AI_BASE_URL, AI_API_KEY and AI_MODEL. See AI_SETUP.md.
 */
import { openAiBase } from "./ai-config";

const BASE = openAiBase();
const KEY = (process.env.AI_API_KEY ?? "").trim();
export const AI_MODEL = (process.env.AI_MODEL ?? "").trim();

export const aiConfigured = Boolean(BASE && KEY && AI_MODEL);

export type SideAnswers = { side: number; name: string; claim: string; answers: { viewpoint: string; explanation: string; agrees: number }[] };

const SYSTEM = `You summarise what ordinary people said on one question, side by side, for a website where everyone's experience counts.
For each side, write 1 or 2 plain sentences (at most 45 words) saying what the people on that side say and why.
Then write "overall": 2 or 3 plain sentences (at most 70 words) on the whole question: where the sides agree, where they differ.
Rules: use only what is in their answers; add no facts, advice or opinions of your own; no names; neutral, simple words;
if they disagree among themselves, say so. Reply with JSON only: {"overall":"...","sides":[{"side":1,"summary":"..."}]}.`;

/** The whole-topic summary ("In short" on the topic page) is stored as side -1, next to the sides' own. */
export const OVERALL = -1;

/** Asks the AI for one summary per side that has answers, plus one for the whole topic (side OVERALL). */
export async function summariseSides(question: string, sides: SideAnswers[]): Promise<{ side: number; summary: string }[]> {
  if (!aiConfigured) throw new Error("AI is not connected (AI_BASE_URL, AI_API_KEY and AI_MODEL are not set).");
  const withAnswers = sides.filter((s) => s.answers.length);
  if (!withAnswers.length) return [];
  const user =
    `Question: ${question}\n\n` +
    withAnswers
      .map(
        (s) =>
          `Side ${s.side + 1}: ${s.name}\n` +
          s.answers
            .map((a, i) => `${i + 1}. ${a.viewpoint.slice(0, 140)} — ${a.explanation.slice(0, 320).replace(/\s+/g, " ")}`)
            .join("\n"),
      )
      .join("\n\n");

  const res = await fetch(`${BASE}/chat/completions`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${KEY}` },
    body: JSON.stringify({
      model: AI_MODEL,
      temperature: 0.2,
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: user },
      ],
    }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`The AI service said ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const text = json.choices?.[0]?.message?.content ?? "";
  // Some models wrap the JSON in prose or a code block: take the outermost {...}.
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end < start) throw new Error("The AI didn't reply with summaries. Please try again.");
  const parsed = JSON.parse(text.slice(start, end + 1)) as { overall?: string; sides?: { side: number; summary: string }[] };
  const known = new Set(withAnswers.map((s) => s.side));
  const out = (parsed.sides ?? [])
    .map((s) => ({ side: Number(s.side) - 1, summary: String(s.summary ?? "").trim().slice(0, 600) }))
    .filter((s) => known.has(s.side) && s.summary);
  const overall = String(parsed.overall ?? "").trim().slice(0, 600);
  return overall ? [{ side: OVERALL, summary: overall }, ...out] : out;
}

const TRANSLATE = `Translate each text into Traditional Chinese as written in Hong Kong (standard written Chinese, not Cantonese slang).
Keep names, numbers, links and emoji as they are. Keep the meaning and tone; don't add or explain anything.
Reply with JSON only: {"t":["...", "..."]}, one translation per text, in the same order.`;

/** People's own words (answers, replies, new topics) in Chinese, for the 中 toggle. Null where a text failed. */
export async function translateToChinese(texts: string[]): Promise<(string | null)[]> {
  if (!aiConfigured) throw new Error("AI is not connected.");
  const res = await fetch(`${BASE}/chat/completions`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${KEY}` },
    body: JSON.stringify({
      model: AI_MODEL,
      temperature: 0.1,
      messages: [
        { role: "system", content: TRANSLATE },
        { role: "user", content: JSON.stringify({ texts }) },
      ],
    }),
    signal: AbortSignal.timeout(45_000),
  });
  if (!res.ok) throw new Error(`The AI service said ${res.status}`);
  const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const text = json.choices?.[0]?.message?.content ?? "";
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end < start) throw new Error("No translation came back.");
  const parsed = JSON.parse(text.slice(start, end + 1)) as { t?: unknown[] };
  return texts.map((_, i) => {
    const v = parsed.t?.[i];
    return typeof v === "string" && v.trim() ? v.trim().slice(0, 2000) : null;
  });
}
