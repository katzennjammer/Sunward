import { NextResponse } from "next/server";
import { words } from "@/data/topics/search";
import { pubmed, wikipedia, type ExternalResult } from "@/lib/external";
import { createSupabaseServer } from "@/lib/supabase/server";
import { supabaseConfigured } from "@/lib/supabase/config";

/** Words in a question that say nothing about its subject ("Is coffee bad for me?" → "coffee"). */
const VAGUE = new Set(["bad", "good", "better", "best", "worse", "really", "true", "fine", "ok", "okay", "get", "make", "start", "stop", "much", "many", "why", "when", "does", "you", "your", "we", "are", "with", "should", "need", "all", "every", "day"]);
const subject = (s: string) => words(s).filter((w) => !VAGUE.has(w));

/**
 * Editors only: candidate sources for a side's label (PubMed review articles
 * and Wikipedia). Nothing is attached automatically: the editor opens each
 * one, checks it really backs the side, and attaches the ones that do.
 */
export async function POST(request: Request) {
  if (!supabaseConfigured) return NextResponse.json({ error: "Accounts aren't connected." }, { status: 503 });
  const supabase = await createSupabaseServer();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (isAdmin !== true) return NextResponse.json({ error: "Only editors can do this." }, { status: 403 });
  const body = (await request.json().catch(() => ({}))) as { query?: string; topic?: string; side?: string; keywords?: string[] };

  // The editor's own words if they typed any; otherwise the topic's subject with the side's key words, then broader.
  const typed = (body.query ?? "").trim().slice(0, 200);
  const topic = subject(body.topic ?? "").slice(0, 3);
  const key = (body.keywords ?? []).flatMap((k) => subject(k)).slice(0, 3);
  const side = subject(body.side ?? "").slice(0, 3);
  const tries = typed ? [typed] : [...new Set([[...topic, ...key].join(" "), [...topic, ...side].join(" "), topic.join(" ")])].filter(Boolean);
  if (!tries.length) return NextResponse.json({ results: [] });

  let research: ExternalResult[] = [];
  for (const q of tries) {
    research = await pubmed(q, 6);
    if (research.length) break;
  }
  const wiki = await wikipedia(typed || topic.join(" "), 2);
  return NextResponse.json({ results: [...research, ...wiki], query: tries[0] });
}
