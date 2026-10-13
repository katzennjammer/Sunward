"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { ContributionStats } from "@/components/ContributionStats";
import { usePrefs } from "@/components/PrefsProvider";
import { useTopics } from "@/components/TopicsProvider";
import { ArrowUpRight } from "@/components/icons";
import { categoryHref, topicHref } from "@/data/content";
import { timeAgo, topicStatLine, type TopicListItem } from "@/data/topics/list";
import { useFollows } from "@/lib/follows";
import { useContribution, useIsAdmin, useSearchHistory } from "@/lib/me";
import { NOTE_COLUMNS, NOTE_COLUMNS_OLD, describe, noteHref, type Note } from "@/lib/notifications";
import { getSupabase } from "@/lib/supabase/client";
import { HEADER_SERIF } from "@/lib/styles";

/*
 * The columns beside the home feed (Reddit-style): a Join card or your
 * navigation on the left, and popular topics, your activity and site links on
 * the right.
 */

/* eslint-disable @next/next/no-img-element -- small decorative paintings at fixed sizes */

const fmt = (n: number) => n.toLocaleString("en-US");
const card: CSSProperties = { borderRadius: 18, padding: "16px 18px" };
const railLabel: CSSProperties = { margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: ".12em", textTransform: "uppercase", color: "var(--fg3)" };
const small: CSSProperties = { fontSize: 14, color: "var(--fg3)" };
const rowLink: CSSProperties = { display: "flex", alignItems: "center", gap: 10, padding: "6px 8px", margin: "0 -8px", borderRadius: 10, color: "var(--fg)" };

export function RailCard({ label, action, children, style }: { label: string; action?: ReactNode; children: ReactNode; style?: CSSProperties }) {
  return (
    <section className="liquid-glass" style={{ ...card, ...style }} aria-label={label}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, marginBottom: 12 }}>
        <h2 style={railLabel}>{label}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function GoogleIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.8 6.1C12.3 13.6 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4 7.1-10 7.1-17.5z" />
      <path fill="#FBBC05" d="M10.4 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.3.8-4.7l-7.8-6.1C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.8l7.8-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.3 0-11.7-4.1-13.6-9.8l-7.8 6.1C6.6 42.6 14.6 48 24 48z" />
    </svg>
  );
}

const joinBtn: CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 10,
  width: "100%",
  font: "inherit",
  fontSize: 15,
  fontWeight: 600,
  whiteSpace: "nowrap",
  color: "var(--fg)",
  background: "rgb(var(--fg-rgb) / .04)",
  border: "1px solid rgb(var(--fg-rgb) / .22)",
  borderRadius: 999,
  padding: "11px 12px",
  cursor: "pointer",
};

/** "Join Sunward": Google or email, for signed-out visitors (left column on wide screens). */
export function JoinCard({ className }: { className?: string }) {
  const { accounts, openSignin } = usePrefs();
  const google = async () => {
    const supabase = getSupabase();
    if (!supabase) return openSignin();
    const next = window.location.pathname + window.location.search;
    await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` } });
  };
  return (
    <section className={`liquid-glass ${className ?? ""}`} aria-labelledby="join-title" style={{ ...card, padding: 0, overflow: "hidden" }}>
      <div style={{ padding: "26px 22px 20px" }}>
        <h2 id="join-title" style={{ margin: 0, fontFamily: HEADER_SERIF, fontWeight: 400, fontSize: 30, lineHeight: 1.05, textAlign: "center" }}>
          Everyone knows something. Add what you know.
        </h2>
        {accounts ? (
          <div style={{ display: "grid", gap: 10, marginTop: 20 }}>
            <button type="button" onClick={google} style={joinBtn} className="hv-outline">
              <GoogleIcon />
              Continue with Google
            </button>
            <button type="button" onClick={() => openSignin()} style={joinBtn} className="hv-outline">
              <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="5" width="18" height="14" rx="2" />
                <path d="m3 7 9 6 9-6" />
              </svg>
              Continue with Email
            </button>
          </div>
        ) : (
          <p style={{ ...small, textAlign: "center", marginTop: 16 }}>Accounts open soon.</p>
        )}
        <p style={{ margin: "14px 0 0", fontSize: 13, lineHeight: 1.45, textAlign: "center", color: "var(--fg3)" }}>
          Follow topics, hear when a hard truth changes, keep your searches and see your part in each common truth. By continuing you
          agree to our <Link href="/privacy">Privacy Policy</Link>.
        </p>
      </div>
      <div aria-hidden="true" style={{ position: "relative", height: 150 }}>
        <img
          src="/assets/images/pieter-bruegel-little-tower-of-babel-rotterdam-900.jpg"
          alt=""
          loading="lazy"
          style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 30%", display: "block", opacity: 0.85 }}
        />
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, var(--glass-panel) 0%, transparent 60%)" }} />
      </div>
    </section>
  );
}

function NavItem({ href, children, active, icon }: { href: string; children: ReactNode; active?: boolean; icon: ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className="sw-drawer-link"
      style={{ ...rowLink, fontSize: 15, fontWeight: active ? 700 : 500, background: active ? "rgb(var(--fg-rgb) / .08)" : undefined }}
    >
      <span aria-hidden="true" style={{ width: 20, display: "inline-grid", placeItems: "center", color: "var(--fg2)" }}>
        {icon}
      </span>
      {children}
    </Link>
  );
}

const svg = (d: ReactNode) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {d}
  </svg>
);

/** Signed-in navigation (left column on wide screens). */
export function LeftNav({ topics }: { topics: TopicListItem[] }) {
  const { user } = usePrefs();
  const admin = useIsAdmin(user?.id);
  const follows = useFollows();
  const followed = topics.filter((t) => follows.topics.has(t.slug));
  const categories = [...new Set(topics.map((t) => t.category))];
  return (
    <nav aria-label="Your Sunward" className="liquid-glass" style={{ ...card, display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 14 }}>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 2 }}>
        <NavItem href="/" active icon={svg(<path d="M3 11 12 3l9 8v10H3z" />)}>
          Home
        </NavItem>
        <NavItem href="/topics" icon={svg(<path d="M4 6h16M4 12h16M4 18h10" />)}>
          All topics
        </NavItem>
        <NavItem href="/play" icon={svg(<circle cx="12" cy="12" r="5" />)}>
          Daily game
        </NavItem>
        <NavItem href="/account" icon={svg(<><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></>)}>
          Your account
        </NavItem>
        {user && (
          <NavItem href={`/people/${user.id}`} icon={svg(<><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="9" cy="11" r="2" /><path d="M14 10h4M14 14h4M6 16c.6-1.4 1.7-2 3-2s2.4.6 3 2" /></>)}>
            Your profile
          </NavItem>
        )}
        {user && (
          <NavItem href="/messages" icon={svg(<path d="M12 3c5 0 9 3.6 9 8.2s-4 8.2-9 8.2c-.9 0-1.8-.1-2.6-.3L4.5 21l1.2-3.9C4 15.6 3 13.5 3 11.2 3 6.6 7 3 12 3Z" />)}>
            Messages
          </NavItem>
        )}
        {admin && (
          <NavItem href="/admin" icon={svg(<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z" />)}>
            Admin
          </NavItem>
        )}
      </div>
      <div>
        <h2 style={{ ...railLabel, marginBottom: 6 }}>Following</h2>
        {followed.length ? (
          <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {followed.slice(0, 8).map((t) => (
              <li key={t.slug}>
                <Link href={topicHref(t.slug)} title={t.title} className="sw-drawer-link" style={{ ...rowLink, fontSize: 15, minWidth: 0 }}>
                  <PaintingDot t={t} size={26} />
                  <span style={{ minWidth: 0, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p style={{ ...small, margin: 0 }}>{follows.ready ? "Follow a topic to keep it here." : "Loading…"}</p>
        )}
      </div>
      <div>
        <h2 style={{ ...railLabel, marginBottom: 6 }}>Categories</h2>
        <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {categories.map((c) => (
            <li key={c}>
              <Link href={categoryHref(c)} className="sw-drawer-link" style={{ ...rowLink, justifyContent: "space-between", fontSize: 15 }}>
                {c}
                <span style={small}>{topics.filter((t) => t.category === c).length}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}

/**
 * A topic's small round icon (like a community icon). A sun, not the topic's
 * painting: the paintings are mostly portraits and read as real people posting.
 */
export function PaintingDot({ size = 36 }: { t?: Pick<TopicListItem, "img" | "pos">; size?: number }) {
  return (
    <span
      aria-hidden="true"
      style={{ flex: "none", display: "inline-grid", placeItems: "center", width: size, height: size, borderRadius: "50%", background: "rgb(255 122 77 / .16)", color: "var(--accent)", fontSize: size * 0.5 }}
    >
      ☀
    </span>
  );
}

/** The most answered and followed topics (like "Popular communities"). */
export function PopularTopics({ topics }: { topics: TopicListItem[] }) {
  const top = [...topics].sort((a, b) => b.answers + b.followers * 2 - (a.answers + a.followers * 2)).slice(0, 5);
  return (
    <RailCard label="Popular topics">
      <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {top.map((t) => (
          <li key={t.slug}>
            <Link href={topicHref(t.slug)} className="sw-drawer-link" style={rowLink}>
              <PaintingDot t={t} />
              <span style={{ minWidth: 0 }}>
                <span style={{ display: "block", fontSize: 16, lineHeight: 1.25 }}>{t.title}</span>
                <span style={{ display: "block", fontSize: 13, color: "var(--fg3)" }}>
                  {topicStatLine(t)}
                  {t.followers ? ` · ${fmt(t.followers)} following` : ""}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/topics" style={{ display: "inline-block", marginTop: 10, fontSize: 15, fontWeight: 700 }}>
        See all topics
      </Link>
    </RailCard>
  );
}

export function DailyGameCard() {
  return (
    <Link href="/play" className="liquid-glass" style={{ ...card, display: "block", color: "var(--fg)" }}>
      <span style={{ ...railLabel, display: "block" }}>Daily game</span>
      <span style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8, fontFamily: HEADER_SERIF, fontSize: 24, lineHeight: 1.1 }}>
        Spot today&apos;s hard truth <ArrowUpRight size={16} />
      </span>
    </Link>
  );
}

/** Small site links under the right column (like Reddit's footer block). */
export function RailFooter() {
  const links: [string, string][] = [
    ["/", "Home"],
    ["/topics", "All topics"],
    ["/play", "Daily game"],
    ["/about", "About"],
    ["/about#how", "How it works"],
    ["/privacy", "Privacy"],
  ];
  return (
    <div style={{ padding: "4px 6px", fontSize: 14, color: "var(--fg3)" }}>
      <p style={{ margin: 0, display: "flex", flexWrap: "wrap", gap: "6px 14px" }}>
        {links.map(([href, label]) => (
          <Link key={href} href={href} style={{ color: "var(--fg3)" }} className="hv-color">
            {label}
          </Link>
        ))}
      </p>
      <p style={{ margin: "10px 0 0" }}>© 2026 Sunward. Paintings: public domain.</p>
    </div>
  );
}

/** "Today's tower": the hottest topic, as a card (the dashboard's stand-in for the big hero). */
export function TowerCard({ t }: { t: TopicListItem }) {
  return (
    <Link href={topicHref(t.slug)} className="liquid-glass sw-ext" style={{ ...card, padding: 0, overflow: "hidden", display: "block", color: "var(--fg)" }}>
      <span aria-hidden="true" style={{ position: "relative", display: "block", height: 140 }}>
        <img
          src="/assets/images/pieter-bruegel-little-tower-of-babel-rotterdam-900.jpg"
          alt=""
          loading="lazy"
          style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "60% 25%", display: "block" }}
        />
        <span style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, transparent 30%, rgba(0,0,0,.75) 100%)" }} />
        <span style={{ position: "absolute", left: 18, bottom: 12, fontSize: 12, fontWeight: 700, letterSpacing: ".12em", textTransform: "uppercase", color: "#f7f4ee" }}>
          Today&apos;s tower
        </span>
      </span>
      <span style={{ display: "block", padding: "14px 18px 18px" }}>
        <span className="sw-post-title" style={{ display: "block", fontFamily: HEADER_SERIF, fontSize: 24, lineHeight: 1.1 }}>
          {t.title}
        </span>
        <span className="sw-clamp-2" style={{ marginTop: 6, fontSize: 15, color: "var(--fg2)" }}>
          {t.hardTruth}
        </span>
        <span style={{ display: "block", marginTop: 8, fontSize: 14, fontWeight: 600 }}>{topicStatLine(t)}</span>
      </span>
    </Link>
  );
}

/** The signed-in person's contribution, compact. */
export function YourPartCard() {
  const { user } = usePrefs();
  const c = useContribution(user?.id);
  return (
    <RailCard
      label="Your part"
      action={
        <Link href="/account#part" style={{ fontSize: 14, fontWeight: 600 }}>
          Details
        </Link>
      }
    >
      {!c ? (
        <p style={{ ...small, margin: 0 }}>Loading…</p>
      ) : c.answers === 0 ? (
        <p style={{ margin: 0, fontSize: 16, color: "var(--fg2)" }}>
          You haven&apos;t answered yet. Each answer moves a topic closer to its hard truth.{" "}
          <Link href="/share" style={{ fontWeight: 700 }}>
            Add your first →
          </Link>
        </p>
      ) : (
        <div className="sw-part-compact">
          <ContributionStats c={c} you />
        </div>
      )}
    </RailCard>
  );
}

/** The latest few notifications (the bell has them all). */
export function NotesCard() {
  const { user } = usePrefs();
  const [notes, setNotes] = useState<Note[] | null>(null);
  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase || !user) return;
    let live = true;
    const query = (cols: string) => supabase.from("notifications").select(cols).order("created_at", { ascending: false }).limit(5);
    (async () => {
      const first = await query(NOTE_COLUMNS);
      const { data } = first.error ? await query(NOTE_COLUMNS_OLD) : first;
      if (live) setNotes((data ?? []) as unknown as Note[]);
    })();
    return () => {
      live = false;
    };
  }, [user]);
  if (!notes || notes.length === 0) return null;
  return (
    <RailCard label="Latest for you">
      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 2 }}>
        {notes.map((n) => {
          const d = describe(n);
          return (
            <li key={n.id}>
              <Link href={noteHref(n)} className="sw-drawer-link" style={{ ...rowLink, display: "grid", gap: 2, alignItems: "start" }}>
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
    </RailCard>
  );
}

export function RecentSearchesCard() {
  const { user } = usePrefs();
  const history = useSearchHistory(user?.id, 5);
  if (!history.items?.length) return null;
  return (
    <RailCard
      label="Recent searches"
      action={
        <Link href="/account#history" style={{ fontSize: 14, fontWeight: 600 }}>
          All
        </Link>
      }
    >
      <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {history.items.map((h) => (
          <li key={h.id}>
            <Link href={`/search?q=${encodeURIComponent(h.query)}`} className="sw-drawer-link" style={{ ...rowLink, fontSize: 16 }}>
              {h.query}
            </Link>
          </li>
        ))}
      </ul>
    </RailCard>
  );
}

/** For signed-in phones and tablets, where the left column is hidden: following in the right column. */
export function FollowingCard({ className }: { className?: string }) {
  const topics = useTopics();
  const follows = useFollows();
  const followed = topics.filter((t) => follows.topics.has(t.slug));
  if (!follows.ready) return null;
  return (
    <RailCard label="Following" style={{}}>
      <div className={className}>
        {followed.length ? (
          <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {followed.slice(0, 8).map((t) => (
              <li key={t.slug}>
                <Link href={topicHref(t.slug)} className="sw-drawer-link" style={{ ...rowLink, fontSize: 16 }}>
                  {t.title}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p style={{ margin: 0, fontSize: 16, color: "var(--fg2)" }}>Follow a topic to get a message when its hard truth changes.</p>
        )}
      </div>
    </RailCard>
  );
}
