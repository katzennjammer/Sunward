"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { supabaseConfigured } from "@/lib/supabase/config";
import { AuthModal } from "./AuthModal";

/** The signed-in person. `name` and `role` come from their public profile. */
export type User = { id: string; email: string; name: string; role: string | null; country: string | null };

/** Optional wording and callback for the sign-in dialog (e.g. "One last step" on the Share form). */
export type SigninOptions = {
  title?: string;
  cta?: string;
  intro?: ReactNode;
  /** Runs once the person is signed in (not after Google, which leaves the page). */
  onSignedIn?: (user: User) => void;
  /** Where Google sign-in and the email link land afterwards (default: this page). */
  next?: string;
  /** Runs if they close the dialog without signing in. */
  onClose?: () => void;
};

type Prefs = {
  user: User | null;
  /** False until the session has been checked, so pages don't flash "Sign in". */
  ready: boolean;
  /** Whether real accounts are connected (Supabase settings present). */
  accounts: boolean;
  signinOpen: boolean;
  openSignin: (options?: SigninOptions) => void;
  closeSignin: () => void;
  signOut: () => Promise<void>;
  /** Re-read the profile after editing it. */
  refreshProfile: () => Promise<void>;
};

const PrefsContext = createContext<Prefs | null>(null);

// Keys from the old pretend sign-in; removed so nobody looks signed in without an account.
const LEGACY_KEYS = ["toi-user", "toi-prefs"];

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(!supabaseConfigured);
  const [signin, setSignin] = useState<SigninOptions | null>(null);
  // Latest dialog options for callbacks that outlive a render (sign-in finishing asynchronously).
  const signinRef = useRef<SigninOptions | null>(null);
  useEffect(() => {
    signinRef.current = signin;
  }, [signin]);

  const loadUser = useCallback(async (id: string, email: string) => {
    const supabase = getSupabase();
    if (!supabase) return null;
    const first = await supabase.from("profiles").select("display_name, role, country").eq("id", id).maybeSingle();
    // Before the countries migration there is no country column.
    const { data } = first.error ? await supabase.from("profiles").select("display_name, role").eq("id", id).maybeSingle() : first;
    const row = data as { display_name?: string; role?: string | null; country?: string | null } | null;
    const u: User = { id, email, name: row?.display_name ?? email.split("@")[0], role: row?.role ?? null, country: row?.country ?? null };
    setUser(u);
    return u;
  }, []);

  useEffect(() => {
    try {
      LEGACY_KEYS.forEach((k) => localStorage.removeItem(k));
    } catch {}
    const supabase = getSupabase();
    if (!supabase) return;
    // Fires once with the current session, then on every sign in / sign out (also in other tabs).
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      // Defer the profile query: Supabase recommends not awaiting other calls inside this callback.
      setTimeout(async () => {
        if (session?.user) await loadUser(session.user.id, session.user.email ?? "");
        else setUser(null);
        setReady(true);
      }, 0);
    });
    return () => data.subscription.unsubscribe();
  }, [loadUser]);

  const finishSignin = useCallback(
    async (id: string, email: string) => {
      const u = await loadUser(id, email);
      const opts = signinRef.current;
      setSignin(null);
      if (u) opts?.onSignedIn?.(u);
    },
    [loadUser],
  );

  const value = useMemo<Prefs>(
    () => ({
      user,
      ready,
      accounts: supabaseConfigured,
      signinOpen: signin !== null,
      openSignin: (options) => setSignin(options ?? {}),
      closeSignin: () => {
        signinRef.current?.onClose?.();
        setSignin(null);
      },
      signOut: async () => {
        await getSupabase()?.auth.signOut();
        setUser(null);
      },
      refreshProfile: async () => {
        if (user) await loadUser(user.id, user.email);
      },
    }),
    [user, ready, signin, loadUser],
  );

  return (
    <PrefsContext.Provider value={value}>
      {children}
      {signin && (
        <AuthModal
          options={signin}
          onSignedIn={finishSignin}
          onClose={() => {
            signin.onClose?.();
            setSignin(null);
          }}
        />
      )}
    </PrefsContext.Provider>
  );
}

export function usePrefs(): Prefs {
  const ctx = useContext(PrefsContext);
  if (!ctx) throw new Error("usePrefs must be used inside <PrefsProvider>");
  return ctx;
}
