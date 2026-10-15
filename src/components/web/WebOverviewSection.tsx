import { webOverview } from "@/lib/ai-web";
import { WebOverviewView } from "./WebOverviewView";

/** On a topic page: the AI overview of what the web says about its question (nothing when it's switched off). */
export async function WebOverviewSection({ question, health }: { question: string; health?: boolean }) {
  const overview = await webOverview(question);
  return overview ? <WebOverviewView overview={overview} health={health} /> : null;
}
