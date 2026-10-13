"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import { SiteHeader } from "@/components/SiteHeader";
import type { TopicListItem } from "@/data/topics/list";
import { HEADER_SERIF, container, eyebrow, sectionH2, tilde } from "@/lib/styles";

// The home page uses more of wide screens than the reading pages do.
const wide = { ...container, maxWidth: 1560, padding: "0 clamp(14px,2.4vw,32px)" };
import { AskBox, CountryNudge, ForYouFeed, Greeting, PickUp } from "./ForYou";
import { TopicFeed, type FeedTab } from "./TopicFeed";
import {
  DailyGameCard,
  FollowingCard,
  JoinCard,
  LeftNav,
  NotesCard,
  PopularTopics,
  RailCard,
  RailFooter,
  RecentSearchesCard,
  TowerCard,
  YourPartCard,
} from "./rails";

type Props = {
  /** The full-screen tower intro (server-rendered), for signed-out visitors. */
  hero: ReactNode;
  /** Everything below the feed (server-rendered). */
  footer: ReactNode;
  topics: TopicListItem[];
  tower: TopicListItem | null;
  /** The browser sent a sign-in cookie: show the dashboard while the session is checked. */
  signedInHint: boolean;
  initialTab?: FeedTab;
  initialCat?: string | null;
};

/**
 * Home: the tower intro and the public feed for visitors, or a personal
 * dashboard (greeting, "For you", your activity) once signed in. Reddit-style
 * three columns either way.
 */
export function HomeSwitch({ hero, footer, topics, tower, signedInHint, initialTab, initialCat }: Props) {
  const { user, ready } = usePrefs();
  const signedIn = ready ? !!user : signedInHint;

  const left = signedIn ? <LeftNav topics={topics} /> : <JoinCard />;
  const right = signedIn ? (
    <>
      <YourPartCard />
      <NotesCard />
      {tower && <TowerCard t={tower} />}
      <div className="sw-narrow-only">
        <FollowingCard />
      </div>
      <RecentSearchesCard />
      <PopularTopics topics={topics} />
      <DailyGameCard />
      <RailFooter />
    </>
  ) : (
    <>
      <div className="sw-narrow-only">
        <JoinCard />
      </div>
      <PopularTopics topics={topics} />
      <DailyGameCard />
      <RailCard label="What is Sunward?">
        <p style={{ margin: 0, fontSize: 16, color: "var(--fg2)" }}>
          Students, grandparents, farmers and professors answer the same question. Every answer joins a side, and the part all sides
          agree on becomes the hard truth.
        </p>
        <Link href="/about" style={{ display: "inline-block", marginTop: 12, fontSize: 16, fontWeight: 700 }}>
          How it works →
        </Link>
      </RailCard>
      <RailFooter />
    </>
  );

  return (
    <>
      {signedIn ? (
        <div style={wide}>
          <SiteHeader shareHref="/share" />
        </div>
      ) : (
        hero
      )}
      <div style={wide}>
        <section id="feed" aria-labelledby={signedIn ? "hello-title" : "feed-title"} style={{ padding: signedIn ? "18px 0 64px" : "40px 0 64px", scrollMarginTop: 20 }}>
          <div className="sw-3col">
            <aside className="sw-3col-left" aria-label={signedIn ? "Navigation" : "Join Sunward"}>
              {left}
            </aside>
            <div style={{ minWidth: 0 }}>
              {signedIn ? (
                <>
                  <Greeting />
                  <AskBox />
                  <CountryNudge />
                  <PickUp topics={topics} />
                </>
              ) : (
                <div style={{ marginBottom: 14 }}>
                  <p style={{ ...eyebrow, margin: "0 0 6px" }}>{"// Right now"}</p>
                  <h2 id="feed-title" style={{ ...sectionH2, fontFamily: HEADER_SERIF, fontSize: "clamp(32px,3vw,44px)" }}>
                    What people are answering <span style={tilde}>~</span>
                  </h2>
                </div>
              )}
              <TopicFeed
                key={`${signedIn ? "me" : "all"}-${initialTab ?? ""}-${initialCat ?? ""}`}
                topics={topics}
                forYou={signedIn ? <ForYouFeed topics={topics} /> : undefined}
                initialTab={initialTab}
                initialCat={initialCat}
              />
            </div>
            <aside className="sw-3col-right" aria-label={signedIn ? "You and Sunward" : "Popular on Sunward"}>
              {right}
            </aside>
          </div>
        </section>
        {footer}
      </div>
    </>
  );
}
