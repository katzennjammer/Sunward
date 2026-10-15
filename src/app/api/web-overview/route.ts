import { NextResponse } from "next/server";
import { webOverview, webSearchConfigured } from "@/lib/ai-web";
import { createSupabaseServer } from "@/lib/supabase/server";
import { supabaseConfigured } from "@/lib/supabase/config";

const PER_DAY = 20;
// Best effort (per server instance): signed-in members get up to 20 new overviews a day.
const used = new Map<string, number[]>();

/** Signed-in members only: the AI overview of what the web says about a search. */
export async function POST(request: Request) {
  if (!webSearchConfigured || !supabaseConfigured) return NextResponse.json({ error: "AI overviews aren't switched on." }, { status: 503 });
  const supabase = await createSupabaseServer();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });

  const { q } = (await request.json().catch(() => ({}))) as { q?: string };
  const query = (q ?? "").trim().slice(0, 200);
  if (query.length < 4) return NextResponse.json({ error: "Type a longer question." }, { status: 400 });

  const now = Date.now();
  const mine = (used.get(data.user.id) ?? []).filter((t) => now - t < 86_400_000);
  if (mine.length >= PER_DAY) return NextResponse.json({ error: "You've used today's AI overviews. Try again tomorrow." }, { status: 429 });
  used.set(data.user.id, [...mine, now]);

  const overview = await webOverview(query);
  if (!overview) return NextResponse.json({ error: "Couldn't get an overview for this one. Try other words." }, { status: 502 });
  return NextResponse.json({ overview });
}
