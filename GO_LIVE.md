# Going live

Everything on branch `claude/youthful-wozniak-ab7y17` that isn't on the live
site yet. Do the steps in this order: the database first, so the new pages
never run against old tables.

## 1. Update the live database (Supabase)
In Supabase: **SQL Editor → New query**. For each file below, copy it, paste
it, make sure nothing is highlighted, and click **Run**. Wait for "Success"
before the next one.

Copy a file in PowerShell from the project folder:

```powershell
Get-Content supabase/editor/messages.sql -Raw | Set-Clipboard
```

Change the file name for each one (file 10 is `supabase/demo/add.sql`).

| # | File (editor-safe copy) | What it adds |
|---|---|---|
| 1 | `supabase/editor/messages.sql` | chats, message requests, blocking, reporting messages |
| 2 | `supabase/editor/profiles.sql` | bio, cover painting, follower counts, people you may know |
| 3 | `supabase/editor/connections.sql` | followers / following lists, city, languages |
| 4 | `supabase/editor/feed_people.sql` | the top answer and people under each post in the feed |
| 5 | `supabase/editor/safety.sql` | privacy fixes and the "Delete your account" button |
| 6 | `supabase/editor/photos.sql` | profile photos |
| 7 | `supabase/editor/live_chat.sql` | live chat: instant messages, "Seen" and "typing…" |
| 8 | `supabase/editor/demo.sql` | rules for example profiles |
| 9 | `supabase/editor/in_short.sql` | "In short": the AI summary of a whole topic, at the top of its page |
| 10 | `supabase/demo/add.sql` | optional: 50 example profiles with answers (remove later with `supabase/demo/remove.sql`) |

Already ran some? Skip them. Every file is safe to run again if unsure.

**Check:** in **Table Editor** you should see `conversations`, `messages`
and `blocks`; in **Storage**, a bucket called `avatars`; and in
**Database → Functions**, `delete_my_account` and `is_chat_member`.

## 2. Set the AI keys on Vercel (optional)
Vercel → the project → **Settings → Environment Variables** (Production).
Never add these with a `NEXT_PUBLIC_` name: they are secret.

| Name | Value |
|---|---|
| `AI_API_KEY` | the Alibaba Model Studio API key (from the client, shared privately) |
| `AI_BASE_URL` | the API Host from Alibaba's key dialog plus `/compatible-mode/v1` (Singapore region; see AI_SETUP.md) |
| `AI_MODEL` | the Qwen model name (see AI_SETUP.md) |
| `AI_WEB_SEARCH` | `on` for "What other sources say"; leave empty to keep it off (each search costs money) |

Without them the site still works: side summaries fall back to the editors'
text and the web overview is hidden.

## 3. Deploy
Merge the branch into `main` (or open a pull request and merge it). Vercel
builds and deploys by itself. If Vercel was already built before step 2,
click **Redeploy** so it picks up the new variables.

## 4. Check the live site (5 minutes)
1. Signed out: the home page shows the sun, the search box and posts.
2. Sign in: the header has the chat icon; open someone's profile from a post
   and press **Message**. With a second account in another browser, messages
   and "typing…" should appear straight away.
3. Your profile: **Edit profile**, change the cover, save. Press the camera
   on your picture, choose a photo, save: it shows in the header too.
4. A topic page: the hard truth first, then every side; **See it in 3D** works.
5. With the AI keys: search a question and press **Get an AI overview**;
   the answer lists its sources.
6. **Your account → Delete your account** is at the bottom (try it with a
   spare test account, not your own).

Something wrong? The previous deployment is one click away in Vercel →
**Deployments → ⋯ → Promote to Production**. The database changes only add
things, so the old site keeps working with them.
