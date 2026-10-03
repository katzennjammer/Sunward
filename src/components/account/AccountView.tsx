"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, type CSSProperties, type FormEvent } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import { ROLES, topicHref, TOPICS } from "@/data/content";
import { getSupabase } from "@/lib/supabase/client";
import { HEADER_SERIF, eyebrow, sectionH2, tilde } from "@/lib/styles";

type MyAnswer = { id: number; topic_slug: string; topic_title: string; viewpoint: string; explanation: string; source: string | null; updated_at: string };

const card: CSSProperties = {
  marginTop: 28,
  padding: "clamp(20px,3vw,32px)",
  border: "1px solid rgb(var(--fg-rgb) / .18)",
  borderRadius: 24,
  background: "var(--sunk)",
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
      <ProfileCard key={user.id} name={user.name} role={user.role} userId={user.id} onSaved={refreshProfile} />
      <AnswersCard userId={user.id} />
      {!resetMode && <PasswordCard />}
      <div style={{ ...card, display: "flex", flexWrap: "wrap", alignItems: "center", gap: "12px 20px" }}>
        <button type="button" style={ghost} onClick={() => signOut()}>
          Sign out
        </button>
        <span style={{ fontSize: 15, color: "var(--fg3)" }}>
          To delete your account and everything you shared, email{" "}
          <a href="mailto:jmjumuad2@gmail.com?subject=Delete%20my%20Sunward%20account">jmjumuad2@gmail.com</a>.
        </span>
      </div>
    </section>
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

function ProfileCard({ name, role, userId, onSaved }: { name: string; role: string | null; userId: string; onSaved: () => Promise<void> }) {
  const [n, setN] = useState(name);
  const [r, setR] = useState(role ?? "");
  const [msg, setMsg] = useState("");
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const supabase = getSupabase();
    if (!supabase) return;
    setMsg("");
    const { error } = await supabase.from("profiles").update({ display_name: n.trim().slice(0, 40), role: r || null }).eq("id", userId);
    if (error) setMsg(`Couldn't save: ${error.message}`);
    else {
      setMsg("Saved.");
      await onSaved();
    }
  };
  return (
    <form onSubmit={save} style={{ ...card, display: "flex", flexDirection: "column", gap: 16 }}>
      <h2 style={h2}>How others see you</h2>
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
    <form onSubmit={save} style={{ ...card, display: "flex", flexDirection: "column", gap: 16, ...(highlight ? { borderColor: "var(--accent)" } : null) }}>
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
    <div style={card}>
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
            const known = TOPICS.some((t) => t.slug === a.topic_slug);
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
