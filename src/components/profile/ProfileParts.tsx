"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CountrySelect } from "@/components/CountrySelect";
import { usePrefs } from "@/components/PrefsProvider";
import { MessageButton } from "@/components/chat/MessageButton";
import { useBlock } from "@/components/chat/Thread";
import { Avatar, FollowButton } from "@/components/explore/panels";
import { Drawing } from "@/components/art/Drawing";
import { coverScene } from "@/components/art/scenes";
import { COVERS, coverFor } from "@/data/covers";
import { countryName } from "@/data/countries";
import { getSupabase } from "@/lib/supabase/client";
import { HEADER_SERIF } from "@/lib/styles";
import { useFollows } from "@/lib/follows";
import { PhotoButton } from "./PhotoPicker";

export type ProfilePerson = {
  id: string;
  name: string;
  role: string | null;
  country: string | null;
  bio: string | null;
  cover: string | null;
  city: string | null;
  languages: string | null;
  showConnections: boolean;
  /** An example profile: no Message button. */
  demo?: boolean;
};

const bigBtn: CSSProperties = { fontSize: 16, padding: "10px 18px" };
const greyBtn: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 8,
  font: "inherit",
  fontSize: 16,
  fontWeight: 700,
  whiteSpace: "nowrap",
  color: "var(--fg)",
  background: "rgb(var(--fg-rgb) / .09)",
  border: 0,
  borderRadius: 999,
  padding: "10px 18px",
  cursor: "pointer",
};
const field: CSSProperties = {
  width: "100%",
  font: "inherit",
  fontSize: 16,
  color: "var(--field-fg)",
  background: "var(--field-bg)",
  border: "1px solid rgb(var(--fg-rgb) / .2)",
  borderRadius: 12,
  padding: "10px 12px",
};
const label: CSSProperties = { display: "grid", gap: 6, fontSize: 15, fontWeight: 600 };

/** Is the signed-in person looking at their own profile? */
export function useIsMe(id: string) {
  const { user } = usePrefs();
  return user?.id === id;
}

/** Follow, Message and "⋯" on someone else's profile; Edit profile on your own. */
export function ProfileActions({ person }: { person: ProfilePerson }) {
  const me = useIsMe(person.id);
  const [editing, setEditing] = useState(false);
  if (me) {
    return (
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        <button type="button" onClick={() => setEditing(true)} style={greyBtn}>
          <PencilIcon />
          Edit profile
        </button>
        {editing && <EditProfileDialog person={person} onClose={() => setEditing(false)} />}
      </div>
    );
  }
  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: 10 }}>
      <FollowButton person={person.id} name={person.name} style={bigBtn} />
      {!person.demo && <MessageButton person={{ id: person.id, name: person.name, role: person.role, country: person.country }} style={{ ...bigBtn, border: 0 }} />}
      <MoreMenu person={person} />
    </div>
  );
}

function MoreMenu({ person }: { person: ProfilePerson }) {
  const { user, openSignin } = usePrefs();
  const { iBlocked, block, unblock } = useBlock(person.id);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  const item: CSSProperties = { display: "block", width: "100%", textAlign: "left", font: "inherit", fontSize: 15, color: "var(--fg)", background: "none", border: 0, borderRadius: 10, padding: "9px 12px", cursor: "pointer" };
  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button type="button" aria-label="More options" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)} style={{ ...greyBtn, padding: "10px 14px" }}>
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
          <circle cx="5" cy="12" r="2" />
          <circle cx="12" cy="12" r="2" />
          <circle cx="19" cy="12" r="2" />
        </svg>
      </button>
      {open && (
        <div
          id={id}
          role="group"
          aria-label="More options"
          style={{ position: "absolute", zIndex: 20, right: 0, top: "calc(100% + 6px)", width: 230, padding: 6, background: "var(--glass-panel)", border: "1px solid rgb(var(--fg-rgb) / .16)", borderRadius: 14, boxShadow: "var(--shadow-pop)" }}
        >
          <button
            type="button"
            className="sw-drawer-link"
            style={item}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(window.location.href);
                setCopied(true);
              } catch {}
            }}
          >
            {copied ? "Link copied ✓" : "Copy link to profile"}
          </button>
          <button
            type="button"
            className="sw-drawer-link"
            style={{ ...item, color: "var(--accent-text)" }}
            onClick={async () => {
              if (!user) return openSignin({ title: "Sign in", cta: "Sign in", intro: "Sign in to block someone." });
              if (iBlocked) await unblock();
              else if (window.confirm(`Block ${person.name}? Neither of you will be able to message the other. They won't be told.`)) await block();
              setOpen(false);
            }}
          >
            {iBlocked ? `Unblock ${person.name}` : `Block ${person.name}`}
          </button>
        </div>
      )}
    </div>
  );
}

/** Edit name, what you do, country, bio and cover drawing. */
function EditProfileDialog({ person, onClose, focus }: { person: ProfilePerson; onClose: () => void; focus?: "bio" | "details" }) {
  const { refreshProfile } = usePrefs();
  const router = useRouter();
  const id = useId();
  const [name, setName] = useState(person.name);
  const [role, setRole] = useState(person.role ?? "");
  const [country, setCountry] = useState(person.country);
  const [bio, setBio] = useState(person.bio ?? "");
  const [cover, setCover] = useState(coverFor(person.id, person.cover).key);
  const [city, setCity] = useState(person.city ?? "");
  const [languages, setLanguages] = useState(person.languages ?? "");
  const [showConnections, setShowConnections] = useState(person.showConnections);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const target = focus === "bio" ? "textarea[name=bio]" : focus === "details" ? "input[name=city]" : "input[name=name]";
    const el = box.current?.querySelector<HTMLElement>(target);
    el?.scrollIntoView({ block: "center" });
    el?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      if (opener?.isConnected) opener.focus();
    };
  }, [onClose, focus]);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const supabase = getSupabase();
    if (!supabase) return;
    if (!name.trim()) return setError("Please enter your name.");
    setBusy(true);
    setError("");
    const base = { display_name: name.trim().slice(0, 40), role: role.trim().slice(0, 40) || null, country };
    const more = { bio: bio.trim().slice(0, 300) || null, cover };
    let { error: err } = await supabase
      .from("profiles")
      .update({ ...base, ...more, city: city.trim().slice(0, 60) || null, languages: languages.trim().slice(0, 80) || null, show_connections: showConnections })
      .eq("id", person.id);
    // Older databases: save what they have columns for.
    if (err && /city|languages|show_connections/.test(err.message)) ({ error: err } = await supabase.from("profiles").update({ ...base, ...more }).eq("id", person.id));
    let partly = false;
    if (err && /bio|cover/.test(err.message)) {
      ({ error: err } = await supabase.from("profiles").update(base).eq("id", person.id));
      partly = !err;
    }
    setBusy(false);
    if (err) return setError("Couldn't save. Please try again.");
    await refreshProfile();
    router.refresh();
    if (partly) setError("Saved your name. Bio and cover need the profiles migration first (20261018000000_profiles.sql).");
    else onClose();
  };

  return createPortal(
    <div role="presentation" onPointerDown={(e) => e.target === e.currentTarget && onClose()} style={{ position: "fixed", inset: 0, zIndex: 80, display: "grid", placeItems: "center", padding: 16, background: "rgba(0,0,0,.45)" }}>
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-t`}
        style={{ width: "min(620px, 100%)", maxHeight: "calc(100vh - 32px)", overflowY: "auto", padding: "22px clamp(16px,4vw,28px)", background: "var(--surface)", border: "1px solid rgb(var(--fg-rgb) / .16)", borderRadius: 14, boxShadow: "var(--shadow-pop)" }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
          <h2 id={`${id}-t`} style={{ margin: 0, flex: 1, fontFamily: HEADER_SERIF, fontWeight: 400, fontSize: 34 }}>
            Edit profile
          </h2>
          <button type="button" aria-label="Close" onClick={onClose} style={{ ...greyBtn, width: 40, height: 40, padding: 0, justifyContent: "center" }}>
            ×
          </button>
        </div>
        <form onSubmit={save} style={{ display: "grid", gap: 16 }}>
          <fieldset style={{ border: 0, margin: 0, padding: 0 }}>
            <legend style={{ fontSize: 15, fontWeight: 600, marginBottom: 8 }}>Cover drawing</legend>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(104px,1fr))", gap: 8 }}>
              {COVERS.map((c) => (
                <label key={c.key} title={c.title} style={{ position: "relative", display: "block", cursor: "pointer", borderRadius: 12, overflow: "hidden", outline: cover === c.key ? "3px solid var(--accent)" : "1px solid rgb(var(--fg-rgb) / .2)", outlineOffset: cover === c.key ? 1 : 0 }}>
                  <input type="radio" name="cover" value={c.key} checked={cover === c.key} onChange={() => setCover(c.key)} className="sr-only" />
                  <span style={{ display: "block", height: 64, color: "var(--fg)" }}>
                    <Drawing {...coverScene(c.key)} label={c.title} fit="slice" />
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <label style={label}>
            Name
            <input name="name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} style={field} />
          </label>
          <label style={label}>
            What you do <span style={{ fontWeight: 400, color: "var(--fg3)" }}>(e.g. nurse, student, chef)</span>
            <input value={role} maxLength={40} onChange={(e) => setRole(e.target.value)} style={field} />
          </label>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 12 }}>
            <label style={label}>
              Where you&apos;re from
              <CountrySelect value={country} onChange={setCountry} style={field} />
            </label>
            <label style={label}>
              City you live in
              <input name="city" value={city} maxLength={60} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Kowloon" style={field} />
            </label>
          </div>
          <label style={label}>
            Languages you speak
            <input value={languages} maxLength={80} onChange={(e) => setLanguages(e.target.value)} placeholder="e.g. Cantonese, English" style={field} />
          </label>
          <label style={label}>
            Bio <span style={{ fontWeight: 400, color: "var(--fg3)" }}>{`${bio.length}/300`}</span>
            <textarea name="bio" value={bio} maxLength={300} rows={3} onChange={(e) => setBio(e.target.value)} placeholder="A line about you and what you know from experience." style={{ ...field, resize: "vertical" }} />
          </label>
          <label style={{ display: "flex", alignItems: "flex-start", gap: 10, fontSize: 15 }}>
            <input type="checkbox" checked={showConnections} onChange={(e) => setShowConnections(e.target.checked)} style={{ width: 18, height: 18, marginTop: 2, accentColor: "var(--accent)" }} />
            <span>
              <strong>Show who follows me and who I follow</strong>
              <span style={{ display: "block", fontSize: 13, color: "var(--fg3)" }}>Turn off to keep both lists to yourself. The numbers still show.</span>
            </span>
          </label>
          {error && (
            <p role="alert" style={{ margin: 0, fontSize: 14, color: "var(--accent-text)" }}>
              {error}
            </p>
          )}
          <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
            <button type="button" onClick={onClose} style={greyBtn}>
              Cancel
            </button>
            <button type="submit" disabled={busy} className="hv-accent-bg" style={{ ...greyBtn, color: "var(--on-accent)", background: "var(--accent)" }}>
              {busy ? "Saving…" : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}

type Suggestion = { id: string; display_name: string; role: string | null; country: string | null; shared: number };

/** On your own profile: people who answered the same questions, to follow (like Facebook's "People you may know"). */
export function PeopleYouMayKnow({ owner }: { owner: string }) {
  const me = useIsMe(owner);
  const follows = useFollows();
  const [list, setList] = useState<Suggestion[] | null>(null);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!me) return;
    let live = true;
    getSupabase()
      ?.rpc("people_you_may_know", { p_limit: 10 })
      .then(({ data, error }) => live && setList(error ? [] : ((data ?? []) as Suggestion[])));
    return () => {
      live = false;
    };
  }, [me]);
  const shown = (list ?? []).filter((p) => !hidden.has(p.id));
  if (!me || !shown.length) return null;
  return (
    <section aria-labelledby="pymk-title" className="sw-card" style={{ borderRadius: 12, padding: "16px 16px 18px", marginBottom: 18 }}>
      <h2 id="pymk-title" style={{ margin: "0 0 12px", fontSize: 19, fontWeight: 700 }}>
        People you may know
      </h2>
      <ul className="sw-chips" style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", gap: 10, overflowX: "auto" }}>
        {shown.map((p) => (
          <li key={p.id} style={{ position: "relative", flex: "none", width: 168, borderRadius: 16, border: "1px solid rgb(var(--fg-rgb) / .14)", background: "rgb(var(--fg-rgb) / .03)", padding: "16px 12px 12px", textAlign: "center", display: "grid", gap: 6, justifyItems: "center" }}>
            <button
              type="button"
              aria-label={`Hide ${p.display_name}`}
              onClick={() => setHidden((h) => new Set(h).add(p.id))}
              style={{ position: "absolute", top: 6, right: 6, width: 26, height: 26, padding: 0, border: 0, borderRadius: "50%", font: "inherit", fontSize: 16, color: "var(--fg2)", background: "rgb(var(--fg-rgb) / .08)", cursor: "pointer" }}
            >
              ×
            </button>
            <Link href={`/people/${p.id}`} style={{ display: "grid", gap: 6, justifyItems: "center", color: "var(--fg)" }}>
              <Avatar name={p.display_name} id={p.id} size={72} />
              <strong style={{ fontSize: 15, maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.display_name}</strong>
            </Link>
            <span style={{ fontSize: 13, color: "var(--fg3)", minHeight: 18 }}>
              {p.shared > 0 ? `${p.shared} ${p.shared === 1 ? "question" : "questions"} in common` : [p.role, countryName(p.country)].filter(Boolean).join(" · ") || "Answering lately"}
            </span>
            <button
              type="button"
              onClick={() => follows.togglePerson(p.id, p.display_name)}
              style={{ width: "100%", font: "inherit", fontSize: 14, fontWeight: 700, color: follows.people.has(p.id) ? "var(--fg)" : "var(--accent-text)", background: follows.people.has(p.id) ? "rgb(var(--fg-rgb) / .08)" : "rgb(var(--accent-rgb) / .14)", border: 0, borderRadius: 10, padding: "8px 0", cursor: "pointer" }}
            >
              {follows.people.has(p.id) ? "Following ✓" : "+ Follow"}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function PencilIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 20h9M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

/** The big photo on a profile; on your own, with a camera button to change it. */
export function ProfilePhoto({ person, size }: { person: ProfilePerson; size: number }) {
  const me = useIsMe(person.id);
  return me ? <PhotoButton userId={person.id} name={person.name} size={size} /> : <Avatar name={person.name} id={person.id} size={size} />;
}

/** "Edit cover" on your own cover. */
export function EditCoverButton({ person }: { person: ProfilePerson }) {
  const me = useIsMe(person.id);
  const [editing, setEditing] = useState(false);
  if (!me) return null;
  return (
    <>
      <button type="button" onClick={() => setEditing(true)} style={{ ...greyBtn, position: "absolute", right: 14, bottom: 14, background: "var(--surface)", boxShadow: "0 4px 14px rgba(0,0,0,.25)", fontSize: 15, padding: "8px 14px" }}>
        <PencilIcon />
        Edit cover
      </button>
      {editing && <EditProfileDialog person={person} onClose={() => setEditing(false)} />}
    </>
  );
}

/** A small "Add bio" / "Edit details" button for your own Intro card (opens Edit profile at that part). */
export function IntroEditButton({ person, focus, children }: { person: ProfilePerson; focus: "bio" | "details"; children: ReactNode }) {
  const me = useIsMe(person.id);
  const [open, setOpen] = useState(false);
  if (!me) return null;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} style={{ ...greyBtn, width: "100%", justifyContent: "center", fontSize: 15, padding: "9px 14px", borderRadius: 8, marginTop: 12 }}>
        {children}
      </button>
      {open && <EditProfileDialog person={person} focus={focus} onClose={() => setOpen(false)} />}
    </>
  );
}
