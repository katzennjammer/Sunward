"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type User = { name: string; email: string };

type Prefs = {
  user: User | null;
  signIn: (name: string, email: string) => User;
  /** Whether the sign-in dialog is open */
  signinOpen: boolean;
  openSignin: () => void;
  closeSignin: () => void;
};

const PrefsContext = createContext<Prefs | null>(null);

// Same localStorage key as the design prototype.
const USER_KEY = "toi-user";
// Saved "Simple words" / "Larger text" settings from before those toggles were removed.
const LEGACY_PREFS_KEY = "toi-prefs";

export function PrefsProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [signinOpen, setSigninOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.removeItem(LEGACY_PREFS_KEY);
      const u = JSON.parse(localStorage.getItem(USER_KEY) || "null");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate from localStorage after mount, as the prototype did
      setUser(u);
    } catch {}
  }, []);

  const signIn = useCallback((name: string, email: string) => {
    const u = { name, email };
    try {
      localStorage.setItem(USER_KEY, JSON.stringify(u));
    } catch {}
    setUser(u);
    setSigninOpen(false);
    return u;
  }, []);

  const value = useMemo<Prefs>(
    () => ({
      user,
      signIn,
      signinOpen,
      openSignin: () => setSigninOpen(true),
      closeSignin: () => setSigninOpen(false),
    }),
    [user, signIn, signinOpen],
  );

  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export function usePrefs(): Prefs {
  const ctx = useContext(PrefsContext);
  if (!ctx) throw new Error("usePrefs must be used inside <PrefsProvider>");
  return ctx;
}
