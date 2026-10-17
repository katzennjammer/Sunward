# Connecting Sunward to Supabase (accounts + database)

Until these steps are done, Sunward shows its 11 starting topics with no
answers, and "Sign in" explains that accounts aren't switched on yet.
About 15 minutes.

## 1. Create the project
1. Go to <https://supabase.com>, sign up (free), and click **New project**.
2. Name it `sunward`, pick a region close to your users (e.g. Singapore for
   Hong Kong), and set a database password (save it in a password manager;
   Sunward doesn't need it).

## 2. Create the tables
In the project, open **SQL Editor → New query** and run these fifteen files,
in this order (paste the whole file, click **Run**, wait for "Success"):

1. `supabase/migrations/20261003000000_init.sql`: accounts, answers, agrees, follows.
2. `supabase/migrations/20261013000000_real_data.sql`: topics, notifications,
   search history, asked questions, reports, and the numbers for the feed.
3. `supabase/migrations/20261014000000_replies.sql`: replies under answers,
   reply notifications, and the signed-in "For you" feed.
4. `supabase/migrations/20261015000000_truth.sql`: how a hard truth earns its
   name (see below), I agree / I disagree votes, and countries.
5. `supabase/migrations/20261016000000_summaries.sql`: AI summaries of each
   side (see AI_SETUP.md to connect an AI service).
6. `supabase/migrations/20261017000000_messages.sql`: private messages
   (chats), message requests, blocking and reported messages. If the SQL
   Editor errors on it, run `supabase/editor/messages.sql` instead (the same
   SQL without comments).
7. `supabase/migrations/20261018000000_profiles.sql`: profile bio and cover
   painting, follower counts, and "People you may know".
8. `supabase/migrations/20261019000000_connections.sql`: Followers and
   Following lists on profiles (each person can hide theirs), city and
   languages. Editor-safe copy: `supabase/editor/connections.sql`.
9. `supabase/migrations/20261020000000_feed_people.sql`: the top answer and
   the people who answered each topic, for the feed. Editor-safe copy:
   `supabase/editor/feed_people.sql`.
10. `supabase/migrations/20261021000000_safety.sql`: privacy fixes (nobody can
   check who blocked whom; only editors see that a message was reported;
   profiles leave out answers on unpublished topics) and the "Delete your
   account" button. Editor-safe copy: `supabase/editor/safety.sql`.
11. `supabase/migrations/20261022000000_photos.sql`: profile photos (a public
   "avatars" storage folder; each person can only add or remove their own).
   Editor-safe copy: `supabase/editor/photos.sql`.
12. `supabase/migrations/20261023000000_live_chat.sql`: live chat (new
   messages, "Seen" and "typing…" arrive instantly through Supabase Realtime,
   on private channels only the two people in a chat can use). Editor-safe
   copy: `supabase/editor/live_chat.sql`. Without it, chats still work and
   check for new messages every few seconds.
13. `supabase/migrations/20261024000000_demo.sql`: rules for example
   profiles (left out of hard-truth numbers, can't be messaged). Editor-safe
   copy: `supabase/editor/demo.sql`. To add or remove the 50 example
   profiles themselves, see `supabase/demo/README.md`.
14. `supabase/migrations/20261025000000_in_short.sql`: lets the AI summary
   of a whole topic ("In short") be saved next to the sides' own. Editor-safe
   copy: `supabase/editor/in_short.sql`.
15. `supabase/seed/topics.sql`: the 17 starting topics. Running it again adds
   topics that are new in the file and leaves the ones you have alone.

Make sure nothing is highlighted in the editor when you click **Run** (with
text selected, Supabase runs only the selection), and that the whole file was
pasted (it ends with `commit;`).

**Already ran some of them?** Just run the ones you haven't (for example only
files 6 and 7). All of them are safe to run again (for example after an error part-way);
they keep existing data.

Row level security does the protecting: answers and first names are public;
search history, notifications and follows are private to each person; only
admins can publish topics or hide answers. The database itself enforces
**one answer per person per topic**, **one agree per person per answer**, no
agreeing with your own answer, and at most 5 asked questions a day per person.
Emails are never public.

Messages are private to the two people in a chat. A chat from someone you
don't follow arrives as a **message request**; until it's accepted the sender
can send at most 3 messages. Blocking stops both sides from messaging. Limits
against spam: 20 new chats and 300 messages a day per person. Editors can only
read a message after someone in the chat reports it.

## 2b. Make yourself an admin
Sign up on the site first (step 7), then in **SQL Editor** run (with your email):

```sql
update public.profiles set is_admin = true
where id = (select id from auth.users where email = 'you@example.com');
```

Sign in again and **Admin** appears in your account menu (or go to `/admin`). There you:
- **Asked questions:** turn a question into a topic (the asker gets a
  notification and follows it), or decline it.
- **Topics:** edit the question, sides and hard truth, or add a topic. Changing a
  published hard truth notifies everyone who follows or answered the topic.
  The starting topics' sides and hard truths are a first draft: please review them.
- **Reports:** hide a reported answer or reply, or keep it. Reported private
  messages are listed below them: remove the message or keep it.
- **Evidence:** each side labelled "Backed by evidence" should link the
  reviews or guidelines it rests on. In a topic's editor, press **Find
  sources** on a side to search PubMed and Wikipedia, open each result, and
  attach only what really backs the side. The Topics list warns about sides
  with no source yet; on the site those sides say "Sources not linked yet".
- **AI summaries:** "Write AI summaries for every topic" summarises each
  side's answers in one go (sides with no answers are skipped); edit any of
  them per topic with "AI summaries".

Topic lists refresh within a minute of an edit; a topic's own page updates at once.

## 3. Copy the two keys into the app
In **Project Settings → API** (or **Connect**), copy:
- **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
- **Publishable key** (older projects: **anon public** key) → `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

Both are safe in the browser; the database rules decide what they can do.
**Never** use the `service_role` / secret key in this app.

- **On your computer:** copy `.env.example` to `.env.local`, fill in both
  values, and restart `npm run dev`.
- **On Vercel:** Project → **Settings → Environment Variables**, add both
  (Production, Preview and Development), then **redeploy**.

## 4. Tell Supabase where the site lives
**Authentication → URL Configuration:**
- **Site URL:** your live address, e.g. `https://sunward.vercel.app`
- **Redirect URLs:** add
  - `http://localhost:3000/auth/callback`
  - `https://YOUR-SITE.vercel.app/auth/callback`
  - `https://*-YOUR-VERCEL-TEAM.vercel.app/auth/callback` (preview deploys, optional)

## 5. Email + password
On by default (**Authentication → Providers → Email**). Keep **Confirm email**
on: new accounts get a link to confirm before they can sign in.
Supabase's built-in email sender is limited to a few emails per hour, fine for
testing. Before launch, add your own SMTP (e.g. Resend) under
**Authentication → Emails → SMTP Settings**.

## 6. Google sign-in
1. In <https://console.cloud.google.com>: create a project → **APIs & Services
   → OAuth consent screen** (External; app name "Sunward"; your email).
2. **Credentials → Create credentials → OAuth client ID → Web application**.
   - **Authorized JavaScript origins:** `http://localhost:3000` and your Vercel URL
   - **Authorized redirect URIs:** the callback shown in Supabase under
     **Authentication → Providers → Google** (looks like
     `https://YOUR-PROJECT.supabase.co/auth/v1/callback`)
3. Copy the **Client ID** and **Client secret** into Supabase
   (**Authentication → Providers → Google**) and enable it.

## 7. Check it works
1. Open the site → **Sign in → Create an account** → confirm the email.
2. Your initials appear top right; **Your account** shows your name.
3. Share a viewpoint on a topic → it appears under **From real people** on
   that topic and in **Your account → Your answers**.
4. Try **Continue with Google** and **Forgot password?**.

**For developers:** `npm run test:db` runs every migration in a throwaway
in-memory Postgres and checks the security rules (who can read, edit and
delete what). Run it after changing any SQL file.

## What's stored where
| Table | Who can read | Who can write |
|---|---|---|
| `profiles` (first name, role) | everyone | the person (admins are set in SQL only) |
| `topics`, `topic_updates` | everyone (published ones) | admins |
| `answers` | everyone (unless hidden) | the person (one per topic) |
| `agrees` | everyone (counts) | the person (one per answer, not their own) |
| `notifications` | only the person | the database (the person marks them read) |
| `search_history` (latest 50) | only the person | only the person |
| `topic_requests` (asked questions) | the person and admins | the person asks; admins decide |
| `replies` (under answers) | everyone (unless hidden) | the person (at most 30 a day) |
| `truth_votes` (I agree / I disagree) | the person and admins (reasons are public) | the person (one per topic) |
| `reports` (answers or replies) | the person and admins | the person reports; admins resolve |
| `stands`, `topic_follows`, `follows`, `saved_sources` | only the person | only the person |

## How a hard truth earns its name
Each person gets one voice on a topic: their answer (does it say the hard
truth?) or their I agree / I disagree vote, which replaces what their answer
says. Disagreeing needs a reason, shown publicly.

| Standing | Rule |
|---|---|
| Draft | fewer than 30 people |
| Hard truth | 90% or more of them back it |
| Popular belief | 50% to 89% |
| Disputed | under 50% |

The standing is re-checked after every answer and vote, logged with its date
("Hard truth since …, held for 3 months"), and followers get a notification
when a topic becomes, or stops being, a hard truth. To change the numbers,
edit `truth_status_for` in `20261015000000_truth.sql` (and `HARD_TRUTH_PCT` /
`POPULAR_PCT` / `MIN_ANSWERS` in `src/data/topics/types.ts` so the wording
matches), then run the file again.

Against vote spam: you must be signed in, accounts can vote after their first
hour, at most 50 votes a day, and one vote per topic.
