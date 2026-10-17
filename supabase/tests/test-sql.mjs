import { createDb, as } from "./db.mjs";
const db = await createDb();
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; } else { fail++; console.log("FAIL:", m); } };
const throws = async (p, m) => { try { await p; fail++; console.log("FAIL (no error):", m); } catch { pass++; } };

const A = "00000000-0000-0000-0000-00000000000a", B = "00000000-0000-0000-0000-00000000000b", C = "00000000-0000-0000-0000-00000000000c", ADM = "00000000-0000-0000-0000-0000000000ad";
for (const [id, name] of [[A, "Ana"], [B, "Ben"], [C, "Cleo"], [ADM, "Admin"]])
  await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)`, [id, name.toLowerCase() + "@x.test", { display_name: name }]);
await db.query(`update public.profiles set is_admin = true where id = $1`, [ADM]);

ok((await db.query("select count(*)::int n from public.topics")).rows[0].n === 17, "17 topics seeded");
ok((await as(db, null, (t) => t.query("select count(*)::int n from public.topics"))).rows[0].n === 17, "anon sees published topics");

// Answers
const ans = await as(db, A, (t) => t.query(`insert into public.answers (topic_slug, topic_title, viewpoint, explanation, side) values ('sleep','How do I sleep better?','Same bedtime every night','I go to bed at the same time every night and wake at six.', 0) returning id, supports_truth`));
const aid = ans.rows[0].id;
ok(ans.rows[0].supports_truth === true, "supports_truth computed from pattern");
await throws(as(db, A, (t) => t.query(`insert into public.answers (topic_slug, topic_title, viewpoint, explanation, side) values ('nope','Nope?','x','this topic does not exist at all', 0)`)), "answer on unknown topic rejected");
const b1 = await as(db, B, (t) => t.query(`insert into public.answers (topic_slug, topic_title, viewpoint, explanation, side) values ('sleep','How do I sleep better?','No phone after 10pm','I charge my phone in the kitchen and read instead.', 1) returning id, supports_truth`));
ok(b1.rows[0].supports_truth === false, "non-matching answer does not support");

// PostgREST-style upsert by the author
await as(db, A, (t) => t.query(`insert into public.answers (topic_slug, topic_title, user_id, viewpoint, explanation, side) values ('sleep','How do I sleep better?',$1,'Same schedule, weekends too','A fixed routine helped more than anything I bought.', 0) on conflict (topic_slug, user_id) do update set topic_slug = excluded.topic_slug, topic_title = excluded.topic_title, user_id = excluded.user_id, viewpoint = excluded.viewpoint, explanation = excluded.explanation, side = excluded.side`, [A]));
ok((await db.query(`select viewpoint from public.answers where id = $1`, [aid])).rows[0].viewpoint === "Same schedule, weekends too", "upsert edits own answer");

// Permissions
await throws(as(db, A, (t) => t.query(`update public.profiles set is_admin = true where id = $1`, [A])), "can't make yourself admin");
await as(db, A, (t) => t.query(`update public.profiles set display_name = 'Ana M' where id = $1`, [A]));
ok((await db.query(`select display_name from public.profiles where id=$1`, [A])).rows[0].display_name === "Ana M", "rename own profile");
await throws(as(db, A, (t) => t.query(`update public.answers set hidden = false where id = $1`, [aid])), "author can't touch hidden");
await throws(as(db, A, (t) => t.query(`update public.answers set supports_truth = true where id = $1`, [b1.rows[0].id])), "can't set supports_truth");

// Agrees + notifications
await as(db, B, (t) => t.query(`insert into public.agrees (answer_id) values ($1)`, [aid]));
await as(db, C, (t) => t.query(`insert into public.agrees (answer_id) values ($1)`, [aid]));
await throws(as(db, A, (t) => t.query(`insert into public.agrees (answer_id) values ($1)`, [aid])), "no agreeing with own answer");
let n = await as(db, A, (t) => t.query(`select kind, count, title from public.notifications`));
ok(n.rows.length === 1 && n.rows[0].kind === "agrees" && n.rows[0].count === 2, "one agrees notification counting 2: " + JSON.stringify(n.rows));
await throws(as(db, A, (t) => t.query(`insert into public.notifications (user_id, kind, title) values ($1, 'agrees', 'x')`, [A])), "can't insert notifications");
await throws(as(db, A, (t) => t.query(`update public.notifications set title = 'x'`)), "can't edit notification text");
await as(db, A, (t) => t.query(`update public.notifications set read_at = now()`));
await as(db, B, (t) => t.query(`delete from public.agrees where answer_id = $1`, [aid]));
await as(db, B, (t) => t.query(`insert into public.agrees (answer_id) values ($1)`, [aid]));
n = await as(db, A, (t) => t.query(`select count, read_at from public.notifications order by id`));
ok(n.rows.length === 2 && n.rows[1].count === 1 && n.rows[1].read_at === null, "new unread notification after reading: " + JSON.stringify(n.rows));
ok((await as(db, B, (t) => t.query(`select count(*)::int n from public.notifications`))).rows[0].n === 0, "B can't see A's notifications");

// Follows + topic update
await as(db, C, (t) => t.query(`insert into public.topic_follows (topic_slug) values ('sleep')`));
await throws(as(db, A, (t) => t.query(`insert into public.topic_updates (topic_slug, title) values ('sleep', 'x')`)), "non-admin can't post updates");
await as(db, ADM, (t) => t.query(`insert into public.topic_updates (topic_slug, kind, title, body) values ('sleep', 'hard_truth', 'New hard truth on How do I sleep better?', 'A fixed wake-up time matters most.')`));
for (const [u, label] of [[A, "answerer A"], [B, "answerer B"], [C, "follower C"]]) {
  const r = await as(db, u, (t) => t.query(`select title from public.notifications where kind = 'topic_update'`));
  ok(r.rows.length === 1, `${label} notified of hard truth update`);
}
ok((await as(db, ADM, (t) => t.query(`select count(*)::int n from public.notifications`))).rows[0].n === 0, "author of update not notified");

// Pattern change re-checks answers
await as(db, ADM, (t) => t.query(`update public.topics set content = jsonb_set(content, '{key0,match}', '"phone"') where slug = 'sleep'`));
const sup = await db.query(`select viewpoint, supports_truth from public.answers where topic_slug='sleep' order by id`);
ok(sup.rows[0].supports_truth === false && sup.rows[1].supports_truth === true, "supports_truth re-checked after pattern change: " + JSON.stringify(sup.rows));
await throws(as(db, A, (t) => t.query(`update public.topics set title = 'Hacked title here' where slug = 'sleep' returning slug`).then((r) => { if (!r.rows.length) throw new Error("no rows"); })), "non-admin can't edit topics");

// Moderation
await as(db, B, (t) => t.query(`insert into public.reports (answer_id, reason) values ($1, 'spam')`, [aid]));
await throws(as(db, A, (t) => t.query(`select public.set_answer_hidden($1, true)`, [aid])), "non-admin can't hide");
ok((await as(db, A, (t) => t.query(`select count(*)::int n from public.reports`))).rows[0].n === 0, "A can't see B's report");
await as(db, ADM, (t) => t.query(`select public.set_answer_hidden($1, true)`, [aid]));
ok((await as(db, null, (t) => t.query(`select count(*)::int n from public.answers where id = $1`, [aid]))).rows[0].n === 0, "hidden answer invisible to anon");
ok((await as(db, A, (t) => t.query(`select count(*)::int n from public.answers where id = $1`, [aid]))).rows[0].n === 1, "author still sees own hidden answer");
ok((await as(db, null, (t) => t.query(`select count(*)::int n from public.topic_answers('sleep')`))).rows[0].n === 1, "topic_answers skips hidden");
ok((await db.query(`select resolved_at from public.reports`)).rows[0].resolved_at !== null, "report resolved when hidden");
await as(db, ADM, (t) => t.query(`select public.set_answer_hidden($1, false)`, [aid]));

// Stats + contribution
const st = (await as(db, null, (t) => t.query(`select * from public.topic_stats() where slug = 'sleep'`))).rows[0];
ok(st.answers === 2 && st.sides[0] === 1 && st.sides[1] === 1 && st.sides.length === 6 && st.followers === 1, "topic_stats: " + JSON.stringify(st));
const ta = (await as(db, null, (t) => t.query(`select name, agrees, side from public.topic_answers('sleep') order by id`))).rows;
ok(ta[0].name === "Ana M" && ta[0].agrees === 2, "topic_answers names + agrees: " + JSON.stringify(ta));
const co = (await as(db, null, (t) => t.query(`select * from public.contribution($1)`, [A]))).rows[0];
ok(co.answers === 1 && co.agrees_received === 2 && co.early === 1 && co.topics === 1, "contribution: " + JSON.stringify(co));
ok((await as(db, null, (t) => t.query(`select count(*)::int n from public.person_answers($1)`, [A]))).rows[0].n === 1, "person_answers");

// Search history trimming
await as(db, A, async (t) => { for (let i = 0; i < 55; i++) await t.query(`insert into public.search_history (query) values ($1)`, ["q" + i]); });
const sh = (await as(db, A, (t) => t.query(`select query from public.search_history order by created_at desc, id desc`))).rows;
ok(sh.length === 50 && sh[0].query === "q54", "search history keeps latest 50");
ok((await as(db, B, (t) => t.query(`select count(*)::int n from public.search_history`))).rows[0].n === 0, "search history private");

// Topic requests
await as(db, A, async (t) => { for (let i = 0; i < 5; i++) await t.query(`insert into public.topic_requests (title) values ($1)`, ["How do I cook rice " + i + "?"]); });
await throws(as(db, A, (t) => t.query(`insert into public.topic_requests (title) values ('One question too many?')`)), "6th question in a day rejected");
await throws(as(db, A, (t) => t.query(`update public.topic_requests set status = 'published' returning id`).then((r) => { if (!r.rows.length) throw new Error("no rows"); })), "non-admin can't publish requests");
const req = (await as(db, A, (t) => t.query(`select id from public.topic_requests order by id limit 1`))).rows[0].id;
await as(db, ADM, (t) => t.query(`update public.topic_requests set status = 'published', topic_slug = 'coffee' where id = $1`, [req]));
const rn = (await as(db, A, (t) => t.query(`select kind, title from public.notifications where kind = 'request'`))).rows;
ok(rn.length === 1 && rn[0].title === "Is coffee bad for me?", "requester notified: " + JSON.stringify(rn));
ok((await as(db, A, (t) => t.query(`select count(*)::int n from public.topic_follows where topic_slug='coffee'`))).rows[0].n === 1, "requester auto-follows");

// Drafts hidden from public
await as(db, ADM, (t) => t.query(`insert into public.topics (slug, title, category, content) values ('draft-one','A draft topic?','Life','{"sides":[]}')`));
ok((await as(db, null, (t) => t.query(`select count(*)::int n from public.topics where slug='draft-one'`))).rows[0].n === 0, "drafts hidden from public");
ok((await as(db, ADM, (t) => t.query(`select count(*)::int n from public.topics where slug='draft-one'`))).rows[0].n === 1, "admins see drafts");
ok((await as(db, null, (t) => t.query(`select count(*)::int n from public.topic_stats() where slug='draft-one'`))).rows[0].n === 0, "stats skip drafts");

// Running the seed again is harmless
await db.exec((await import("node:fs")).readFileSync("/home/user/Sunward/supabase/seed/topics.sql", "utf8"));
ok((await db.query("select count(*)::int n from public.topics")).rows[0].n === 18, "seed is idempotent");

// Admin side remap: swap sides 0 and 1, drop side 2
const before = (await db.query(`select id, side from public.answers where topic_slug='sleep' order by id`)).rows;
await throws(as(db, A, (t) => t.query(`select public.remap_answer_sides('sleep', array[1,0]::smallint[])`)), "non-admin can't remap sides");
await as(db, ADM, (t) => t.query(`select public.remap_answer_sides('sleep', array[1,0,null]::smallint[])`));
const after = (await db.query(`select id, side from public.answers where topic_slug='sleep' order by id`)).rows;
ok(after.every((r, i) => r.side === [1, 0, null][before[i].side] ?? null), "remap moves answers: " + JSON.stringify({ before, after }));

// ---------------- Replies
const bid = b1.rows[0].id;
const r1 = (await as(db, B, (t) => t.query(`insert into public.replies (answer_id, body) values ($1, 'Does it work on weekends too?') returning id`, [aid]))).rows[0].id;
const r2 = (await as(db, C, (t) => t.query(`insert into public.replies (answer_id, parent_id, body) values ($1, $2, '@Ben it does for me') returning id`, [aid, r1]))).rows[0].id;
await as(db, A, (t) => t.query(`insert into public.replies (answer_id, parent_id, body) values ($1, $2, 'Yes, weekends too')`, [aid, r1]));
const nA = (await as(db, A, (t) => t.query(`select kind, actor_name from public.notifications where kind like 'reply%' order by id`))).rows;
ok(nA.length === 2 && nA.every((n) => n.kind === "reply") && nA[0].actor_name === "Ben", "answer owner told about replies (not own): " + JSON.stringify(nA));
const nB = (await as(db, B, (t) => t.query(`select kind, actor_name from public.notifications where kind like 'reply%' order by id`))).rows;
ok(nB.length === 2 && nB.every((n) => n.kind === "reply_to_you"), "reply author told when replied to: " + JSON.stringify(nB));
const rr = (await as(db, null, (t) => t.query(`select name, parent_name from public.answer_replies($1)`, [aid]))).rows;
ok(rr.length === 3 && rr[1].parent_name === "Ben", "answer_replies public with parent names: " + JSON.stringify(rr));
ok((await as(db, null, (t) => t.query(`select replies from public.topic_answers('sleep') where id = $1`, [aid]))).rows[0].replies === 3, "topic_answers counts replies");
await throws(as(db, B, (t) => t.query(`update public.replies set body = 'hacked' where id = $1 returning id`, [r2]).then((r) => { if (!r.rows.length) throw new Error("no rows"); })), "can't edit someone else's reply");
await as(db, B, (t) => t.query(`update public.replies set body = 'Does it work at weekends?', updated_at = now() where id = $1`, [r1]));
ok((await db.query(`select body from public.replies where id = $1`, [r1])).rows[0].body === "Does it work at weekends?", "edit own reply");
await throws(as(db, B, (t) => t.query(`update public.replies set hidden = false where id = $1`, [r1])), "can't change hidden yourself");
await throws(as(db, B, (t) => t.query(`insert into public.replies (answer_id, body) values ($1, '   ')`, [aid])), "blank reply rejected");
// Reports on replies
await as(db, C, (t) => t.query(`insert into public.reports (reply_id, answer_id, reason) values ($1, $2, 'Rude or hateful')`, [r1, bid]));
ok((await db.query(`select answer_id from public.reports where reply_id = $1`, [r1])).rows[0].answer_id === aid, "reply report points at the reply's answer");
await as(db, C, (t) => t.query(`insert into public.reports (answer_id, reason) values ($1, 'Something else')`, [aid]));
await throws(as(db, C, (t) => t.query(`insert into public.reports (reply_id, answer_id, reason) values ($1, $2, 'again')`, [r1, aid])), "same reply reported twice rejected");
await throws(as(db, A, (t) => t.query(`select public.set_reply_hidden($1, true)`, [r1])), "non-admin can't hide replies");
await as(db, ADM, (t) => t.query(`select public.set_reply_hidden($1, true)`, [r1]));
ok((await as(db, null, (t) => t.query(`select count(*)::int n from public.answer_replies($1)`, [aid]))).rows[0].n === 2, "hidden reply left out");
ok((await as(db, B, (t) => t.query(`select count(*)::int n from public.replies where id = $1`, [r1]))).rows[0].n === 1, "author still sees own hidden reply");
const rep = (await db.query(`select reply_id, resolved_at from public.reports where answer_id = $1 and reporter = $2 order by id`, [aid, C])).rows;
ok(rep[0].resolved_at !== null && rep[1].resolved_at === null, "hiding a reply resolves only its reports: " + JSON.stringify(rep));
// Feed
const feed = (await as(db, A, (t) => t.query(`select kind, actor_name from public.my_feed(50)`))).rows;
ok(feed.some((f) => f.kind === "reply" && f.actor_name === "Cleo") && feed.some((f) => f.kind === "answer" && f.actor_name === "Ben") && !feed.some((f) => f.actor_name === "Ana M"), "my_feed: replies to me + answers on my topics, not my own: " + JSON.stringify(feed));
ok(!feed.some((f) => f.kind === "reply" && f.actor_name === "Ben"), "my_feed skips hidden replies");
await throws(as(db, null, (t) => t.query(`select * from public.my_feed(5)`)), "anon can't call my_feed");
// Spam limit and hidden answers
await as(db, B, async (t) => { for (let i = 0; i < 29; i++) await t.query(`insert into public.replies (answer_id, body) values ($1, $2)`, [aid, "reply " + i]); });
await throws(as(db, B, (t) => t.query(`insert into public.replies (answer_id, body) values ($1, 'one too many')`, [aid])), "31st reply in a day rejected");
await as(db, ADM, (t) => t.query(`select public.set_answer_hidden($1, true)`, [aid]));
await throws(as(db, C, (t) => t.query(`insert into public.replies (answer_id, body) values ($1, 'hello')`, [aid])), "no replies on hidden answers");
ok((await as(db, null, (t) => t.query(`select count(*)::int n from public.answer_replies($1)`, [aid]))).rows[0].n === 0, "hidden answer's replies hidden");
await as(db, ADM, (t) => t.query(`select public.set_answer_hidden($1, false)`, [aid]));

// ---------------- Hard truth standing
const st0 = (await as(db, null, (t) => t.query(`select * from public.topic_truth('sleep')`))).rows[0];
ok(st0.truth_status === "draft" && st0.people === 2 && st0.backing === 1, "few people: draft " + JSON.stringify(st0));
const many = [];
for (let i = 0; i < 30; i++) {
  const id = `10000000-0000-0000-0000-${String(i).padStart(12, "0")}`;
  many.push(id);
  await db.query(`insert into auth.users (id, email, raw_user_meta_data, created_at) values ($1, $2, $3, now() - interval '2 hours')`, [id, `p${i}@x.test`, { display_name: `P${i}` }]);
  await as(db, id, (t) => t.query(`insert into public.answers (topic_slug, topic_title, viewpoint, explanation, side) values ('sleep','How do I sleep better?','Same time daily','Putting my phone away at the same time every night fixed it.', 0)`));
}
const st1 = (await as(db, null, (t) => t.query(`select * from public.topic_truth('sleep')`))).rows[0];
ok(st1.truth_status === "hard_truth" && st1.people === 32 && st1.backing === 31, "31 of 32 back it: hard truth " + JSON.stringify(st1));
ok((await db.query(`select count(*)::int n from public.truth_status_log where topic_slug='sleep' and status='hard_truth'`)).rows[0].n === 1, "status change logged");
const fol = (await db.query(`select count(*)::int n from public.notifications where kind='truth_status' and topic_slug='sleep'`)).rows[0].n;
ok(fol >= 1, "followers told it became a hard truth: " + fol);
await throws(as(db, many[0], (t) => t.query(`insert into public.truth_votes (topic_slug, agree) values ('sleep', false)`)), "disagree without a reason rejected");
await throws(as(db, many[0], (t) => t.query(`insert into public.truth_votes (topic_slug, agree, reason) values ('sleep', false, 'too short')`)), "reason under 10 characters rejected");
await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ('20000000-0000-0000-0000-000000000001', 'new@x.test', '{"display_name":"Newbie"}')`);
await throws(as(db, "20000000-0000-0000-0000-000000000001", (t) => t.query(`insert into public.truth_votes (topic_slug, agree) values ('sleep', true)`)), "brand-new account can't vote yet");
for (const id of many.slice(0, 3))
  await as(db, id, (t) => t.query(`insert into public.truth_votes (topic_slug, agree, reason) values ('sleep', false, 'Shift work makes a fixed time impossible for me.')`));
const st2 = (await as(db, null, (t) => t.query(`select * from public.topic_truth('sleep')`))).rows[0];
ok(st2.truth_status === "popular" && st2.backing === 28 && st2.disagree === 3, "3 disagree: downgraded to popular belief " + JSON.stringify(st2));
ok((await db.query(`select count(*)::int n from public.notifications where kind='truth_status' and topic_slug='sleep' and body like 'Now a popular belief%'`)).rows[0].n >= 1, "followers told it was downgraded");
const dis = (await as(db, null, (t) => t.query(`select name, reason from public.truth_disagreements('sleep')`))).rows;
ok(dis.length === 3 && dis[0].reason.startsWith("Shift work"), "why people disagree is public");
ok((await as(db, many[5], (t) => t.query(`select count(*)::int n from public.truth_votes`))).rows[0].n === 0, "votes table private (only your own)");
const ts = (await as(db, null, (t) => t.query(`select people, backing, disagree, truth_status from public.topic_stats() where slug='sleep'`))).rows[0];
ok(ts.people === 32 && ts.truth_status === "popular", "topic_stats carries the standing");
// Changing your mind
await as(db, many[0], (t) => t.query(`update public.truth_votes set agree = true, reason = null, updated_at = now() where topic_slug = 'sleep'`));
ok((await as(db, null, (t) => t.query(`select disagree from public.topic_truth('sleep')`))).rows[0].disagree === 2, "changed vote counts");
// A new hard truth from an editor clears the old votes
await as(db, ADM, (t) => t.query(`insert into public.topic_updates (topic_slug, kind, title, body) values ('sleep', 'hard_truth', 'How do I sleep better?', 'Same time every day.')`));
const st3 = (await as(db, null, (t) => t.query(`select * from public.topic_truth('sleep')`))).rows[0];
ok(st3.disagree === 0 && st3.truth_status === "hard_truth", "new wording: votes cleared, standing re-checked " + JSON.stringify(st3));
// Countries
await as(db, A, (t) => t.query(`update public.profiles set country = 'HK' where id = $1`, [A]));
await throws(as(db, A, (t) => t.query(`update public.profiles set country = 'Hong Kong' where id = $1`, [A])), "country must be a 2-letter code");
ok((await as(db, null, (t) => t.query(`select country from public.topic_answers('sleep') where user_id = $1`, [A]))).rows[0].country === "HK", "answers show the writer's country");
await throws(as(db, A, (t) => t.query(`select * from public.country_stats()`)), "country numbers are for editors");
ok((await as(db, ADM, (t) => t.query(`select * from public.country_stats()`))).rows.some((r) => r.country === "HK"), "editors see country numbers");

// ---------------- Messages
const conv = (await as(db, A, (t) => t.query(`select public.start_conversation($1) id`, [B]))).rows[0].id;
const sendAs = (uid, body) => as(db, uid, (t) => t.query(`insert into public.messages (conversation_id, body) values ($1, $2)`, [conv, body]));
ok((await as(db, B, (t) => t.query(`select count(*)::int n from public.my_conversations()`))).rows[0].n === 0, "empty request not shown to the other person");
await sendAs(A, "Hi Ben"); await sendAs(A, "About sleep"); await sendAs(A, "Are you there?");
await throws(sendAs(A, "4th before accept"), "at most 3 messages before the request is accepted");
const bc = (await as(db, B, (t) => t.query(`select * from public.my_conversations()`))).rows[0];
ok(bc && bc.is_request === true && bc.unread === 3 && bc.other_name === "Ana M", "shows as a request with 3 unread: " + JSON.stringify(bc));
ok((await as(db, B, (t) => t.query(`select * from public.my_unread_chats()`))).rows[0].requests === 1, "header count: 1 request");
ok((await as(db, C, (t) => t.query(`select count(*)::int n from public.messages`))).rows[0].n === 0, "outsiders can't read messages");
await throws(as(db, C, (t) => t.query(`insert into public.messages (conversation_id, body) values ($1, 'butting in')`, [conv])), "outsiders can't send");
await as(db, B, (t) => t.query(`select public.accept_conversation($1)`, [conv]));
await sendAs(A, "Thanks for accepting");
await sendAs(B, "Hi Ana");
await as(db, B, (t) => t.query(`select public.mark_conversation_read($1)`, [conv]));
ok((await as(db, B, (t) => t.query(`select unread from public.my_conversations()`))).rows[0].unread === 0, "marked read");
ok((await as(db, A, (t) => t.query(`select unread, last_body from public.my_conversations()`))).rows[0].last_body === "Hi Ana", "last message shown");
await throws(as(db, B, (t) => t.query(`update public.messages set body = 'edited' where sender = $1 returning id`, [B]).then((r) => { if (!r.rows.length) throw new Error("no rows"); })), "messages can't be edited");
await throws(as(db, A, (t) => t.query(`update public.conversations set b_accepted = true returning id`).then((r) => { if (!r.rows.length) throw new Error("no rows"); })), "conversations only change through functions");
// Reports: editors see a message only once reported
const mid = (await db.query(`select id from public.messages where body = 'Hi Ben'`)).rows[0].id;
ok((await as(db, ADM, (t) => t.query(`select count(*)::int n from public.messages`))).rows[0].n === 0, "editors can't read private messages");
await as(db, B, (t) => t.query(`insert into public.message_reports (message_id, reason) values ($1, 'Spam')`, [mid]));
ok((await as(db, ADM, (t) => t.query(`select count(*)::int n from public.messages`))).rows[0].n === 1, "editors see only the reported message");
await throws(as(db, A, (t) => t.query(`insert into public.message_reports (message_id, reason) values ($1, 'self')`, [mid])), "can't report your own message");
// Blocking
await as(db, B, (t) => t.query(`insert into public.blocks (blocked) values ($1)`, [A]));
await throws(sendAs(A, "after block"), "blocked: can't send");
await throws(as(db, A, (t) => t.query(`select public.start_conversation($1)`, [B])), "blocked: can't start a chat");
// Following makes it a normal chat, not a request
await as(db, C, (t) => t.query(`insert into public.follows (followee) values ($1) on conflict do nothing`, [A]));
const conv2 = (await as(db, A, (t) => t.query(`select public.start_conversation($1) id`, [C]))).rows[0].id;
await as(db, A, (t) => t.query(`insert into public.messages (conversation_id, body) values ($1, 'hello Cleo')`, [conv2]));
ok((await as(db, C, (t) => t.query(`select is_request from public.my_conversations() where id = $1`, [conv2]))).rows[0].is_request === false, "someone you follow lands in Chats, not Requests");
// Live chat: a note to both inboxes; chat channels only for members, and not once blocked
const notes = async () => (await db.query(`select topic, event from realtime.messages where payload->>'conversation_id' = $1 order by id`, [String(conv2)])).rows;
ok((await notes()).filter((n) => n.event === "message").map((n) => n.topic).sort().join() === [`user:${A}`, `user:${C}`].sort().join(), "a new message pings both people's inboxes");
await as(db, C, (t) => t.query(`select public.mark_conversation_read($1)`, [conv2]));
ok((await notes()).some((n) => n.event === "state"), "reading a chat pings too (for Seen)");
const onTopic = (uid, topic, sql, params = []) =>
  as(db, uid, async (t) => {
    await t.query(`select set_config('realtime.topic', $1, true)`, [topic]);
    return t.query(sql, params);
  });
const countOn = async (uid, topic) => (await onTopic(uid, topic, `select count(*)::int n from realtime.messages`)).rows[0].n;
const typingOn = (uid, topic) => onTopic(uid, topic, `insert into realtime.messages (topic, event, payload) values ($1, 'typing', '{}')`, [topic]);
ok((await countOn(C, `user:${C}`)) > 0, "you can listen to your own inbox");
ok((await countOn(B, `user:${C}`)) === 0, "nobody else can listen to your inbox");
await typingOn(A, `chat:${conv2}`);
ok((await countOn(C, `chat:${conv2}`)) > 0, "chat members can listen");
ok((await countOn(B, `chat:${conv2}`)) === 0, "outsiders can't listen to a chat");
await throws(typingOn(B, `chat:${conv2}`), "outsiders can't send to a chat");
await throws(typingOn(A, `chat:${conv}`), "a blocked chat's channel is closed");
await throws(as(db, A, (t) => t.query(`select public.chat_notify($1, 'message')`, [conv2])), "people can't send inbox notes themselves");
await throws(as(db, A, (t) => t.query(`select public.start_conversation($1)`, [A])), "can't message yourself");
await throws(as(db, null, (t) => t.query(`select * from public.my_conversations()`)), "signed-out can't list chats");

// Profiles: bio and cover, counts, people you may know
await as(db, A, (t) => t.query(`update public.profiles set bio = 'Nurse', cover = 'starry-night' where id = $1`, [A]));
ok((await db.query(`select bio, cover from public.profiles where id = $1`, [A])).rows[0].cover === "starry-night", "people set their own bio and cover");
await throws(as(db, A, (t) => t.query(`update public.profiles set bio = 'x' where id = $1 returning id`, [B]).then((r) => { if (!r.rows.length) throw new Error("no rows"); })), "can't edit someone else's bio");
await throws(as(db, A, (t) => t.query(`update public.profiles set bio = repeat('x', 301) where id = $1`, [A])), "bio is at most 300 characters");
const pst = (await as(db, null, (t) => t.query(`select * from public.person_stats($1)`, [A]))).rows[0];
ok(pst.followers === 1 && typeof pst.following === "number", "follower counts are public (counts only)");
ok((await as(db, null, (t) => t.query(`select count(*)::int n from public.follows`))).rows[0].n === 0, "who follows whom stays private");
const pymk = (await as(db, A, (t) => t.query(`select id from public.people_you_may_know(8)`))).rows.map((r) => r.id);
ok(!pymk.includes(A) && !pymk.includes(B), "suggestions skip yourself and people you blocked/were blocked by");
await throws(as(db, null, (t) => t.query(`select * from public.people_you_may_know(8)`)), "signed-out get no suggestions");

// Followers / Following lists: public unless hidden; always visible to yourself
const fl = (await as(db, null, (t) => t.query(`select id from public.person_followers($1)`, [A]))).rows.map((r) => r.id);
ok(fl.includes(C), "followers list is public by default");
await as(db, A, (t) => t.query(`update public.profiles set show_connections = false where id = $1`, [A]));
ok((await as(db, null, (t) => t.query(`select count(*)::int n from public.person_followers($1)`, [A]))).rows[0].n === 0, "hidden lists show nothing to others");
ok((await as(db, A, (t) => t.query(`select count(*)::int n from public.person_followers($1)`, [A]))).rows[0].n > 0, "you still see your own hidden list");
await throws(as(db, A, (t) => t.query(`update public.profiles set city = repeat('x', 61) where id = $1`, [A])), "city is at most 60 characters");

// Feed people: top answer first, at most 4 per topic, never hidden answers, readable signed out
const fp = (await as(db, null, (t) => t.query(`select topic_slug, rank, answer_id from public.feed_people()`))).rows;
ok(fp.length > 0 && fp.every((r) => r.rank >= 1 && r.rank <= 4), "feed people: up to four per topic, public");
const hiddenIds = (await db.query(`select id from public.answers where hidden`)).rows.map((r) => r.id);
ok(!fp.some((r) => hiddenIds.includes(r.answer_id)), "feed people never shows hidden answers");

// Safety: who blocked whom stays private; reports only visible to editors
await throws(as(db, null, (t) => t.query(`select public.is_blocked($1, $2)`, [A, B])), "signed-out can't ask who blocked whom");
await throws(as(db, C, (t) => t.query(`select public.is_blocked($1, $2)`, [A, B])), "signed-in people can't ask who blocked whom");
ok((await as(db, C, (t) => t.query(`select public.message_is_reported($1) r`, [mid]))).rows[0].r === false, "only editors learn a message was reported");
ok((await as(db, ADM, (t) => t.query(`select public.message_is_reported($1) r`, [mid]))).rows[0].r === true, "editors see the report");

// Profile answers leave out unpublished topics
await db.query(`update public.topics set status = 'draft' where slug = 'sleep'`);
ok((await as(db, null, (t) => t.query(`select count(*)::int n from public.person_answers($1) where topic_slug = 'sleep'`, [A]))).rows[0].n === 0, "profile hides answers on unpublished topics");
await db.query(`update public.topics set status = 'published' where slug = 'sleep'`);
ok((await as(db, null, (t) => t.query(`select count(*)::int n from public.person_answers($1) where topic_slug = 'sleep'`, [A]))).rows[0].n === 1, "profile shows answers on published topics");

// Profile photos: only your own, only in your own folder
const pic = `${A}/1792000000000.webp`;
await as(db, A, (t) => t.query(`update public.profiles set avatar_path = $2 where id = $1`, [A, pic]));
ok((await db.query(`select avatar_path from public.profiles where id = $1`, [A])).rows[0].avatar_path === pic, "set your own photo");
await throws(as(db, A, (t) => t.query(`update public.profiles set avatar_path = $2 where id = $1`, [A, `${B}/1792000000000.webp`])), "photo path must be in your own folder");
await throws(as(db, A, (t) => t.query(`update public.profiles set avatar_path = 'https://evil.test/x.webp' where id = $1`, [A])), "photo path can't be a web address");
ok((await db.query(`select public, allowed_mime_types from storage.buckets where id = 'avatars'`)).rows[0]?.public === true, "avatars bucket is public");
await as(db, A, (t) => t.query(`insert into storage.objects (bucket_id, name) values ('avatars', $1)`, [pic]));
await throws(as(db, A, (t) => t.query(`insert into storage.objects (bucket_id, name) values ('avatars', $1)`, [`${B}/1.webp`])), "can't upload into someone else's folder");
await throws(as(db, null, (t) => t.query(`insert into storage.objects (bucket_id, name) values ('avatars', 'x/1.webp')`)), "signed-out can't upload");
ok((await as(db, B, (t) => t.query(`delete from storage.objects where name = $1 returning id`, [pic]))).rows.length === 0, "can't delete someone else's photo");
ok((await as(db, A, (t) => t.query(`delete from storage.objects where name = $1 returning id`, [pic]))).rows.length === 1, "delete your own photo");

// Example profiles: left out of hard-truth numbers, no chats, nobody can make themselves one
const D = "d0000000-0000-4000-8000-000000000001";
await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'demo01@sunward.invalid', '{"display_name":"Ka Yan"}')`, [D]);
await db.query(`update public.profiles set is_demo = true, avatar_path = 'demo/01.svg' where id = $1`, [D]);
const coffeeBefore = (await db.query(`select people from public.truth_numbers('coffee')`)).rows[0].people;
await db.query(`insert into public.answers (topic_slug, topic_title, user_id, side, viewpoint, explanation) values ('coffee', 'Is coffee bad for me?', $1, 0, 'Two cups before noon', 'I have two cups in the morning and none after.')`, [D]);
ok((await db.query(`select people from public.truth_numbers('coffee')`)).rows[0].people === coffeeBefore, "example answers don't count toward the hard truth");
ok((await as(db, null, (t) => t.query(`select count(*)::int n from public.topic_answers('coffee') where user_id = $1`, [D]))).rows[0].n === 1, "example answers still show on the topic");
await throws(as(db, C, (t) => t.query(`select public.start_conversation($1)`, [D])), "nobody can start a chat with an example profile");
await throws(as(db, C, (t) => t.query(`update public.profiles set is_demo = true where id = $1`, [C])), "people can't mark themselves as an example");
await throws(as(db, C, (t) => t.query(`update public.profiles set avatar_path = 'demo/01.svg' where id = $1`, [C])), "only example profiles use the drawn faces");

// "In short": the whole topic's summary is side -1; anyone can read it, nothing below -1 is allowed
await db.query(`insert into public.side_summaries (topic_slug, side, summary, answers_used) values ('coffee', -1, 'Most say a few cups are fine.', 12)`);
ok((await as(db, null, (t) => t.query(`select count(*)::int n from public.side_summaries where topic_slug = 'coffee' and side = -1`))).rows[0].n === 1, "anyone can read a topic's In short");
await throws(db.query(`insert into public.side_summaries (topic_slug, side, summary) values ('coffee', -2, 'x')`), "no side below -1");
await throws(as(db, C, (t) => t.query(`insert into public.side_summaries (topic_slug, side, summary) values ('sleep', -1, 'x')`)), "only editors write summaries");

// Delete my account: everything of theirs goes, nobody else's
await throws(as(db, null, (t) => t.query(`select public.delete_my_account()`)), "signed-out can't delete an account");
const people = (await db.query(`select count(*)::int n from public.profiles`)).rows[0].n;
await as(db, A, (t) => t.query(`select public.delete_my_account()`));
const left = async (sql) => (await db.query(sql, [A])).rows[0].n;
ok((await left(`select count(*)::int n from auth.users where id = $1`)) === 0, "account deleted");
ok((await left(`select count(*)::int n from public.profiles where id = $1`)) === 0, "profile deleted");
ok((await left(`select count(*)::int n from public.answers where user_id = $1`)) === 0, "answers deleted");
ok((await left(`select count(*)::int n from public.messages where sender = $1`)) === 0, "messages deleted");
ok((await left(`select count(*)::int n from public.follows where follower = $1 or followee = $1`)) === 0, "follows deleted");
ok((await db.query(`select count(*)::int n from public.profiles`)).rows[0].n === people - 1, "other people untouched");

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
