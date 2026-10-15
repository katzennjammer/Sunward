"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import { MessageButton } from "@/components/chat/MessageButton";
import { Avatar, FollowButton } from "@/components/explore/panels";
import { countryName } from "@/data/countries";
import type { FeedPerson } from "@/data/topics/list";
import { getSupabase } from "@/lib/supabase/client";

const OPEN_MS = 350;
const CLOSE_MS = 200;
const stats = new Map<string, { followers: number; following: number }>();

/**
 * A link to someone's profile that, on hover with a mouse, shows a small
 * card with Follow, Message and View profile (like Facebook's hover card).
 * On phones a tap just opens the profile.
 */
export function PersonLink({ person, children, style, className }: { person: FeedPerson; children: ReactNode; style?: CSSProperties; className?: string }) {
  const { user } = usePrefs();
  const [open, setOpen] = useState(false);
  const [counts, setCounts] = useState(stats.get(person.id) ?? null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const me = user?.id === person.id;

  const clear = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  const enter = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    clear();
    timer.current = setTimeout(() => setOpen(true), OPEN_MS);
  };
  const leave = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    clear();
    timer.current = setTimeout(() => setOpen(false), CLOSE_MS);
  };
  useEffect(() => clear, []);

  useEffect(() => {
    if (!open || counts) return;
    getSupabase()
      ?.rpc("person_stats", { p_user: person.id })
      .then(({ data }) => {
        const r = (data as { followers: number; following: number }[] | null)?.[0];
        if (r) {
          stats.set(person.id, r);
          setCounts(r);
        }
      });
  }, [open, counts, person.id]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const sub = [person.role, countryName(person.country)].filter(Boolean).join(" · ");
  return (
    <span className={`sw-person-link${open ? " is-open" : ""}`} onPointerEnter={enter} onPointerLeave={leave}>
      <Link href={`/people/${person.id}`} className={className} style={style}>
        {children}
      </Link>
      {open && (
        <span className="sw-hovercard" role="dialog" aria-label={`${person.name}'s profile card`}>
          <span style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <Link href={`/people/${person.id}`} aria-hidden="true" tabIndex={-1}>
              <Avatar name={person.name} id={person.id} size={56} />
            </Link>
            <span style={{ display: "grid", minWidth: 0 }}>
              <Link href={`/people/${person.id}`} style={{ fontSize: 17, fontWeight: 700, color: "var(--fg)" }}>
                {person.name}
              </Link>
              {sub && <span style={{ fontSize: 13, color: "var(--fg3)" }}>{sub}</span>}
              {counts && <span style={{ fontSize: 13, color: "var(--fg3)" }}>{`${counts.followers.toLocaleString("en-US")} ${counts.followers === 1 ? "follower" : "followers"} · ${counts.following.toLocaleString("en-US")} following`}</span>}
            </span>
          </span>
          <span style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
            {!me && <FollowButton person={person.id} name={person.name} />}
            {!me && <MessageButton person={person} />}
            <Link href={`/people/${person.id}`} style={{ alignSelf: "center", fontSize: 14, fontWeight: 600, marginLeft: me ? 0 : 4 }}>
              View profile
            </Link>
          </span>
        </span>
      )}
    </span>
  );
}
