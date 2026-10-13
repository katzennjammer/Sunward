"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { topicHref } from "@/data/content";
import { timeAgo } from "@/data/topics/list";
import { getSupabase } from "@/lib/supabase/client";

type Note = {
  id: number;
  kind: "topic_update" | "agrees" | "request";
  topic_slug: string | null;
  answer_id: number | null;
  title: string;
  body: string | null;
  count: number;
  created_at: string;
  read_at: string | null;
};

const POLL_MS = 60_000;

/** What a notification says, in plain words. */
function describe(n: Note): { head: string; text: string } {
  if (n.kind === "agrees")
    return { head: n.count === 1 ? "Someone agrees with you" : `${n.count} people agree with you`, text: `Your answer on “${n.title}”` };
  if (n.kind === "request") return { head: "Your question is open", text: `“${n.title}” is ready for answers. You follow it now.` };
  return { head: "New hard truth", text: n.body ? `${n.title}: ${n.body}` : n.title };
}

function href(n: Note) {
  if (!n.topic_slug) return "/account";
  if (n.kind === "topic_update") return `${topicHref(n.topic_slug)}#hard-truth`;
  if (n.kind === "agrees") return `${topicHref(n.topic_slug)}#answers-title`;
  return topicHref(n.topic_slug);
}

const item: CSSProperties = { display: "grid", gap: 2, padding: "10px 12px", borderRadius: 12, color: "var(--fg)" };

/**
 * The bell in the header for signed-in people: new hard truths on topics they
 * follow or answered, people agreeing with them, and questions they asked
 * going live. Checks every minute and whenever the tab comes back.
 */
export function NotificationBell({ userId }: { userId: string }) {
  const router = useRouter();
  const [notes, setNotes] = useState<Note[]>([]);
  const [open, setOpen] = useState(false);
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const unread = notes.filter((n) => !n.read_at).length;

  const load = useCallback(async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const { data } = await supabase
      .from("notifications")
      .select("id, kind, topic_slug, answer_id, title, body, count, created_at, read_at")
      .order("created_at", { ascending: false })
      .limit(20);
    if (data) setNotes(data as Note[]);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- first load from the database after mount
    void load();
    const t = setInterval(() => document.visibilityState === "visible" && void load(), POLL_MS);
    const onVisible = () => document.visibilityState === "visible" && void load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load, userId]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const markRead = async (ids: number[]) => {
    const supabase = getSupabase();
    if (!supabase || !ids.length) return;
    const now = new Date().toISOString();
    setNotes((ns) => ns.map((n) => (ids.includes(n.id) ? { ...n, read_at: now } : n)));
    await supabase.from("notifications").update({ read_at: now }).in("id", ids);
  };

  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        aria-label={unread ? `Notifications, ${unread} new` : "Notifications"}
        onClick={() => {
          setOpen((o) => !o);
          if (!open) void load();
        }}
        className="liquid-glass"
        style={{ position: "relative", display: "inline-grid", placeItems: "center", width: 44, height: 44, borderRadius: "50%", border: 0, color: "var(--fg)", cursor: "pointer" }}
      >
        <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {unread > 0 && (
          <span
            aria-hidden="true"
            style={{
              position: "absolute",
              top: -2,
              right: -2,
              minWidth: 19,
              height: 19,
              padding: "0 5px",
              borderRadius: 999,
              background: "var(--accent)",
              color: "var(--on-accent)",
              fontSize: 11,
              fontWeight: 700,
              lineHeight: "19px",
              textAlign: "center",
            }}
          >
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      {open && (
        <div
          id={id}
          role="group"
          aria-label="Notifications"
          className="sw-bell-panel"
          style={{
            position: "absolute",
            zIndex: 45,
            right: 0,
            top: "calc(100% + 8px)",
            width: "min(360px, calc(100vw - 32px))",
            maxHeight: "min(70vh, 520px)",
            overflowY: "auto",
            padding: 8,
            background: "var(--glass-panel)",
            backdropFilter: "blur(30px)",
            WebkitBackdropFilter: "blur(30px)",
            border: "1px solid rgb(var(--fg-rgb) / .16)",
            borderRadius: 18,
            boxShadow: "0 20px 50px rgba(0,0,0,.4)",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "6px 12px 8px" }}>
            <strong style={{ fontSize: 16 }}>Notifications</strong>
            {unread > 0 && (
              <button
                type="button"
                onClick={() => markRead(notes.filter((n) => !n.read_at).map((n) => n.id))}
                style={{ font: "inherit", fontSize: 14, color: "var(--fg3)", background: "none", border: 0, padding: 0, cursor: "pointer", textDecoration: "underline", textUnderlineOffset: 3 }}
              >
                Mark all read
              </button>
            )}
          </div>
          {notes.length === 0 ? (
            <p style={{ margin: 0, padding: "8px 12px 12px", fontSize: 15, color: "var(--fg2)" }}>
              Nothing yet. Follow a topic and you&apos;ll hear here when its hard truth changes.
            </p>
          ) : (
            <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
              {notes.map((n) => {
                const d = describe(n);
                return (
                  <li key={n.id}>
                    <Link
                      href={href(n)}
                      className="sw-drawer-link"
                      onClick={(e) => {
                        e.preventDefault();
                        setOpen(false);
                        if (!n.read_at) void markRead([n.id]);
                        router.push(href(n));
                      }}
                      style={{ ...item, background: n.read_at ? undefined : "rgb(var(--fg-rgb) / .06)" }}
                    >
                      <span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 15, fontWeight: 700 }}>
                        {!n.read_at && <span aria-label="New" style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--accent)", flex: "none" }} />}
                        {d.head}
                      </span>
                      <span className="sw-clamp-2" style={{ fontSize: 14, color: "var(--fg2)" }}>
                        {d.text}
                      </span>
                      <span style={{ fontSize: 12, color: "var(--fg3)" }} suppressHydrationWarning>
                        {timeAgo(n.created_at)}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
