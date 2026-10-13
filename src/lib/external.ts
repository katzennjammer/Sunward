/**
 * Outside sources for the search page ("From elsewhere"): Wikipedia for
 * everything, PubMed review articles for health questions. Fetched on the
 * server, cached for a day per query, and never counted as Sunward answers.
 * Both are free and need no key. If a source is slow or down, its results are
 * simply left out.
 */
import { words } from "@/data/topics/search";

export type ExternalResult = {
  source: "Wikipedia" | "PubMed";
  title: string;
  /** Wikipedia: the article's opening; PubMed: journal and year. */
  text: string;
  url: string;
};

// Wikimedia asks API users to say who they are and how to reach them.
const HEADERS = { "user-agent": "Sunward/1.0 (https://github.com/katzennjammer/Sunward)", accept: "application/json" };
const DAY = 60 * 60 * 24;

async function getJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { headers: HEADERS, next: { revalidate: DAY }, signal: AbortSignal.timeout(4000) });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

const hasChinese = (s: string) => /[㐀-鿿]/.test(s);

/** Albums, films, songs and the like match questions by title but aren't what people mean. */
const OFF_TOPIC = /\b(album|film|song|single|band|novel|episode|television|tv series|video game|rapper|singer|musician)\b/i;

/** The first two sentences, so every card is about the same length. */
const opening = (s: string) => (s.match(/^(.+?[.!?。])(\s|$)(.+?[.!?。])?/)?.[0] ?? s).trim();

export async function wikipedia(query: string, limit = 2): Promise<ExternalResult[]> {
  const zh = hasChinese(query);
  const q = zh ? query.trim() : words(query).join(" ");
  if (!q) return [];
  const host = zh ? "zh.wikipedia.org" : "en.wikipedia.org";
  const found = await getJson<{ pages: { key: string; description: string | null }[] }>(
    `https://${host}/w/rest.php/v1/search/page?q=${encodeURIComponent(q)}&limit=6`,
  );
  const keys = (found?.pages ?? []).filter((p) => !OFF_TOPIC.test(p.description ?? "")).map((p) => p.key);
  const pages = await Promise.all(
    keys.slice(0, limit + 2).map((k) =>
      getJson<{ type: string; title: string; extract: string; content_urls?: { desktop?: { page?: string } } }>(
        `https://${host}/api/rest_v1/page/summary/${encodeURIComponent(k)}`,
      ),
    ),
  );
  return pages
    .filter((p): p is NonNullable<typeof p> => !!p && p.type === "standard" && !!p.extract && !!p.content_urls?.desktop?.page)
    .slice(0, limit)
    .map((p) => ({
      source: "Wikipedia",
      title: p.title,
      text: opening(p.extract),
      url: p.content_urls!.desktop!.page!,
    }));
}

/** Review articles (summaries of many studies), most relevant first. */
export async function pubmed(query: string, limit = 3): Promise<ExternalResult[]> {
  const q = words(query).join(" ");
  if (!q || hasChinese(query)) return [];
  const base = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils";
  const term = `${q} AND review[pt] AND english[lang]`;
  const found = await getJson<{ esearchresult?: { idlist?: string[] } }>(
    `${base}/esearch.fcgi?db=pubmed&retmode=json&sort=relevance&retmax=${limit}&tool=sunward&term=${encodeURIComponent(term)}`,
  );
  const ids = found?.esearchresult?.idlist ?? [];
  if (!ids.length) return [];
  const sum = await getJson<{ result?: Record<string, { title?: string; fulljournalname?: string; source?: string; pubdate?: string }> }>(
    `${base}/esummary.fcgi?db=pubmed&retmode=json&tool=sunward&id=${ids.join(",")}`,
  );
  return ids.flatMap((id) => {
    const r = sum?.result?.[id];
    if (!r?.title) return [];
    const year = r.pubdate?.slice(0, 4);
    return [
      {
        source: "PubMed" as const,
        title: r.title.replace(/<[^>]+>/g, ""),
        text: ["Review article", r.fulljournalname || r.source, year].filter(Boolean).join(" · "),
        url: `https://pubmed.ncbi.nlm.nih.gov/${id}/`,
      },
    ];
  });
}

// Word starts, so "eat" matches "eating" but not "great".
const HEALTH_WORDS =
  /\b(health|sleep|diet|weight|eat|food|coffee|caffeine|sugar|salt|exercis|fit\b|fitness|workout|pain|sick|disease|doctor|medic|vitamin|blood|heart|stress|anxi|depress|mental|pregnan|baby|babies|smok|alcohol|drink|cancer|diabet|skin|tooth|teeth|vaccin|virus|flu\b|fever|lose weight)/i;

/** Health questions also get research reviews. */
export const isHealthQuery = (q: string) => HEALTH_WORDS.test(q);
