import { NextResponse } from "next/server";
import { aiConfigured, translateToChinese } from "@/lib/ai";

const PER_HOUR = 600;
// Best effort (per server instance): translations already made, and how much each visitor asked for this hour.
const cache = new Map<string, string>();
const used = new Map<string, number[]>();

/**
 * For the 中 toggle: what people wrote (answers, replies, new topics), in
 * Chinese. The site's own text is translated in the browser from a
 * dictionary; only text it doesn't know comes here. 503 until the AI is on.
 */
export async function POST(request: Request) {
  if (!aiConfigured) return NextResponse.json({ error: "Translation isn't switched on." }, { status: 503 });
  const { texts } = (await request.json().catch(() => ({}))) as { texts?: unknown };
  const list = Array.isArray(texts) ? texts.filter((t): t is string => typeof t === "string").map((t) => t.slice(0, 1500)).slice(0, 40) : [];
  if (!list.length) return NextResponse.json({ translations: [] });

  const who = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "anon";
  const now = Date.now();
  const todo = list.filter((t) => !cache.has(t));
  const recent = (used.get(who) ?? []).filter((t) => now - t < 3_600_000);
  if (recent.length + todo.length > PER_HOUR) return NextResponse.json({ error: "Too many translations this hour." }, { status: 429 });
  used.set(who, [...recent, ...todo.map(() => now)]);

  if (todo.length) {
    try {
      const out = await translateToChinese(todo);
      todo.forEach((t, i) => {
        const zh = out[i];
        if (zh) cache.set(t, zh);
      });
      if (cache.size > 20_000) for (const k of [...cache.keys()].slice(0, 5_000)) cache.delete(k);
    } catch {
      return NextResponse.json({ error: "Couldn't translate right now." }, { status: 502 });
    }
  }
  return NextResponse.json({ translations: list.map((t) => cache.get(t) ?? null) });
}
