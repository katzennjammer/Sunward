/**
 * Generate test viewpoints for a topic.
 *
 *   node scripts/generate-viewpoints.mts --n 1000                 # local templates (no API key needed)
 *   node scripts/generate-viewpoints.mts --n 100 --source ai      # written by Claude (needs ANTHROPIC_API_KEY)
 *
 * Writes data/raw/<slug>-<n>.json. Later, other sources (e.g. forum imports, where the terms allow it)
 * only need to produce the same RawTopicFile shape.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import type { RawTopicFile, RawViewpoint } from "../src/lib/explore/types.ts";
import { hasClaudeCredentials, parseArgs } from "./lib/args.mts";
import { mulberry32, pick, type Rng } from "./lib/rng.mts";
import * as GetFit from "./topics/get-fit.mts";

const args = parseArgs();
const n = Number(args.n ?? 100);
const source = args.source ?? "local";
const seed = Number(args.seed ?? 42);
const outDir = args.out ?? "data/raw";

const topic = GetFit.TOPIC;

async function main() {
  if (!Number.isFinite(n) || n < 1) throw new Error("--n must be a positive number");
  let viewpoints: RawViewpoint[];
  if (source === "local") viewpoints = generateLocal(n, mulberry32(seed));
  else if (source === "ai") {
    if (!hasClaudeCredentials()) throw new Error("--source ai needs ANTHROPIC_API_KEY (or ANTHROPIC_AUTH_TOKEN) set");
    viewpoints = await generateWithClaude(n, mulberry32(seed));
  } else throw new Error(`Unknown --source ${source} (use "local" or "ai")`);

  const file: RawTopicFile = { ...topic, source, createdAt: new Date().toISOString(), viewpoints };
  mkdirSync(outDir, { recursive: true });
  const out = path.join(outDir, `${topic.slug}-${n}.json`);
  writeFileSync(out, JSON.stringify(file, null, 1));
  console.log(`Wrote ${viewpoints.length} ${source} viewpoints to ${out}`);
}

/* ------------------------------------------------------------- Local */

function persona(rng: Rng, roles: string[]) {
  const role = rng() < 0.75 ? pick(rng, roles) : pick(rng, Object.keys(GetFit.ROLE_AGES));
  const [lo, hi] = GetFit.ROLE_AGES[role] ?? [20, 70];
  const age = lo + Math.floor(rng() * (hi - lo + 1));
  return { role, who: `${pick(rng, GetFit.NAMES)}, ${age}` };
}

const fill = (rng: Rng, s: string) =>
  s
    .replace("{n}", String(2 + Math.floor(rng() * 5)))
    .replace("{weeks}", String(6 + Math.floor(rng() * 20)))
    .replace("{days}", ["two", "three", "four", "five"][Math.floor(rng() * 4)]);

/** Agree counts follow a long tail, like real votes. */
const agreeCount = (rng: Rng) => Math.round(Math.exp(rng() * 5.5) + rng() * 4);

function generateLocal(count: number, rng: Rng): RawViewpoint[] {
  const { THEMES, SHARED_SENTENCES, ROUTINE_SENTENCES, CLOSINGS } = GetFit;
  // Uneven theme sizes, like a real topic.
  const weights = [1.3, 1.1, 1.0, 1.2, 0.8, 0.7];
  const total = weights.reduce((a, b) => a + b, 0);
  const seen = new Set<string>();
  const out: RawViewpoint[] = [];

  for (let i = 0; out.length < count && i < count * 20; i++) {
    let x = rng() * total;
    let ti = 0;
    while (x > weights[ti]) x -= weights[ti++];
    const theme = THEMES[ti];

    const parts = [fill(rng, pick(rng, theme.stories))];
    // About 45% also touch one or two other themes; these become paths that cross faces.
    const asideCount = rng() < 0.45 ? (rng() < 0.3 ? 2 : 1) : 0;
    const others = THEMES.filter((t) => t !== theme);
    for (let a = 0; a < asideCount; a++) {
      const o = others.splice(Math.floor(rng() * others.length), 1)[0];
      parts.push(pick(rng, o.asides));
    }
    const r = rng();
    if (r < 0.74) parts.push(pick(rng, SHARED_SENTENCES));
    else if (r < 0.9) parts.push(pick(rng, ROUTINE_SENTENCES));
    const close = pick(rng, CLOSINGS);
    if (close) parts.push(close);

    const text = parts.join(" ");
    const head = pick(rng, theme.heads);
    const key = head + text;
    if (seen.has(key)) continue;
    seen.add(key);

    const p = persona(rng, theme.roles);
    const expert = ["Doctor", "Professor", "Nutritionist", "Physiotherapist"].includes(p.role);
    out.push({
      id: `v${out.length + 1}`,
      ...p,
      head,
      text,
      source: expert && rng() < 0.6 ? "[link to study]" : "own experience",
      agree: agreeCount(rng),
    });
  }
  return out;
}

/* -------------------------------------------------------------- Claude */

const MODEL = args.model ?? "claude-opus-5-5";
const BATCH = 25;
const PARALLEL = Number(args.parallel ?? 4);

const BatchSchema = z.object({
  viewpoints: z.array(
    z.object({
      role: z.string(),
      who: z.string(),
      head: z.string(),
      text: z.string(),
      source: z.string(),
    }),
  ),
});

const CONTEXTS = [
  "lives in a big city", "lives in a village", "works night shifts", "has bad knees", "has two small kids",
  "used to be an athlete", "has never exercised", "has very little money", "works at a desk all day",
  "does heavy physical work", "is recovering from an illness", "is over 70", "is a teenager", "travels a lot",
];

const SYSTEM = `You write realistic test data for Sunward, a site where ordinary people and experts share their side of a practical question, and the site finds what all sides agree on.

Each viewpoint is from one specific person. Write in plain, everyday English that a 12-year-old can read: short sentences, no jargon, no hashtags, no emoji. People disagree with each other and have different reasons, and that variety is the point: do not make everyone say the same thing, and do not make them all reasonable. Some are experts who cite a study as their source; most speak from their own experience.`;

async function generateWithClaude(count: number, rng: Rng): Promise<RawViewpoint[]> {
  const client = new Anthropic();
  const roles = Object.keys(GetFit.ROLE_AGES);
  const batches = Math.ceil(count / BATCH);
  const results: RawViewpoint[][] = new Array(batches);
  const heads: string[] = [];
  let next = 0;

  async function worker() {
    while (next < batches) {
      const b = next++;
      const size = Math.min(BATCH, count - b * BATCH);
      const seeds = Array.from({ length: size }, () => {
        const p = persona(rng, roles);
        return `- ${p.role}, ${p.who.split(", ")[1]}, who ${pick(rng, CONTEXTS)}`;
      });
      const prompt = `Topic: "${topic.title}"

Write ${size} viewpoints, one for each of these people, in this order:
${seeds.join("\n")}

For each: "role" (as given), "who" (a first name and age, e.g. "Mia, 16"), "head" (their main advice in under 10 words), "text" (2 to 4 sentences explaining why they think so, from their life), "source" ("own experience", or "[link to study]" for experts citing research).

Avoid repeating these existing heads:
${heads.slice(-60).join("\n") || "(none yet)"}`;

      for (let attempt = 0; ; attempt++) {
        try {
          const res = await client.beta.messages.parse({
            model: MODEL,
            max_tokens: 16000,
            betas: ["server-side-fallback-2026-07-01"],
            fallbacks: "default",
            output_config: { effort: "medium", format: betaZodOutputFormat(BatchSchema) },
            system: SYSTEM,
            messages: [{ role: "user", content: prompt }],
          });
          if (res.stop_reason === "refusal") throw new Error(`batch ${b} refused`);
          if (!res.parsed_output) throw new Error(`batch ${b}: no parsed output (stop_reason ${res.stop_reason})`);
          results[b] = res.parsed_output.viewpoints.map((v) => ({ ...v, id: "", agree: agreeCount(rng) }));
          heads.push(...res.parsed_output.viewpoints.map((v) => v.head));
          console.log(`batch ${b + 1}/${batches} ok`);
          break;
        } catch (err) {
          if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.BadRequestError) throw err;
          if (attempt >= 2) throw err;
          console.warn(`batch ${b + 1} failed (${(err as Error).message}), retrying`);
        }
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(PARALLEL, batches) }, worker));
  return results.flat().map((v, i) => ({ ...v, id: `v${i + 1}` }));
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
