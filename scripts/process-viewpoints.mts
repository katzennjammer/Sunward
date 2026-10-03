/**
 * Make sense of a pile of viewpoints:
 *   1. group similar viewpoints into clusters (TF-IDF + spherical k-means, runs locally in well under a second for 10,000)
 *   2. find Key 0, the keyword every cluster shares, and Key 1, one shared by several
 *   3. name each cluster and write the hard truth (Claude when credentials are set, simple heuristics otherwise)
 *   4. add layout hints for the visualization (which other clusters each viewpoint touches, how typical it is)
 *
 *   node scripts/process-viewpoints.mts --in data/raw/get-fit-100.json            # --k 6 --no-ai
 *
 * Writes public/data/<slug>-<n>.json.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import type { Cluster, ProcessedTopic, RawTopicFile, Viewpoint } from "../src/lib/explore/types.ts";
import { hasClaudeCredentials, parseArgs } from "./lib/args.mts";
import { hash01, mulberry32, type Rng } from "./lib/rng.mts";
import { stem, tokenize } from "./lib/text.mts";

const args = parseArgs();
if (!args.in) {
  console.error("Usage: node scripts/process-viewpoints.mts --in data/raw/<slug>-<n>.json [--k 6] [--no-ai]");
  process.exit(1);
}
const K = Number(args.k ?? 6);
const useAI = args["no-ai"] !== "true" && hasClaudeCredentials();
const MODEL = args.model ?? "claude-opus-5-5";
const outDir = args.out ?? "public/data";

type Sparse = { idx: Int32Array; val: Float64Array };

async function main() {
  const t0 = performance.now();
  const raw: RawTopicFile = JSON.parse(readFileSync(args.in, "utf8"));
  const docs = raw.viewpoints;
  const N = docs.length;
  if (N < K * 2) throw new Error(`Need at least ${K * 2} viewpoints for k=${K}`);

  /* ---- 1. Vectors */
  const titleStems = new Set(tokenize(raw.title + " " + raw.path.join(" ")).stems);
  // The headline is the person's main point, so it counts twice.
  const toks = docs.map((d) => tokenize(`${d.head} ${d.head} ${d.text}`));
  const surfaceCount = new Map<string, Map<string, number>>();
  const df = new Map<string, number>();
  for (const t of toks) {
    for (const s of new Set(t.stems)) df.set(s, (df.get(s) ?? 0) + 1);
    for (const [s, w] of t.surface) {
      const m = surfaceCount.get(s) ?? new Map<string, number>();
      m.set(w, (m.get(w) ?? 0) + 1);
      surfaceCount.set(s, m);
    }
  }
  const display = (s: string) => {
    const m = surfaceCount.get(s);
    return m ? [...m].sort((a, b) => b[1] - a[1])[0][0] : s;
  };

  const minDf = Math.max(2, Math.round(N * 0.002));
  // Words nearly everyone uses (like Key 0) cannot tell groups apart, so they are left out of the grouping.
  const maxDf = N * 0.3;
  const vocab = [...df]
    .filter(([s, c]) => c >= minDf && c <= maxDf && !titleStems.has(s))
    .map(([s]) => s)
    .sort();
  const vIndex = new Map(vocab.map((s, i) => [s, i]));
  const V = vocab.length;
  const idf = vocab.map((s) => Math.log(N / df.get(s)!));

  const vecs: Sparse[] = toks.map((t) => {
    const tf = new Map<number, number>();
    for (const s of t.stems) {
      const i = vIndex.get(s);
      if (i !== undefined) tf.set(i, (tf.get(i) ?? 0) + 1);
    }
    const idx = Int32Array.from([...tf.keys()].sort((a, b) => a - b));
    const val = Float64Array.from(idx, (i) => (1 + Math.log(tf.get(i)!)) * idf[i]);
    const norm = Math.hypot(...val) || 1;
    for (let k = 0; k < val.length; k++) val[k] /= norm;
    return { idx, val };
  });

  /* ---- 2. Clusters */
  const { assign, centroids } = bestKMeans(vecs, V, K, mulberry32(7), 6);
  // Re-number clusters largest first.
  const sizes = Array.from({ length: K }, (_, c) => assign.filter((a) => a === c).length);
  const order = sizes.map((_, c) => c).sort((a, b) => sizes[b] - sizes[a]);
  const remap = new Map(order.map((c, i) => [c, i]));
  const C = order.map((c) => centroids[c]);
  const home = assign.map((a) => remap.get(a)!);
  const members = Array.from({ length: K }, (_, c) => home.flatMap((h, i) => (h === c ? [i] : [])));
  const sims = vecs.map((v) => C.map((c) => dotSD(v, c)));

  /* ---- 3. Keywords, Key 0, Key 1 */
  const dfIn = Array.from({ length: K }, () => new Map<string, number>());
  toks.forEach((t, i) => {
    for (const s of new Set(t.stems)) dfIn[home[i]].set(s, (dfIn[home[i]].get(s) ?? 0) + 1);
  });
  const cover = (s: string, c: number) => (dfIn[c].get(s) ?? 0) / members[c].length;

  const candidates = [...df.keys()].filter((s) => df.get(s)! >= minDf && !titleStems.has(s));
  const key0Stem = candidates
    .map((s) => ({ s, min: Math.min(...members.map((_, c) => cover(s, c))), all: df.get(s)! }))
    .sort((a, b) => b.min - a.min || b.all - a.all)[0].s;
  const key0Word = display(key0Stem);
  const key0Clusters = members.filter((_, c) => cover(key0Stem, c) >= 0.2).length;

  const keywords = members.map((m, c) =>
    candidates
      .filter((s) => s !== key0Stem)
      .map((s) => {
        const inside = cover(s, c);
        const outside = ((df.get(s) ?? 0) - (dfIn[c].get(s) ?? 0)) / Math.max(1, N - m.length);
        return { s, score: inside - outside };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map((x) => x.s),
  );

  const key1 =
    candidates
      .filter((s) => s !== key0Stem)
      .map((s) => {
        const cl = members.flatMap((_, c) => (cover(s, c) >= 0.15 ? [c] : []));
        return { s, cl, all: df.get(s)! };
      })
      .filter((x) => x.cl.length >= 2 && x.cl.length < K)
      .sort((a, b) => b.cl.length - a.cl.length || b.all - a.all)[0] ?? null;

  /* ---- 4. Viewpoints with layout hints */
  const viewpoints: Viewpoint[] = docs.map((d, i) => {
    const s = sims[i];
    const own = s[home[i]];
    const l = s
      .map((v, c) => ({ v, c }))
      .filter(({ v, c }) => c !== home[i] && v > 0.05 && v >= own * 0.4)
      .sort((a, b) => b.v - a.v)
      .slice(0, 2)
      .map((x) => x.c);
    return {
      id: d.id,
      r: d.role,
      w: d.who,
      h: d.head,
      t: markKeyword(d.text, key0Stem),
      s: d.source,
      a: d.agree,
      c: home[i],
      l,
      d: 0,
      j: Number(hash01(d.id + d.who).toFixed(4)),
    };
  });
  members.forEach((m) => {
    const ss = m.map((i) => sims[i][home[i]]);
    const hi = Math.max(...ss);
    const lo = Math.min(...ss);
    m.forEach((i, k) => (viewpoints[i].d = Number((hi > lo ? (hi - ss[k]) / (hi - lo) : 0.5).toFixed(3))));
  });

  const clusters: Cluster[] = members.map((m, c) => ({
    id: c,
    name: "",
    summary: "",
    keywords: keywords[c].map(display),
    size: m.length,
    representatives: [...m].sort((a, b) => sims[b][c] - sims[a][c]).slice(0, 8),
    key0Share: Number(cover(key0Stem, c).toFixed(3)),
  }));

  const similarity = C.map((a) => C.map((b) => Number(dotDD(a, b).toFixed(3))));
  const key0Share = (df.get(key0Stem) ?? 0) / N;

  /* ---- 5. Names and the hard truth */
  let hardTruth: string;
  let disagreement: string | null = null;
  let processedBy = "local";
  if (useAI) {
    const ai = await nameWithClaude(raw, clusters, viewpoints, key0Word, key0Share, key1 ? display(key1.s) : null);
    ai.clusters.forEach((x) => {
      if (clusters[x.id]) Object.assign(clusters[x.id], { name: x.name, summary: x.summary });
    });
    hardTruth = ai.hardTruth.includes("[") ? ai.hardTruth : ai.hardTruth.replace(new RegExp(`\\b(${key0Word})\\b`, "i"), "[$1]");
    disagreement = ai.disagreement;
    processedBy = "ai";
  } else {
    clusters.forEach((c) => {
      c.name = c.keywords.slice(0, 2).map(cap).join(" & ");
      c.summary = `Most of these ${c.size} viewpoints talk about ${c.keywords.slice(0, 3).map((k) => `“${k}”`).join(", ")}.`;
    });
    hardTruth = `Whatever the method, ${Math.round(key0Share * 100)}% of people, across ${key0Clusters} of ${K} groups, say it comes down to being [${key0Word}].`;
  }
  // Fill any cluster the model skipped.
  clusters.forEach((c) => (c.name ||= c.keywords.slice(0, 2).map(cap).join(" & ")));

  const result: ProcessedTopic = {
    slug: raw.slug,
    title: raw.title,
    path: raw.path,
    dataSource: raw.source,
    processedBy,
    processedAt: new Date().toISOString(),
    key0: { word: key0Word, share: Number(key0Share.toFixed(3)), clustersWithIt: key0Clusters },
    key1: key1 ? { word: display(key1.s), clusters: key1.cl } : null,
    hardTruth,
    disagreement,
    clusters,
    similarity,
    viewpoints,
  };

  mkdirSync(outDir, { recursive: true });
  const out = path.join(outDir, `${raw.slug}-${N}.json`);
  writeFileSync(out, JSON.stringify(result));
  const ms = Math.round(performance.now() - t0);
  console.log(`Processed ${N} viewpoints (${V} terms, k=${K}, ${processedBy}) in ${ms} ms → ${out}`);
  console.log(`  Key 0: “${key0Word}” in ${Math.round(key0Share * 100)}% of viewpoints, ${key0Clusters}/${K} clusters`);
  if (key1) console.log(`  Key 1: “${display(key1.s)}” in ${key1.cl.length} clusters`);
  clusters.forEach((c) => console.log(`  [${c.id}] ${c.name} (${c.size}): ${c.keywords.join(", ")}`));
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Wrap the first word whose stem is Key 0 in [brackets]. */
function markKeyword(text: string, key0Stem: string) {
  let done = false;
  return text.replace(/[[\]]/g, "").replace(/[A-Za-z]+/g, (w) => {
    if (done || stem(w.toLowerCase()) !== key0Stem) return w;
    done = true;
    return `[${w}]`;
  });
}

/* ------------------------------------------------------------ k-means */

function dotSD(a: Sparse, b: Float64Array) {
  let s = 0;
  for (let k = 0; k < a.idx.length; k++) s += a.val[k] * b[a.idx[k]];
  return s;
}
function dotSS(a: Sparse, b: Sparse) {
  let s = 0;
  for (let i = 0, j = 0; i < a.idx.length && j < b.idx.length; ) {
    if (a.idx[i] === b.idx[j]) s += a.val[i++] * b.val[j++];
    else if (a.idx[i] < b.idx[j]) i++;
    else j++;
  }
  return s;
}
function dotDD(a: Float64Array, b: Float64Array) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}
function normalize(v: Float64Array): Float64Array {
  const n = Math.sqrt(dotDD(v, v)) || 1;
  for (let i = 0; i < v.length; i++) v[i] /= n;
  return v;
}

/** Spherical k-means (cosine similarity) with k-means++ seeding; best of several restarts. */
function bestKMeans(vecs: Sparse[], V: number, K: number, rng: Rng, restarts: number) {
  let best: { assign: number[]; centroids: Float64Array[]; score: number } | null = null;
  for (let r = 0; r < restarts; r++) {
    const run = kmeans(vecs, V, K, rng);
    if (!best || run.score > best.score) best = run;
  }
  return best!;
}

function kmeans(vecs: Sparse[], V: number, K: number, rng: Rng) {
  const N = vecs.length;
  // k-means++ seeding
  const seeds = [Math.floor(rng() * N)];
  const dist = new Float64Array(N).fill(Infinity);
  while (seeds.length < K) {
    const last = vecs[seeds[seeds.length - 1]];
    let total = 0;
    for (let i = 0; i < N; i++) {
      dist[i] = Math.min(dist[i], 1 - dotSS(vecs[i], last));
      total += dist[i] * dist[i];
    }
    let x = rng() * total;
    let pickI = 0;
    for (; pickI < N - 1; pickI++) if ((x -= dist[pickI] * dist[pickI]) <= 0) break;
    seeds.push(pickI);
  }
  let centroids: Float64Array[] = seeds.map((i) => {
    const c = new Float64Array(V);
    vecs[i].idx.forEach((k, j) => (c[k] = vecs[i].val[j]));
    return c;
  });

  const assign = new Array<number>(N).fill(-1);
  let score = 0;
  for (let iter = 0; iter < 40; iter++) {
    let changed = 0;
    score = 0;
    for (let i = 0; i < N; i++) {
      let bc = 0;
      let bs = -Infinity;
      for (let c = 0; c < K; c++) {
        const s = dotSD(vecs[i], centroids[c]);
        if (s > bs) [bs, bc] = [s, c];
      }
      score += bs;
      if (assign[i] !== bc) [assign[i], changed] = [bc, changed + 1];
    }
    const next = centroids.map(() => new Float64Array(V));
    const counts = new Array(K).fill(0);
    for (let i = 0; i < N; i++) {
      const c = next[assign[i]];
      counts[assign[i]]++;
      vecs[i].idx.forEach((k, j) => (c[k] += vecs[i].val[j]));
    }
    // An empty cluster takes the point that fits its own cluster worst.
    for (let c = 0; c < K; c++) {
      if (counts[c]) continue;
      let worst = 0;
      let ws = Infinity;
      for (let i = 0; i < N; i++) {
        const s = dotSD(vecs[i], centroids[assign[i]]);
        if (s < ws) [ws, worst] = [s, i];
      }
      vecs[worst].idx.forEach((k, j) => (next[c][k] = vecs[worst].val[j]));
      assign[worst] = c;
    }
    centroids = next.map(normalize);
    if (changed === 0) break;
  }
  return { assign, centroids, score };
}

/* ------------------------------------------------------------- Claude */

const NamingSchema = z.object({
  clusters: z.array(z.object({ id: z.number(), name: z.string(), summary: z.string() })),
  hardTruth: z.string(),
  disagreement: z.string().nullable(),
});

async function nameWithClaude(
  raw: RawTopicFile,
  clusters: Cluster[],
  viewpoints: Viewpoint[],
  key0: string,
  key0Share: number,
  key1: string | null,
) {
  const client = new Anthropic();
  const groups = clusters
    .map((c) => {
      const examples = c.representatives.map((i) => `  - ${viewpoints[i].h} ${viewpoints[i].t.replace(/[[\]]/g, "")}`);
      return `Group ${c.id} (${c.size} viewpoints; distinctive words: ${c.keywords.join(", ")})\n${examples.join("\n")}`;
    })
    .join("\n\n");

  const prompt = `Topic: "${raw.title}". ${viewpoints.length} people shared their side. They were grouped automatically by similar wording.

${groups}

The one word found in every group (Key 0) is "${key0}", used by ${Math.round(key0Share * 100)}% of all viewpoints.${key1 ? ` A word several groups share (Key 1) is "${key1}".` : ""}

Return:
- clusters: for every group id, a "name" of 2 to 4 plain words that says what that group believes (e.g. "Lift heavy, slowly"), and a one-sentence "summary".
- hardTruth: one plain sentence, under 25 words, stating what all groups agree on. Ground it in the examples, do not invent claims. Include the word "${key0}" (or a form of it) exactly once, wrapped in square brackets.
- disagreement: a short phrase naming where the groups most clearly disagree, or null if they do not.

Write for a 12-year-old reader.`;

  const res = await client.beta.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "high", format: betaZodOutputFormat(NamingSchema) },
    messages: [{ role: "user", content: prompt }],
  });
  if (res.stop_reason === "refusal" || !res.parsed_output) {
    throw new Error(`Naming failed (stop_reason ${res.stop_reason}). Re-run with --no-ai for heuristic names.`);
  }
  return res.parsed_output;
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
