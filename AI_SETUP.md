# Connecting an AI service (summaries of each side)

Editors can ask an AI to summarise what the people on each side of a topic
said (Admin → Topics → ✦ AI summaries). The editor checks and edits every
summary before saving; the topic page labels them "AI summary of N answers".
Nothing else on the site uses AI, and answers are never written by AI.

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

## Setting it up (Vercel)
Project → **Settings → Environment Variables**, add (Production and Preview),
then redeploy:

| Name | Value |
|---|---|
| `AI_BASE_URL` | the service's OpenAI-compatible address, ending in `/v1` (or what its docs say, e.g. `.../compatible-mode/v1`) |
| `AI_API_KEY` | the secret key from the service |
| `AI_MODEL` | the model name from the service (e.g. a Qwen model) |

These are **secret**: never start them with `NEXT_PUBLIC_`, and never put them
in the code. Only the server uses them, and only when an editor presses the
button. For your computer, put the same three lines in `.env.local`.

Cost: one request per topic each time an editor presses the button (up to 40
answers per side are sent), so it costs very little.

## Database
Run `supabase/migrations/20261016000000_summaries.sql` in Supabase's SQL
Editor once (see SUPABASE_SETUP.md).
