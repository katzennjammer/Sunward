// Checks the AI settings in .env.local without printing the key:
//   npm run ai:check
// 1) a tiny chat request (side summaries), 2) a web search with sources (if AI_WEB_SEARCH=on).
// The address rules match src/lib/ai-config.ts.
const env = (k) => (process.env[k] ?? "").trim();
const trim = (s) => s.replace(/\/+$/, "");
const hasPath = (u) => {
  try {
    return new URL(u).pathname.replace(/\/+$/, "") !== "";
  } catch {
    return false;
  }
};
let base = trim(env("AI_BASE_URL")).replace(/\/chat\/completions$/, "");
if (base && !hasPath(base)) base += "/compatible-mode/v1";
const GEN = "/services/aigc/text-generation/generation";
let search = trim(env("AI_WEB_SEARCH_URL"));
if (search) {
  if (/\/api\/v1$/.test(search)) search += GEN;
  else if (!hasPath(search)) search += "/api/v1" + GEN;
} else if (/\/compatible-mode\/v1$/.test(base)) search = base.replace(/\/compatible-mode\/v1$/, "/api/v1" + GEN);
const key = env("AI_API_KEY");
const model = env("AI_MODEL");
const searchModel = env("AI_WEB_SEARCH_MODEL") || model;

const missing = [!base && "AI_BASE_URL", !key && "AI_API_KEY", !model && "AI_MODEL"].filter(Boolean);
if (missing.length) {
  console.log(`✗ Missing in .env.local: ${missing.join(", ")}`);
  process.exit(1);
}
console.log(`Key: ${key.slice(0, 5)}… (${key.length} characters)`);
console.log(`Summaries address: ${base}/chat/completions  ·  model ${model}`);

const post = async (url, body) => {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${key}` }, body: JSON.stringify(body), signal: AbortSignal.timeout(90_000) });
  const text = await res.text();
  return { ok: res.ok, status: res.status, text };
};

let failed = false;
const chat = await post(`${base}/chat/completions`, { model, messages: [{ role: "user", content: "Reply with the single word: ready" }], max_tokens: 10 });
if (chat.ok) console.log(`✓ Summaries work. The AI said: ${JSON.parse(chat.text).choices?.[0]?.message?.content?.trim()}`);
else {
  failed = true;
  console.log(`✗ Summaries failed (${chat.status}): ${chat.text.slice(0, 300)}`);
}

if (env("AI_WEB_SEARCH").toLowerCase() !== "on") console.log("· Web overview is off (set AI_WEB_SEARCH=on to switch it on).");
else if (!search) {
  failed = true;
  console.log("✗ Web overview: set AI_WEB_SEARCH_URL to the DashScope address from the console.");
} else {
  console.log(`Web search address: ${search}  ·  model ${searchModel}`);
  const r = await post(search, {
    model: searchModel,
    input: { messages: [{ role: "user", content: "Is coffee bad for you? Answer in one sentence and cite sources." }] },
    parameters: { enable_search: true, search_options: { search_strategy: "agent", enable_source: true }, result_format: "message" },
  });
  if (!r.ok) {
    failed = true;
    console.log(`✗ Web overview failed (${r.status}): ${r.text.slice(0, 300)}`);
  } else {
    const j = JSON.parse(r.text);
    const n = j.output?.search_info?.search_results?.length ?? 0;
    if (n) console.log(`✓ Web overview works: ${n} sources found.`);
    else {
      failed = true;
      console.log("✗ Web overview answered but returned no sources. This model may not support web search in your region: try AI_WEB_SEARCH_MODEL=qwen-plus.");
    }
  }
}
process.exit(failed ? 1 : 0);
