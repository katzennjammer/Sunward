# Sunward roadmap

Sunward is **search-first**: anyone can read every topic without an account.
Accounts exist so the numbers stay honest (**one answer and one "agree" per
person per topic**), so answers have an accountable author, and so
contributors can follow how their topics and answers change. The signed-in
"For you" page stays small and finite; Sunward is not a social network.

Status: ✅ built (with generated test data) · ⬜ planned

## Built
- ✅ Topic pages: hard-truth card, agreement meter, claim labels, health notes
- ✅ Views: hexagonal prism, Brain Form (dot per answer), 3D maze
- ✅ Where do you stand? · Who says what · daily "Guess the hard truth" (`/play`)
- ✅ Trending, All topics, search results, create your own topic
- ✅ Header with Topics menu, search and "Ask a question"; light / dark mode
- ✅ Author card on every answer (Follow, View profile), source card (Save), profile pages (`/people/[id]`)
  - Test people are stable across topics; follows and saved sources are kept on the device until accounts exist

## Phase 1 — Foundation
- ✅ Database (Supabase): profiles, answers, agrees, stands, follows, saved sources — run `supabase/migrations/…_init.sql` (see SUPABASE_SETUP.md)
- ✅ Accounts: email + password (with email confirmation and password reset) and Google; one answer per person per topic and one agree per person per answer, enforced by the database
- ✅ Account page, real answers on topic pages with "I agree", Share form saves, "Where do you stand?" syncs to the account
- ⬜ Connect the Supabase project and Google sign-in (owner steps in SUPABASE_SETUP.md)
- ⬜ Moderation and reporting tools · own email sender (SMTP) before launch · delete-account button

## Phase 2 — Signed-in basics (small and practical)
- ⬜ "For you": your topics (what changed), questions that need your knowledge, your answers — ends with "You're all caught up"
- ⬜ Notifications · profile menu and settings · welcome steps and tour · follow topics · "I agree" · phone bottom tab bar
- ⬜ Real follows and profiles (replacing the on-device test versions)

## Phase 3 — Hooks
- ✅ Where do you stand? · Who says what · Guess the hard truth
- ⬜ Shareable cards · "Did this change your mind?" · badges (real)

## Phase 4 — Sources
- ⬜ Imported sources with links to the original, labelled, and counted separately from people
  ("Based on 1,000 people + 12 sources")

## Later (community features, after real usage shows they're needed)
- ⬜ "This helped" thanks · follow-up questions under answers · ask someone to answer
- ⬜ Group discussions
- ⬜ Direct messages (only between people who follow each other; off for under-18s)
- ⬜ Truth map · classroom / group mode · watch-it-grow replay · AI grouping and labels · weekly email
