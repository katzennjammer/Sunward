"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type User = { name: string; email: string };

type Prefs = {
  /** "Simple words" mode */
  simple: boolean;
  /** "Larger text" mode (page zoom 1.15) */
  large: boolean;
  user: User | null;
  toggleSimple: () => void;
  toggleLarge: () => void;
  signIn: (name: string, email: string) => User;
  /** Whether the sign-in dialog is open */
  signinOpen: boolean;
  openSignin: () => void;
  closeSignin: () => void;
};

const PrefsContext = createContext<Prefs | null>(null);

// Same localStorage keys as the design prototype.
const PREFS_KEY = "toi-prefs";
const USER_KEY = "toi-user";

export function PrefsProvider({ children }: { children: React.ReactNode }) {
  const [simple, setSimple] = useState(false);
  const [large, setLarge] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signinOpen, setSigninOpen] = useState(false);

  useEffect(() => {
    try {
      const p = JSON.parse(localStorage.getItem(PREFS_KEY) || "{}");
      const u = JSON.parse(localStorage.getItem(USER_KEY) || "null");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate from localStorage after mount, as the prototype did
      setSimple(!!p.simple);
      setLarge(!!p.large);
      setUser(u);
    } catch {}
  }, []);

  const save = (s: boolean, l: boolean) => {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify({ simple: s, large: l }));
    } catch {}
  };

  const toggleSimple = useCallback(() => {
    setSimple((v) => {
      save(!v, large);
      return !v;
    });
  }, [large]);

  const toggleLarge = useCallback(() => {
    setLarge((v) => {
      save(simple, !v);
      return !v;
    });
  }, [simple]);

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
      simple,
      large,
      user,
      toggleSimple,
      toggleLarge,
      signIn,
      signinOpen,
      openSignin: () => setSigninOpen(true),
      closeSignin: () => setSigninOpen(false),
    }),
    [simple, large, user, toggleSimple, toggleLarge, signIn, signinOpen],
  );

  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export function usePrefs(): Prefs {
  const ctx = useContext(PrefsContext);
  if (!ctx) throw new Error("usePrefs must be used inside <PrefsProvider>");
  return ctx;
}

/** Shows `normal` content, or `simple` content when "Simple words" is on. */
export function SimpleText({ normal, simple }: { normal: React.ReactNode; simple: React.ReactNode }) {
  return <>{usePrefs().simple ? simple : normal}</>;
}
