"use client";

import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import { useTopics } from "@/components/TopicsProvider";
import { ArrowUpRight } from "@/components/icons";
import { topicHref } from "@/data/content";
import { useFollows } from "@/lib/follows";
import { useContribution, useSearchHistory } from "@/lib/me";
import { HEADER_SERIF } from "@/lib/styles";

const card: CSSProperties = { borderRadius: 22, padding: "20px 22px" };
const cardTitle: CSSProperties = { margin: 0, fontFamily: HEADER_SERIF, fontWeight: 400, fontSize: 26, lineHeight: 1.05 };
const small: CSSProperties = { fontSize: 14, color: "var(--fg3)" };
const fmt = (n: number) => n.toLocaleString("en-US");

function Card({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="liquid-glass" style={card} aria-label={title}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
        <h2 style={cardTitle}>{title}</h2>
        {action}
      </div>
      <div style={{ marginTop: 12 }}>{children}</div>
    </section>
  );
}

/**
 * The home feed's sidebar: your contribution (or why to sign up), your
 * recent searches, the topics you follow, the daily game and the story.
 */
export function HomeSidebar() {
  const { user, ready, accounts, openSignin } = usePrefs();
  const topics = useTopics();
  const follows = useFollows();
  const contribution = useContribution(user?.id);
  const history = useSearchHistory(user?.id, 5);
  const followed = topics.filter((t) => follows.topics.has(t.slug));

  return (
    <aside className="sw-feed-side" aria-label="You and Sunward">
      {ready && !user ? (
        <Card title="Join Sunward">
          <p style={{ margin: 0, fontSize: 16, color: "var(--fg2)" }}>
            Your experience counts as much as anyone&apos;s. With an account you can add your answers, follow topics, get a message
            when a hard truth changes, keep your search history and see your part in each common truth.
          </p>
          {accounts ? (
            <button
              type="button"
              onClick={() => openSignin()}
              className="hv-accent-bg"
              style={{ marginTop: 16, font: "inherit", fontSize: 16, fontWeight: 700, color: "var(--on-accent)", background: "var(--accent)", border: 0, borderRadius: 999, padding: "11px 20px", cursor: "pointer" }}
            >
              Sign in or sign up
            </button>
          ) : (
            <p style={{ ...small, margin: "12px 0 0" }}>Accounts open soon.</p>
          )}
        </Card>
      ) : user ? (
        <Card
          title="Your part"
          action={
            <Link href="/account" style={{ fontSize: 14, fontWeight: 600 }}>
              Account
            </Link>
          }
        >
          {contribution && contribution.answers > 0 ? (
            <>
              <dl style={{ margin: 0, display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px 12px" }}>
                {[
                  [contribution.answers, contribution.answers === 1 ? "answer" : "answers"],
                  [contribution.topics, contribution.topics === 1 ? "topic" : "topics"],
                  [contribution.agrees_received, contribution.agrees_received === 1 ? "person agreed" : "people agreed"],
                  [contribution.supports, "back the hard truth"],
                ].map(([n, label]) => (
                  <div key={label as string} style={{ display: "flex", flexDirection: "column-reverse", gap: 4 }}>
                    <dt style={small}>{label}</dt>
                    <dd style={{ margin: 0, fontFamily: HEADER_SERIF, fontSize: 32, lineHeight: 1 }}>{fmt(n as number)}</dd>
                  </div>
                ))}
              </dl>
              {contribution.early > 0 && (
                <p style={{ ...small, margin: "14px 0 0" }}>
                  {`${fmt(contribution.early)} of your answers were among the first 50 on their topic.`}
                </p>
              )}
            </>
          ) : (
            <p style={{ margin: 0, fontSize: 16, color: "var(--fg2)" }}>
              {contribution ? "You haven’t answered yet. Each answer moves a topic closer to its hard truth." : "Loading…"}{" "}
              {contribution && (
                <Link href="/share" style={{ fontWeight: 700 }}>
                  Add your first →
                </Link>
              )}
            </p>
          )}
        </Card>
      ) : null}

      {user && history.items && history.items.length > 0 && (
        <Card
          title="Recent searches"
          action={
            <Link href="/account#history" style={{ fontSize: 14, fontWeight: 600 }}>
              All
            </Link>
          }
        >
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 4 }}>
            {history.items.map((h) => (
              <li key={h.id}>
                <Link href={`/search?q=${encodeURIComponent(h.query)}`} className="sw-drawer-link" style={{ display: "block", padding: "6px 10px", margin: "0 -10px", borderRadius: 10, fontSize: 16, color: "var(--fg)" }}>
                  {h.query}
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {user && follows.ready && (
        <Card title="Following">
          {followed.length ? (
            <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 4 }}>
              {followed.slice(0, 8).map((t) => (
                <li key={t.slug}>
                  <Link href={topicHref(t.slug)} className="sw-drawer-link" style={{ display: "block", padding: "6px 10px", margin: "0 -10px", borderRadius: 10, fontSize: 16, color: "var(--fg)" }}>
                    {t.title}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p style={{ margin: 0, fontSize: 16, color: "var(--fg2)" }}>Follow a topic to get a message when its hard truth changes.</p>
          )}
        </Card>
      )}

      <Link href="/play" className="liquid-glass" style={{ ...card, display: "block", color: "var(--fg)" }}>
        <span style={{ ...small, display: "block" }}>Daily game</span>
        <span style={{ ...cardTitle, display: "flex", alignItems: "center", gap: 8, marginTop: 4 }}>
          Guess today&apos;s hard truth <ArrowUpRight size={16} />
        </span>
      </Link>

      <Card title="What is Sunward?">
        <p style={{ margin: 0, fontSize: 16, color: "var(--fg2)" }}>
          Students, grandparents, farmers and professors answer the same question. Every answer joins a side, and the part all sides
          agree on becomes the hard truth.
        </p>
        <Link href="/about" style={{ display: "inline-block", marginTop: 12, fontSize: 16, fontWeight: 700 }}>
          How it works →
        </Link>
      </Card>
    </aside>
  );
}
