# Connecting Sunward to Supabase (accounts + database)

Until these steps are done, Sunward runs exactly as before: test data, and
"Sign in" explains that accounts aren't switched on yet. About 15 minutes.

## 1. Create the project
1. Go to <https://supabase.com>, sign up (free), and click **New project**.
2. Name it `sunward`, pick a region close to your users (e.g. Singapore for
   Hong Kong), and set a database password (save it in a password manager;
   Sunward doesn't need it).

## 2. Create the tables
1. In the project, open **SQL Editor → New query**.
2. Paste the whole file `supabase/migrations/20261003000000_init.sql` and click **Run**.
   You should see "Success. No rows returned".

This creates `profiles`, `answers`, `agrees`, `stands`, `topic_follows`,
`follows` and `saved_sources`, with row level security: answers and names
are public, everything else is private to each person, and the database
itself enforces **one answer per person per topic** and **one agree per
person per answer**. Emails are never public.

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

## What's stored where
| Table | Who can read | Who can write |
|---|---|---|
| `profiles` (first name, role) | everyone | the person |
| `answers` | everyone | the person (one per topic) |
| `agrees` | everyone (counts) | the person (one per answer) |
| `stands`, `topic_follows`, `follows`, `saved_sources` | only the person | only the person |

Follows of the generated **test people** stay on the device (they aren't
real accounts).
