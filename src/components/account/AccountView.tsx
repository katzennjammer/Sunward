"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, type CSSProperties, type FormEvent } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import { ContributionStats } from "@/components/ContributionStats";
import { CountrySelect } from "@/components/CountrySelect";
import { useTopics } from "@/components/TopicsProvider";
import { ROLES, topicHref } from "@/data/content";
import { timeAgo } from "@/data/topics/list";
import { useFollows } from "@/lib/follows";
import { useContribution, useSearchHistory } from "@/lib/me";
import { getSupabase } from "@/lib/supabase/client";
import { HEADER_SERIF, eyebrow, sectionH2, tilde } from "@/lib/styles";
import { CONTACT_EMAIL } from "@/lib/contact";
import { PhotoButton } from "@/components/profile/PhotoPicker";

type MyAnswer = { id: number; topic_slug: string; topic_title: string; viewpoint: string; explanation: string; source: string | null; updated_at: string };

const card: CSSProperties = {
  marginTop: 24,
  padding: "clamp(20px,3vw,32px)",
  borderRadius: 14,
  scrollMarginTop: 20,
};
const h2: CSSProperties = { margin: 0, fontFamily: HEADER_SERIF, fontWeight: 400, fontSize: "clamp(26px,3vw,34px)" };
const label: CSSProperties = { display: "flex", flexDirection: "column", gap: 8, fontSize: 17, fontWeight: 700 };
const input: CSSProperties = {
  font: "inherit",
  fontSize: 18,
  fontWeight: 400,
  color: "var(--field-fg)",
  background: "var(--field-bg)",
  border: "1px solid rgb(var(--fg-rgb) / .18)",
  borderRadius: 14,
  padding: "12px 14px",
  maxWidth: 420,
};
const button: CSSProperties = {
  alignSelf: "flex-start",
  font: "inherit",
  fontSize: 17,
  fontWeight: 700,
  color: "var(--on-accent)",
  background: "var(--accent)",
  border: 0,
  borderRadius: 999,
  padding: "12px 22px",
  cursor: "pointer",
};
const ghost: CSSProperties = { ...button, color: "var(--fg)", background: "transparent", border: "1px solid rgb(var(--fg-rgb) / .4)" };

/** The signed-in person's account: profile, password, their answers, sign out. */
export function AccountView() {
  const params = useSearchParams();
  const authError = params.get("auth_error");
  const resetMode = params.get("reset") === "1";
  const { user, ready, accounts, openSignin, signOut, refreshProfile } = usePrefs();

  if (!accounts) {
    return (
      <section style={{ padding: "64px 0 100px" }}>
        <h1 style={sectionH2}>
          Your account <span style={tilde}>~</span>
        </h1>
        <p style={{ marginTop: 20, fontSize: 19, color: "var(--fg2)" }}>
          Accounts aren&apos;t switched on yet. (For the site owner: see SUPABASE_SETUP.md.)
        </p>
      </section>
    );
  }
  if (!ready) return <p style={{ padding: "64px 0", color: "var(--fg3)" }}>Loading your account…</p>;
  if (!user) {
    return (
      <section style={{ padding: "64px 0 100px" }}>
        <h1 style={sectionH2}>
          Your account <span style={tilde}>~</span>
        </h1>
        {authError && <ErrorNote message={authError} />}
        <p style={{ marginTop: 20, fontSize: 19, color: "var(--fg2)" }}>Sign in to see your answers and settings.</p>
        <button type="button" style={{ ...button, marginTop: 16 }} onClick={() => openSignin()}>
          Sign in
        </button>
      </section>
    );
  }

  return (
    <section aria-labelledby="acct-title" style={{ padding: "56px 0 100px", maxWidth: 860 }}>
      <p style={{ ...eyebrow, margin: "0 0 14px" }}>Your account</p>
      <h1 id="acct-title" style={sectionH2}>
        Hi, {user.name} <span style={tilde}>~</span>
      </h1>
      <p style={{ margin: "14px 0 0", fontSize: 17, color: "var(--fg3)" }}>Signed in as {user.email}. Your email is never shown to others.</p>
      {authError && <ErrorNote message={authError} />}
      {resetMode && <PasswordCard highlight />}
      <nav aria-label="On this page" className="sw-chips" style={{ marginTop: 22 }}>
        {[
          ["#part", "Your part"],
          ["#answers", "Answers"],
          ["#following", "Following"],
          ["#questions", "Questions"],
          ["#history", "Search history"],
          ["#profile", "Profile"],
          ["#delete", "Delete account"],
        ].map(([href, text]) => (
          <a key={href} href={href} className="sw-card" style={{ flex: "none", fontSize: 15, color: "var(--fg)", borderRadius: 999, padding: "7px 14px" }}>
            {text}
          </a>
        ))}
      </nav>
      <PartCard userId={user.id} />
      <AnswersCard userId={user.id} />
      <FollowingCard />
      <QuestionsCard userId={user.id} />
      <HistoryCard userId={user.id} />
      <ProfileCard key={user.id} name={user.name} role={user.role} country={user.country} userId={user.id} onSaved={refreshProfile} />
      {!resetMode && <PasswordCard />}
      <div className="sw-card" style={{ ...card, display: "flex", flexWrap: "wrap", alignItems: "center", gap: "12px 20px" }}>
        <button type="button" style={ghost} onClick={() => signOut()}>
          Sign out
        </button>
      </div>
      <DeleteAccountCard />
    </section>
  );
}

/**
 * Delete the account and everything in it (answers, replies, votes, messages,
 * follows, history), straight away. Typing DELETE stops it happening by accident.
 */
function DeleteAccountCard() {
  const { user } = usePrefs();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const go = async (e: FormEvent) => {
    e.preventDefault();
    const supabase = getSupabase();
    if (!supabase || !user || typed.trim().toUpperCase() !== "DELETE") return;
    setBusy(true);
    setMsg("");
    // Photos live in file storage, not the database: remove them first, while still signed in.
    const { data: files } = await supabase.storage.from("avatars").list(user.id);
    if (files?.length) await supabase.storage.from("avatars").remove(files.map((f) => `${user.id}/${f.name}`));
    const { error } = await supabase.rpc("delete_my_account");
    if (error) {
      setBusy(false);
      // The database update isn't on this site yet: fall back to asking by email.
      setMsg(
        error.code === "PGRST202" || /delete_my_account/.test(error.message)
          ? `This isn't switched on yet. Email ${CONTACT_EMAIL} and we will delete it within 30 days.`
          : `Couldn't delete it: ${error.message}`,
      );
      return;
    }
    // The account is gone, so only clear this browser's sign-in, then start fresh.
    await supabase.auth.signOut({ scope: "local" });
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full reload clears every cached bit of the old account (chats, votes)
    window.location.assign("/");
  };
  return (
    <div id="delete" className="sw-card" style={{ ...card, display: "flex", flexDirection: "column", gap: 14 }}>
      <h2 style={h2}>Delete your account</h2>
      <p style={{ margin: 0, fontSize: 17, lineHeight: 1.5, color: "var(--fg2)" }}>
        This deletes your account and everything you shared: answers, replies, votes, messages, who you follow and your search history. It happens straight away and can&apos;t be undone.
      </p>
      {!open ? (
        <button type="button" style={{ ...ghost, color: "var(--error-text)", borderColor: "var(--error-text)" }} onClick={() => setOpen(true)}>
          Delete my account…
        </button>
      ) : (
        <form onSubmit={go} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <label style={label}>
            Type DELETE to confirm
            <input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoCapitalize="characters" spellCheck={false} style={input} />
          </label>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <button
              type="submit"
              disabled={busy || typed.trim().toUpperCase() !== "DELETE"}
              style={{ ...button, background: "var(--error-text)", color: "var(--bg)", opacity: busy || typed.trim().toUpperCase() !== "DELETE" ? 0.5 : 1 }}
            >
              {busy ? "Deleting…" : "Delete everything"}
            </button>
            <button
              type="button"
              style={ghost}
              onClick={() => {
                setOpen(false);
                setTyped("");
                setMsg("");
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
      {msg && (
        <p role="alert" style={{ margin: 0, fontSize: 16, color: "var(--error-text)" }}>
          {msg}
        </p>
      )}
    </div>
  );
}

/** Plain wording for the sign-in problems people actually hit (links opened elsewhere, expired, cancelled). */
function friendly(message: string) {
  if (/code verifier|different browser/i.test(message))
    return "That link was opened in a different browser or app than the one you signed in with. Open it in the same browser, or just sign in again.";
  if (/expired|invalid.*(link|token|code)|otp/i.test(message)) return "That link has expired or was already used. Please sign in again or ask for a new link.";
  if (/cancel|access_denied/i.test(message)) return "Sign-in was cancelled. You can try again any time.";
  if (message === "missing_code") return "That sign-in link is incomplete. Please sign in again.";
  return message;
}

function ErrorNote({ message }: { message: string }) {
  return (
    <p role="alert" style={{ marginTop: 20, padding: "12px 16px", borderRadius: 14, border: "1px solid var(--error-text)", color: "var(--error-text)", fontWeight: 700 }}>
      {friendly(message)}
    </p>
  );
}

function ProfileCard({ name, role, country, userId, onSaved }: { name: string; role: string | null; country: string | null; userId: string; onSaved: () => Promise<void> }) {
  const [n, setN] = useState(name);
  const [r, setR] = useState(role ?? "");
  const [c, setC] = useState<string | null>(country);
  const [msg, setMsg] = useState("");
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const supabase = getSupabase();
    if (!supabase) return;
    setMsg("");
    const { error } = await supabase.from("profiles").update({ display_name: n.trim().slice(0, 40), role: r || null, country: c }).eq("id", userId);
    if (error) setMsg(`Couldn't save: ${error.message}`);
    else {
      setMsg("Saved.");
      await onSaved();
    }
  };
  return (
    <form id="profile" onSubmit={save} className="sw-card" style={{ ...card, display: "flex", flexDirection: "column", gap: 16 }}>
      <h2 style={h2}>How others see you</h2>
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <PhotoButton userId={userId} name={name} size={88} label="Add or change your photo" />
        <span style={{ fontSize: 16, color: "var(--fg2)" }}>Your photo shows next to your answers, messages and on your profile.</span>
      </div>
      <label style={label}>
        First name
        <input required maxLength={40} value={n} onChange={(e) => setN(e.target.value)} style={input} />
      </label>
      <label style={label}>
        I am a…
        <select value={r} onChange={(e) => setR(e.target.value)} style={input}>
          <option value="">Not shown</option>
          {ROLES.map((x) => (
            <option key={x} value={x}>
              {x}
            </option>
          ))}
        </select>
      </label>
      <label style={label}>
        Where I&apos;m from
        <CountrySelect value={c} onChange={setC} style={input} />
      </label>
      <button type="submit" className="hv-accent-bg" style={button}>
        Save
      </button>
      {msg && (
        <p role="status" style={{ margin: 0, fontSize: 16, color: "var(--fg2)" }}>
          {msg}
        </p>
      )}
    </form>
  );
}

function PasswordCard({ highlight }: { highlight?: boolean }) {
  const [pw, setPw] = useState("");
  const [msg, setMsg] = useState("");
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const supabase = getSupabase();
    if (!supabase) return;
    if (pw.length < 8) {
      setMsg("Please use at least 8 characters.");
      return;
    }
    const { error } = await supabase.auth.updateUser({ password: pw });
    setMsg(error ? `Couldn't change it: ${error.message}` : "Your new password is set.");
    if (!error) setPw("");
  };
  return (
    <form onSubmit={save} className="sw-card" style={{ ...card, display: "flex", flexDirection: "column", gap: 16, ...(highlight ? { outline: "2px solid var(--accent)" } : null) }}>
      <h2 style={h2}>{highlight ? "Set a new password" : "Password"}</h2>
      <label style={label}>
        New password
        <input type="password" autoComplete="new-password" minLength={8} required value={pw} onChange={(e) => setPw(e.target.value)} style={input} />
      </label>
      <button type="submit" className="hv-accent-bg" style={button}>
        {highlight ? "Set password" : "Change password"}
      </button>
      {msg && (
        <p role="status" style={{ margin: 0, fontSize: 16, color: "var(--fg2)" }}>
          {msg}
        </p>
      )}
    </form>
  );
}

function AnswersCard({ userId }: { userId: string }) {
  const topics = useTopics();
  const [list, setList] = useState<MyAnswer[] | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const { data, error } = await supabase
      .from("answers")
      .select("id, topic_slug, topic_title, viewpoint, explanation, source, updated_at")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false });
    if (error) setError(error.message);
    else setList(data as MyAnswer[]);
  }, [userId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load from the database after mount
    void load();
  }, [load]);

  const remove = async (id: number) => {
    if (!window.confirm("Delete this answer? This can't be undone.")) return;
    const { error } = await getSupabase()!.from("answers").delete().eq("id", id);
    if (error) setError(error.message);
    else await load();
  };

  return (
    <div id="answers" className="sw-card" style={card}>
      <h2 style={h2}>Your answers</h2>
      {error && (
        <p role="alert" style={{ color: "var(--error-text)" }}>
          {error}
        </p>
      )}
      {list === null ? (
        <p style={{ color: "var(--fg3)" }}>Loading…</p>
      ) : list.length === 0 ? (
        <p style={{ fontSize: 17, color: "var(--fg2)" }}>
          You haven&apos;t shared anything yet. <Link href="/share">Share a viewpoint →</Link>
        </p>
      ) : (
        <ul style={{ listStyle: "none", margin: "12px 0 0", padding: 0 }}>
          {list.map((a) => {
            const known = topics.some((t) => t.slug === a.topic_slug);
            return (
              <li key={a.id} style={{ borderTop: "1px solid rgb(var(--fg-rgb) / .15)", padding: "16px 0" }}>
                {known ? (
                  <Link href={topicHref(a.topic_slug)} style={{ fontSize: 19 }}>
                    {a.topic_title}
                  </Link>
                ) : (
                  <span style={{ fontSize: 19 }}>
                    {a.topic_title} <span style={{ fontSize: 14, color: "var(--fg3)" }}>(new topic)</span>
                  </span>
                )}
                <p style={{ margin: "6px 0 0", fontSize: 18, fontWeight: 700 }}>{a.viewpoint}</p>
                <p style={{ margin: "4px 0 0", fontSize: 16, color: "var(--fg2)" }}>{a.explanation}</p>
                <p style={{ margin: "8px 0 0", display: "flex", flexWrap: "wrap", gap: 16, fontSize: 15 }}>
                  <Link href={`/share?t=${a.topic_slug}`}>Edit</Link>
                  <button type="button" onClick={() => remove(a.id)} style={{ font: "inherit", fontSize: 15, fontWeight: 700, color: "var(--error-text)", background: "none", border: 0, padding: 0, cursor: "pointer" }}>
                    Delete
                  </button>
                  <span style={{ color: "var(--fg4)" }}>Updated {new Date(a.updated_at).toLocaleDateString()}</span>
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

const rowLink: CSSProperties = { fontSize: 18, color: "var(--fg)" };
const quietBtn: CSSProperties = { font: "inherit", fontSize: 15, color: "var(--fg3)", background: "none", border: 0, padding: 0, cursor: "pointer", textDecoration: "underline", textUnderlineOffset: 3 };
const row: CSSProperties = { display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "baseline", gap: "4px 16px", borderTop: "1px solid rgb(var(--fg-rgb) / .15)", padding: "12px 0" };

/** How this person helped find the common truth, and a link to their public profile. */
function PartCard({ userId }: { userId: string }) {
  const c = useContribution(userId);
  return (
    <div id="part" className="sw-card" style={card}>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "baseline", gap: 12, marginBottom: 16 }}>
        <h2 style={h2}>Your part in the common truth</h2>
        <Link href={`/people/${userId}`} style={{ fontSize: 16, fontWeight: 600 }}>
          Your public profile →
        </Link>
      </div>
      {c ? <ContributionStats c={c} you /> : <p style={{ color: "var(--fg3)" }}>Loading…</p>}
      <p style={{ margin: "14px 0 0", fontSize: 15, color: "var(--fg3)" }}>
        An answer “backs the hard truth” when it says, in its own words, the part every side agrees on.
      </p>
    </div>
  );
}

/** Topics and people you follow, with Unfollow. */
function FollowingCard() {
  const topics = useTopics();
  const follows = useFollows();
  const followed = topics.filter((t) => follows.topics.has(t.slug));
  return (
    <div id="following" className="sw-card" style={card}>
      <h2 style={h2}>Following</h2>
      <p style={{ margin: "8px 0 0", fontSize: 16, color: "var(--fg3)" }}>You get a message when a topic you follow, or one you answered, has a new hard truth.</p>
      {!follows.ready ? (
        <p style={{ color: "var(--fg3)" }}>Loading…</p>
      ) : followed.length === 0 && follows.people.size === 0 ? (
        <p style={{ fontSize: 17, color: "var(--fg2)" }}>
          Nothing yet. Press Follow on any topic. <Link href="/#feed">See the feed →</Link>
        </p>
      ) : (
        <ul style={{ listStyle: "none", margin: "12px 0 0", padding: 0 }}>
          {followed.map((t) => (
            <li key={t.slug} style={row}>
              <Link href={topicHref(t.slug)} style={rowLink}>
                {t.title}
              </Link>
              <button type="button" style={quietBtn} onClick={() => follows.toggleTopic(t.slug)}>
                Unfollow
              </button>
            </li>
          ))}
          {follows.people.size > 0 && (
            <li style={{ ...row, color: "var(--fg3)", fontSize: 16 }}>{`And ${follows.people.size} ${follows.people.size === 1 ? "person" : "people"}`}</li>
          )}
        </ul>
      )}
    </div>
  );
}

type MyRequest = { id: number; title: string; status: "new" | "published" | "declined"; topic_slug: string | null; created_at: string };
const REQUEST_STATUS = { new: "Waiting for review", published: "Open for answers", declined: "Not added" } as const;

/** Questions this person asked, and what happened to them. */
function QuestionsCard({ userId }: { userId: string }) {
  const [list, setList] = useState<MyRequest[] | null>(null);
  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return;
    let live = true;
    supabase
      .from("topic_requests")
      .select("id, title, status, topic_slug, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        if (live) setList((data ?? []) as MyRequest[]);
      });
    return () => {
      live = false;
    };
  }, [userId]);
  return (
    <div id="questions" className="sw-card" style={card}>
      <h2 style={h2}>Questions you asked</h2>
      {list === null ? (
        <p style={{ color: "var(--fg3)" }}>Loading…</p>
      ) : list.length === 0 ? (
        <p style={{ fontSize: 17, color: "var(--fg2)" }}>None yet. Use “Ask a question” at the top of any page.</p>
      ) : (
        <ul style={{ listStyle: "none", margin: "12px 0 0", padding: 0 }}>
          {list.map((r) => (
            <li key={r.id} style={row}>
              {r.status === "published" && r.topic_slug ? (
                <Link href={topicHref(r.topic_slug)} style={rowLink}>
                  {r.title}
                </Link>
              ) : (
                <span style={rowLink}>{r.title}</span>
              )}
              <span style={{ fontSize: 15, color: r.status === "published" ? "var(--accent-text)" : "var(--fg3)" }} suppressHydrationWarning>
                {`${REQUEST_STATUS[r.status]} · ${timeAgo(r.created_at)}`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Private search history (latest 50), with remove and clear. */
function HistoryCard({ userId }: { userId: string }) {
  const { items, remove, clear } = useSearchHistory(userId);
  return (
    <div id="history" className="sw-card" style={card}>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
        <h2 style={h2}>Search history</h2>
        {items && items.length > 0 && (
          <button
            type="button"
            style={quietBtn}
            onClick={() => {
              if (window.confirm("Clear your whole search history?")) void clear();
            }}
          >
            Clear all
          </button>
        )}
      </div>
      <p style={{ margin: "8px 0 0", fontSize: 16, color: "var(--fg3)" }}>Only you can see this. We keep your latest 50 searches.</p>
      {items === null ? (
        <p style={{ color: "var(--fg3)" }}>Loading…</p>
      ) : items.length === 0 ? (
        <p style={{ fontSize: 17, color: "var(--fg2)" }}>No searches yet.</p>
      ) : (
        <ul style={{ listStyle: "none", margin: "12px 0 0", padding: 0 }}>
          {items.map((h) => (
            <li key={h.id} style={row}>
              <Link href={`/search?q=${encodeURIComponent(h.query)}`} style={rowLink}>
                {h.query}
              </Link>
              <span style={{ display: "flex", gap: 14, fontSize: 15, color: "var(--fg3)" }}>
                <span suppressHydrationWarning>{timeAgo(h.created_at)}</span>
                <button type="button" style={quietBtn} onClick={() => remove(h.id)} aria-label={`Remove “${h.query}” from your history`}>
                  Remove
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
