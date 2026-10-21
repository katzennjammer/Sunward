# Connecting an AI service (summaries of each side)

The AI service does two things:

1. **Summaries:** editors ask it to summarise a topic (Admin → Topics → ✦ AI
   summaries): one or two sentences per side, and an "In short" for the whole
   topic. An editor checks them before saving; then the topic page shows
   "In short" near the top and each side's summary with that side, labelled
   "AI summary of N answers". Until one is saved, "In short" says it's coming.
2. **AI overview from the web (optional, `AI_WEB_SEARCH=on`):** it searches the
   web and sums up what outside sources say, with a numbered link to every
   source. It sits at the top of the search page ("What does the web say?"),
   and the big search box offers "Get an AI overview of … from the web",
   which opens the search page and starts it. Signed-in members only (up to
   20 a day each); signed-out visitors are asked to sign in. Until it's
   switched on, both places say "Coming soon".
   It's always labelled as AI and never counted as a Sunward answer; if the
   service returns no sources, nothing is shown.
3. **Chinese view (the 中 button in the header):** the site's own text is
   translated from a built-in dictionary (src/i18n), so it works without
   the AI. What people write (answers, replies, new topics) is sent to the
   AI to translate (Traditional Chinese, as written in Hong Kong) once it's
   connected; until then it stays in English. No extra setting needed.

Answers are never written by AI.

## Which service
Sunward works with any service that offers the common "OpenAI-compatible"
chat API. The client is in Hong Kong, which some big providers don't serve:
OpenAI's API and Anthropic's Claude API don't list Hong Kong as a supported
region. Options that do serve Hong Kong (check their sign-up pages, as this
changes):

- **Alibaba Cloud Model Studio (Qwen)**: has a Hong Kong region and an
  OpenAI-compatible endpoint. The exact address and the API key come from the
  Model Studio console; keys only work in the region they were made in.
- **Microsoft Azure OpenAI**: Microsoft has said it serves eligible Hong Kong
  customers through regions outside Hong Kong.

## From the Alibaba console's key details

The key details Alibaba gives you (id, apiKey, apiHost, openAiCompatible,
dashScope, description, workspaceName, workspaceId) map to these settings:

| Alibaba field | Setting | Notes |
|---|---|---|
| `apiKey` | `AI_API_KEY` | secret, starts with `sk-` |
| `openAiCompatible` | `AI_BASE_URL` | the address ending in `/compatible-mode/v1` (if only `apiHost` is given, that works too) |
| `dashScope` | `AI_WEB_SEARCH_URL` | optional: it's worked out from `AI_BASE_URL` when left out |
| (not in the sheet) | `AI_MODEL` | `qwen-plus` is a good start |
| (not in the sheet) | `AI_WEB_SEARCH` | `on` to show "What other sources say" |

`id`, `description`, `workspaceName` and `workspaceId` aren't needed.

**Check it on your computer first:** put those lines in `.env.local` (that
file is never uploaded), then run `npm run ai:check`. It sends one tiny
request to each address and says ✓ or ✗ with Alibaba's reason, without
printing the key.

## Setting it up (Vercel)
Project → **Settings → Environment Variables**, add (Production and Preview),
then redeploy:

| Name | Value |
|---|---|
| `AI_BASE_URL` | the service's OpenAI-compatible address, ending in `/v1` (or what its docs say, e.g. `.../compatible-mode/v1`) |
| `AI_API_KEY` | the secret key from the service |
| `AI_MODEL` | the model name from the service (e.g. a Qwen model) |
| `AI_WEB_SEARCH` | `on` to switch on the AI overview from the web (Alibaba Cloud only; leave empty to keep it off) |
| `AI_WEB_SEARCH_MODEL` | optional: a different model for web search (must be one Alibaba lists as supporting web search in your region) |
| `AI_WEB_SEARCH_URL` | optional: only if your Alibaba address isn't the usual `.../compatible-mode/v1` one |

These are **secret**: never start them with `NEXT_PUBLIC_`, and never put them
in the code. Only the server uses them, and only when an editor presses the
button. For your computer, put the same three lines in `.env.local`.

Cost: one request per topic each time an editor presses the button (up to 40
answers per side are sent), so it costs very little.

## Database
Run `supabase/migrations/20261016000000_summaries.sql` and
`supabase/editor/in_short.sql` in Supabase's SQL Editor once (see
SUPABASE_SETUP.md).

## The AI overview from the web (Alibaba Cloud Model Studio)
Use the **Singapore** region: Alibaba documents web search for Singapore,
and new accounts get a free quota there. Set `AI_BASE_URL` to the API Host
from the key dialog plus `/compatible-mode/v1`, for example
`https://YOUR-WORKSPACE.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1`.
The site works out the web-search address from it.

Cost: Alibaba charges per web search (about US$10 per 1,000 searches in
Singapore, plus the model's normal token price). Each question is searched
at most once a day, and overviews only run when a signed-in member asks for
one.
To keep testing free, turn on "Free Quota Only" in Model Studio.

Check the model: Alibaba's list of models that support web search changes
(see their "web search" help page). If the overview never appears, check the
Vercel logs for "web overview failed" and try another model in
`AI_WEB_SEARCH_MODEL`.
