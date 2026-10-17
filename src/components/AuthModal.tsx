"use client";

import { useEffect, useId, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { SERIF } from "@/lib/styles";
import type { SigninOptions } from "./PrefsProvider";

type Mode = "signin" | "signup" | "reset" | "check-email" | "reset-sent";

const fieldLabel: CSSProperties = { display: "flex", flexDirection: "column", gap: 8, fontSize: 17 };
const fieldInput: CSSProperties = {
  font: "inherit",
  fontSize: 18,
  color: "var(--field-fg)",
  background: "var(--field-bg)",
  border: "1px solid rgb(var(--fg-rgb) / .18)",
  borderRadius: 14,
  padding: "13px 16px",
};
const primaryBtn: CSSProperties = {
  font: "inherit",
  fontSize: 18,
  fontWeight: 700,
  color: "var(--on-accent)",
  background: "var(--accent)",
  border: 0,
  borderRadius: 999,
  padding: 15,
  cursor: "pointer",
};
const linkBtn: CSSProperties = {
  font: "inherit",
  fontSize: 16,
  fontWeight: 700,
  color: "var(--accent-text)",
  background: "none",
  border: 0,
  padding: 0,
  cursor: "pointer",
};
const divider: CSSProperties = { flex: 1, height: 1, background: "rgb(var(--fg-rgb) / .2)" };

/** Where to come back to after leaving the page (Google, email links). */
const here = () => window.location.pathname + window.location.search;
const callback = (next: string) => `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

/** Friendlier wording for the most common Supabase auth errors. */
function explain(message: string) {
  if (/invalid login credentials/i.test(message)) return "That email and password don't match. Try again, or reset your password.";
  if (/email not confirmed/i.test(message)) return "Please confirm your email first. Check your inbox for the link we sent.";
  if (/already registered|already exists/i.test(message)) return "There's already an account with this email. Sign in instead.";
  if (/password should be at least/i.test(message)) return "Please use a password of at least 8 characters.";
  if (/rate limit|too many/i.test(message)) return "Too many tries. Please wait a minute and try again.";
  return message;
}

/**
 * Sign in / create account / forgot password, with email + password or
 * Google. Rendered by PrefsProvider so it's available on every page.
 */
export function AuthModal({
  options,
  onSignedIn,
  onClose,
}: {
  options: SigninOptions;
  onSignedIn: (id: string, email: string) => void;
  onClose: () => void;
}) {
  const id = useId();
  const supabase = getSupabase();
  const [mode, setMode] = useState<Mode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const firstRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    firstRef.current?.focus();
  }, [mode]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const switchTo = (m: Mode) => {
    setError("");
    setMode(m);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setError("");
    setBusy(true);
    try {
      if (mode === "signin") {
        const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        onSignedIn(data.user.id, data.user.email ?? email);
      } else if (mode === "signup") {
        if (password.length < 8) throw new Error("Password should be at least 8 characters");
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { display_name: name.trim() }, emailRedirectTo: callback(options.next ?? here()) },
        });
        if (error) throw error;
        // With email confirmation on (Supabase's default), there's no session until they click the link.
        if (data.session && data.user) onSignedIn(data.user.id, data.user.email ?? email);
        else setMode("check-email");
      } else if (mode === "reset") {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: callback("/account?reset=1") });
        if (error) throw error;
        setMode("reset-sent");
      }
    } catch (err) {
      setError(explain(err instanceof Error ? err.message : String(err)));
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    if (!supabase) return;
    setError("");
    const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: callback(options.next ?? here()) } });
    if (error) setError(explain(error.message));
  };

  const title =
    mode === "signup" ? "Create your account" : mode === "reset" ? "Reset your password" : mode === "check-email" || mode === "reset-sent" ? "Check your email" : (options.title ?? "Sign in");

  return (
    <div
      onClick={onClose}
      style={{ position: "fixed", inset: 0, zIndex: 60, background: "rgba(10,16,12,.72)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, overflowY: "auto" }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-t`}
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: 480,
          margin: "auto",
          background: "var(--surface)",
          color: "var(--fg)",
          border: "1px solid rgb(var(--fg-rgb) / .25)",
          borderRadius: 16,
          padding: "clamp(24px,5vw,40px) clamp(18px,5vw,36px)",
          boxShadow: "var(--shadow-pop)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", gap: 16 }}>
          <h2 id={`${id}-t`} style={{ margin: 0, fontFamily: SERIF, fontWeight: 500, fontSize: "clamp(32px,7vw,42px)", lineHeight: 1, color: "var(--fg)" }}>
            {title} <span style={{ fontStyle: "italic" }}>~</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            style={{ flex: "none", font: "inherit", fontSize: 28, lineHeight: 1, color: "var(--fg)", background: "transparent", border: "1px solid rgb(var(--fg-rgb) / .35)", borderRadius: "50%", width: 48, height: 48, cursor: "pointer" }}
          >
            ×
          </button>
        </div>
        {mode === "signin" && options.intro}

        {!supabase ? (
          <p style={{ margin: "20px 0 0", fontSize: 17, color: "var(--fg2)" }}>
            Accounts aren&apos;t switched on yet. (For the site owner: connect Supabase as described in
            SUPABASE_SETUP.md.)
          </p>
        ) : mode === "check-email" || mode === "reset-sent" ? (
          <div role="status">
            <p style={{ margin: "20px 0 0", fontSize: 18, lineHeight: 1.5 }}>
              {mode === "check-email"
                ? `We sent a link to ${email}. Click it to confirm your email and you'll be signed in.`
                : `If there's an account for ${email}, we sent a link to set a new password.`}
            </p>
            <p style={{ margin: "12px 0 0", fontSize: 15, color: "var(--fg3)" }}>Nothing there? Check your spam folder.</p>
            <button type="button" onClick={() => switchTo("signin")} style={{ ...linkBtn, marginTop: 18 }}>
              ← Back to sign in
            </button>
          </div>
        ) : (
          <>
            {mode !== "reset" && (
              <>
                <button
                  type="button"
                  onClick={google}
                  className="hv-white"
                  style={{
                    marginTop: 24,
                    width: "100%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 12,
                    font: "inherit",
                    fontSize: 18,
                    fontWeight: 700,
                    color: "var(--field-fg)",
                    background: "var(--field-bg)",
                    border: "1px solid rgb(var(--fg-rgb) / .18)",
                    borderRadius: 999,
                    padding: 14,
                    cursor: "pointer",
                  }}
                >
                  <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
                    <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.8 6.1C12.3 13.6 17.7 9.5 24 9.5z" />
                    <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4 7.1-10 7.1-17.5z" />
                    <path fill="#FBBC05" d="M10.4 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.3.8-4.7l-7.8-6.1C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.8l7.8-6.1z" />
                    <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.3 0-11.7-4.1-13.6-9.8l-7.8 6.1C6.6 42.6 14.6 48 24 48z" />
                  </svg>
                  Continue with Google
                </button>
                <div style={{ display: "flex", alignItems: "center", gap: 14, margin: "22px 0", color: "var(--fg3)", fontSize: 15 }}>
                  <span style={divider} />
                  or with email
                  <span style={divider} />
                </div>
              </>
            )}
            {mode === "reset" && (
              <p style={{ margin: "18px 0 18px", fontSize: 17, color: "var(--fg2)" }}>
                Type your email and we&apos;ll send you a link to set a new password.
              </p>
            )}
            <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {mode === "signup" && (
                <div style={fieldLabel}>
                  <label htmlFor={`${id}-name`}>First name</label>
                  <span id={`${id}-name-hint`} style={{ fontSize: 14, color: "var(--fg3)", marginTop: -6 }}>
                    Shown next to your answers. Your email never is.
                  </span>
                  <input
                    id={`${id}-name`}
                    ref={firstRef}
                    required
                    maxLength={40}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="given-name"
                    aria-describedby={`${id}-name-hint`}
                    style={fieldInput}
                  />
                </div>
              )}
              <label style={fieldLabel}>
                Email
                <input
                  ref={mode === "signup" ? undefined : firstRef}
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  style={fieldInput}
                />
              </label>
              {mode !== "reset" && (
                <label style={fieldLabel}>
                  Password
                  <input
                    required
                    type="password"
                    minLength={mode === "signup" ? 8 : undefined}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete={mode === "signup" ? "new-password" : "current-password"}
                    style={fieldInput}
                  />
                </label>
              )}
              {error && (
                <p role="alert" style={{ margin: 0, fontSize: 16, color: "var(--error-text)", fontWeight: 700 }}>
                  {error}
                </p>
              )}
              <button type="submit" disabled={busy} className="hv-accent-bg" style={{ ...primaryBtn, opacity: busy ? 0.7 : 1, marginTop: 4 }}>
                {busy ? "One moment…" : mode === "signup" ? "Create account" : mode === "reset" ? "Send reset link" : (options.cta ?? "Sign in")}
              </button>
            </form>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 10, marginTop: 18, fontSize: 16 }}>
              {mode === "signin" ? (
                <>
                  <span>
                    New here?{" "}
                    <button type="button" onClick={() => switchTo("signup")} style={linkBtn}>
                      Create an account
                    </button>
                  </span>
                  <button type="button" onClick={() => switchTo("reset")} style={linkBtn}>
                    Forgot password?
                  </button>
                </>
              ) : (
                <button type="button" onClick={() => switchTo("signin")} style={linkBtn}>
                  {mode === "signup" ? "Already have an account? Sign in" : "← Back to sign in"}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
