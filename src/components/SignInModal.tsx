"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { usePrefs, type User } from "./PrefsProvider";
import { SERIF } from "@/lib/styles";

const fieldLabel: CSSProperties = { display: "flex", flexDirection: "column", gap: 8, fontSize: 18 };
const fieldInput: CSSProperties = {
  font: "inherit",
  fontSize: 19,
  color: "var(--field-fg)",
  background: "var(--field-bg)",
  border: "1px solid rgb(var(--fg-rgb) / .18)",
  borderRadius: 14,
  padding: "14px 16px",
};
const divider: CSSProperties = { flex: 1, height: 1, background: "rgb(var(--fg-rgb) / .2)" };

type Props = {
  /** Home and Share dialogs differ slightly in the design. */
  variant: "home" | "share";
  title?: string;
  cta?: string;
  /** Optional paragraph under the title. */
  intro?: React.ReactNode;
  onClose?: () => void;
  onSignedIn?: (user: User) => void;
};

/**
 * Sign-in dialog. Stays mounted so typed name/email survive closing and
 * reopening, as in the design.
 */
export function SignInModal({ variant, title = "Sign in", cta = "Sign in", intro, onClose, onSignedIn }: Props) {
  const { signinOpen, closeSignin, signIn } = usePrefs();
  const [nm, setNm] = useState("");
  const [em, setEm] = useState("");
  const isShare = variant === "share";

  const close = () => {
    closeSignin();
    onClose?.();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeSignin();
        onClose?.();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closeSignin, onClose]);

  const finish = (name: string, email: string) => {
    const user = signIn(name, email);
    onSignedIn?.(user);
  };

  if (!signinOpen) return null;

  return (
    <div
      onClick={close}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 50,
        background: "rgba(10,16,12,.72)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="si-title"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: isShare ? 500 : 480,
          background: "var(--surface)",
          border: "1px solid rgb(var(--fg-rgb) / .25)",
          borderRadius: 28,
          padding: "40px 36px",
          boxShadow: "0 30px 80px rgba(0,0,0,.5)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", gap: 16 }}>
          <h2
            id="si-title"
            style={{ margin: 0, fontFamily: SERIF, fontWeight: 500, fontSize: 44, lineHeight: 1, color: "var(--accent-text)" }}
          >
            {title} <span style={{ fontStyle: "italic" }}>~</span>
          </h2>
          <button
            type="button"
            onClick={close}
            aria-label="Close"
            style={{
              ...(isShare ? { flex: "none" } : null),
              font: "inherit",
              fontSize: 28,
              lineHeight: 1,
              color: "var(--fg)",
              background: "transparent",
              border: "1px solid rgb(var(--fg-rgb) / .35)",
              borderRadius: "50%",
              width: 48,
              height: 48,
              cursor: "pointer",
            }}
          >
            ×
          </button>
        </div>
        {intro}
        <button
          type="button"
          onClick={() => finish("Google user", "google")}
          className="hv-white"
          style={{
            marginTop: 28,
            width: "100%",
            font: "inherit",
            fontSize: 19,
            fontWeight: 700,
            color: "var(--field-fg)",
            background: "var(--field-bg)",
            border: "1px solid rgb(var(--fg-rgb) / .18)",
            borderRadius: 999,
            padding: 16,
            cursor: "pointer",
          }}
        >
          Continue with Google
        </button>
        <div
          style={{ display: "flex", alignItems: "center", gap: 14, margin: "24px 0", color: "var(--fg3)", fontSize: 16 }}
        >
          <span style={divider}></span>
          {isShare ? "or use your name and email" : "or"}
          <span style={divider}></span>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const name = isShare ? nm.trim().split(" ")[0] : nm.trim();
            finish(name || "Friend", em);
          }}
          style={{ display: "flex", flexDirection: "column", gap: 16 }}
        >
          <label style={fieldLabel}>
            Your name
            <input
              required
              value={nm}
              onChange={(e) => setNm(e.target.value)}
              autoComplete={isShare ? "name" : undefined}
              style={fieldInput}
            />
          </label>
          <label style={fieldLabel}>
            Email
            <input
              required
              type="email"
              value={em}
              onChange={(e) => setEm(e.target.value)}
              autoComplete={isShare ? "email" : undefined}
              style={fieldInput}
            />
          </label>
          <button
            type="submit"
            className="hv-accent-bg"
            style={{
              marginTop: 6,
              font: "inherit",
              fontSize: 19,
              fontWeight: 700,
              color: "var(--on-accent)",
              background: "var(--accent)",
              border: 0,
              borderRadius: 999,
              padding: 16,
              cursor: "pointer",
            }}
          >
            {cta}
          </button>
        </form>
      </div>
    </div>
  );
}
