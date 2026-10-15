"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import { Avatar, FollowButton } from "@/components/explore/panels";
import { countryName } from "@/data/countries";
import { getSupabase } from "@/lib/supabase/client";
import { useAvatar } from "@/lib/avatars";

type Person = { id: string; display_name: string; role: string | null; country: string | null; followed_at: string };

/**
 * Followers or Following as a grid of people, like Facebook's friends list.
 * Loaded in the browser, so you always see your own lists even when you keep
 * them private.
 */
export function Connections({ owner, ownerName, which, hidden }: { owner: string; ownerName: string; which: "followers" | "following"; hidden: boolean }) {
  const { user } = usePrefs();
  const [list, setList] = useState<Person[] | null>(null);
  const [error, setError] = useState(false);
  const [q, setQ] = useState("");
  const me = user?.id === owner;

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return;
    let live = true;
    supabase.rpc(which === "followers" ? "person_followers" : "person_following", { p_user: owner, p_limit: 200 }).then(({ data, error: err }) => {
      if (!live) return;
      if (err) setError(true);
      else setList((data ?? []) as Person[]);
    });
    return () => {
      live = false;
    };
  }, [owner, which, user?.id]);

  const title = which === "followers" ? "Followers" : "Following";
  const term = q.trim().toLowerCase();
  const shown = (list ?? []).filter((p) => !term || p.display_name.toLowerCase().includes(term));

  let body;
  if (error) body = <p style={{ margin: 0, color: "var(--fg2)" }}>Lists aren&apos;t switched on yet (the connections migration hasn&apos;t been run).</p>;
  else if (hidden && !me) body = <p style={{ margin: 0, color: "var(--fg2)" }}>{`${ownerName} keeps this list private.`}</p>;
  else if (list === null) body = <p style={{ margin: 0, color: "var(--fg3)" }}>Loading…</p>;
  else if (!list.length)
    body = (
      <p style={{ margin: 0, color: "var(--fg2)" }}>
        {which === "followers" ? (me ? "No one follows you yet. Answer a few topics and people will find you." : `No one follows ${ownerName} yet.`) : me ? "You don't follow anyone yet." : `${ownerName} doesn't follow anyone yet.`}
      </p>
    );
  else
    body = (
      <ul className="sw-people-grid">
        {shown.map((p) => (
          <li key={p.id} className="sw-person-card">
            <Link href={`/people/${p.id}`} style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0, flex: 1, color: "var(--fg)" }}>
              <Avatar name={p.display_name} id={p.id} size={60} />
              <span style={{ display: "grid", minWidth: 0 }}>
                <strong style={{ fontSize: 16, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.display_name}</strong>
                <span style={{ fontSize: 13, color: "var(--fg3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {[p.role, countryName(p.country)].filter(Boolean).join(" · ") || "Sunward member"}
                </span>
              </span>
            </Link>
            {p.id !== user?.id && <FollowButton person={p.id} name={p.display_name} style={{ fontSize: 14, padding: "6px 14px" }} />}
          </li>
        ))}
        {!shown.length && <li style={{ color: "var(--fg3)" }}>No one by that name.</li>}
      </ul>
    );

  return (
    <section aria-labelledby={`${which}-title`} className="sw-card" style={{ borderRadius: 12, padding: "18px 20px" }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12, marginBottom: 16 }}>
        <h2 id={`${which}-title`} style={{ margin: 0, flex: 1, fontSize: 22, fontWeight: 700 }}>
          {title}
          {list && list.length > 0 && <span style={{ marginLeft: 8, fontSize: 16, fontWeight: 500, color: "var(--fg3)" }}>{list.length}</span>}
        </h2>
        {list && list.length > 6 && (
          <label style={{ position: "relative" }}>
            <span className="sr-only">{`Search ${title.toLowerCase()}`}</span>
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" style={{ font: "inherit", fontSize: 15, color: "var(--fg)", background: "rgb(var(--fg-rgb) / .06)", border: 0, borderRadius: 999, padding: "8px 14px", width: 220 }} />
          </label>
        )}
        {me && hidden && <span style={{ fontSize: 13, color: "var(--fg3)" }}>Only you can see this list.</span>}
      </div>
      {body}
    </section>
  );
}

/** A small box of followers for the side column (like Facebook's "Friends" box), with "See all". */
export function ConnectionsPreview({ owner, which, total, hidden }: { owner: string; which: "followers" | "following"; total: number | null; hidden: boolean }) {
  const { user } = usePrefs();
  const [list, setList] = useState<Person[] | null>(null);
  const me = user?.id === owner;
  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return;
    let live = true;
    supabase.rpc(which === "followers" ? "person_followers" : "person_following", { p_user: owner, p_limit: 9 }).then(({ data }) => live && setList((data ?? []) as Person[]));
    return () => {
      live = false;
    };
  }, [owner, which, user?.id]);
  const title = which === "followers" ? "Followers" : "Following";
  if ((hidden && !me) || !list?.length) return null;
  return (
    <section aria-labelledby={`${which}-preview`} className="sw-card" style={{ borderRadius: 12, padding: "16px 18px" }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 2 }}>
        <h2 id={`${which}-preview`} style={{ margin: 0, flex: 1, fontSize: 20, fontWeight: 700 }}>
          {title}
        </h2>
        <Link href={`?tab=${which}`} style={{ fontSize: 15 }}>
          See all
        </Link>
      </div>
      {total !== null && <p style={{ margin: "0 0 12px", fontSize: 14, color: "var(--fg3)" }}>{`${total.toLocaleString("en-US")} ${which === "followers" ? (total === 1 ? "follower" : "followers") : "following"}`}</p>}
      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: "12px 10px" }}>
        {list.map((p) => (
          <li key={p.id}>
            <Link href={`/people/${p.id}`} style={{ display: "grid", gap: 6, color: "var(--fg)" }}>
              <Tile id={p.id} name={p.display_name} />
              <span style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.25, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.display_name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** A square tile: the person's photo, or their first letter. */
function Tile({ id, name }: { id: string; name: string }) {
  const photo = useAvatar(id);
  return (
    <span className="sw-tile-avatar" aria-hidden="true" style={photo ? { overflow: "hidden" } : undefined}>
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- small photo from Supabase Storage
        <img src={photo} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      ) : (
        name.slice(0, 1).toUpperCase()
      )}
    </span>
  );
}
