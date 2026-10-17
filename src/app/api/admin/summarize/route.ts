import { NextResponse } from "next/server";
import { AI_MODEL, OVERALL, aiConfigured, summariseSides, type SideAnswers } from "@/lib/ai";
import { getTopic, getTopicAnswers } from "@/lib/data";
import { createSupabaseServer } from "@/lib/supabase/server";
import { supabaseConfigured } from "@/lib/supabase/config";

/**
 * Editors only: drafts an AI summary for each side of a topic from its
 * answers, and one for the whole topic ("In short", side -1). Nothing is
 * saved here; the editor checks and edits the drafts in /admin, then saves
 * them (row level security lets only admins write them).
 */
export async function POST(request: Request) {
  if (!supabaseConfigured) return NextResponse.json({ error: "Accounts aren't connected." }, { status: 503 });
  const supabase = await createSupabaseServer();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (isAdmin !== true) return NextResponse.json({ error: "Only editors can do this." }, { status: 403 });
  if (!aiConfigured) return NextResponse.json({ error: "AI isn't connected yet: add AI_BASE_URL, AI_API_KEY and AI_MODEL on Vercel (see AI_SETUP.md)." }, { status: 503 });

  const { slug } = (await request.json().catch(() => ({}))) as { slug?: string };
  const topic = slug ? await getTopic(slug) : null;
  if (!topic) return NextResponse.json({ error: "No such topic." }, { status: 404 });
  const answers = await getTopicAnswers(topic);

  // Up to 40 answers per side, most agreed with first.
  const sides: SideAnswers[] = topic.groups.map((g, i) => ({
    side: i,
    name: g.name,
    claim: g.summary,
    answers: answers
      .filter((a) => a.group === i)
      .sort((a, b) => b.agree - a.agree)
      .slice(0, 40)
      .map((a) => ({ viewpoint: a.viewpoint, explanation: a.explanation, agrees: a.agree })),
  }));
  try {
    const summaries = await summariseSides(topic.title, sides);
    return NextResponse.json({
      model: AI_MODEL,
      // The whole-topic summary covers every answer that was sent.
      summaries: summaries.map((s) => ({ ...s, answers: s.side === OVERALL ? sides.reduce((n, x) => n + x.answers.length, 0) : sides[s.side].answers.length })),
    });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
