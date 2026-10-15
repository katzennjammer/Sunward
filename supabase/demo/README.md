# Example profiles (demo accounts)

50 example people with answers on the 17 starting topics, agrees, replies and
follows, so a new site doesn't look empty.

- They show like anyone else in the feed and on topics. Their profile page
  says, in one line, that it's an example profile.
- They are **not counted** in hard-truth numbers, so they never decide a
  topic's standing.
- Nobody can start a chat with them or sign in as them (no password; their
  emails end in `.invalid`, which can never receive mail).
- Their faces are drawings ("Notionists" by Zoish, CC0 public domain), in
  `public/assets/avatars/demo/`.

## Add them
First run `supabase/editor/demo.sql` once (the rules above). Then, in the
Supabase SQL Editor, run `add.sql`. Copy it in PowerShell with:

```powershell
Get-Content supabase/demo/add.sql -Raw | Set-Clipboard
```

Running it again does nothing new.

## Remove them all
Run `remove.sql` in the SQL Editor. It deletes every example profile and
everything they wrote; real people's accounts and answers are untouched.

## Change them
Edit the lists in `build.mjs`, run `node supabase/demo/build.mjs`, and it
writes a new `add.sql`.
