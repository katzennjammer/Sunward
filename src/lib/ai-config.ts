/**
 * The AI service's addresses, worked out from what the Alibaba Cloud console
 * shows (server only). People paste these in many shapes: just the host, the
 * "OpenAI compatible" address, or the DashScope one, with or without a
 * trailing slash. These turn any of them into the two addresses the site uses.
 */
const trim = (s: string | undefined) => (s ?? "").trim().replace(/\/+$/, "");
const hasPath = (u: string) => {
  try {
    return new URL(u).pathname.replace(/\/+$/, "") !== "";
  } catch {
    return false;
  }
};

/** The OpenAI-compatible address (…/compatible-mode/v1), for side summaries. */
export function openAiBase(raw = process.env.AI_BASE_URL): string {
  let u = trim(raw).replace(/\/chat\/completions$/, "");
  if (u && !hasPath(u)) u += "/compatible-mode/v1";
  return u;
}

const GENERATION = "/services/aigc/text-generation/generation";

/** The DashScope text-generation address, for the web overview (it returns the sources; the OpenAI-compatible one doesn't). */
export function dashScopeUrl(raw = process.env.AI_WEB_SEARCH_URL, base = openAiBase()): string {
  let u = trim(raw);
  if (u) {
    if (u.endsWith(GENERATION)) return u;
    if (/\/api\/v1$/.test(u)) return u + GENERATION;
    if (!hasPath(u)) return u + "/api/v1" + GENERATION;
    return u;
  }
  u = base;
  return /\/compatible-mode\/v1$/.test(u) ? u.replace(/\/compatible-mode\/v1$/, "/api/v1" + GENERATION) : "";
}
