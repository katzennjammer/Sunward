"use client";

import type { ReactNode } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import { SiteHeader } from "@/components/SiteHeader";
import { topicStatLine, type TopicListItem } from "@/data/topics/list";
import { HEADER_SERIF, container, eyebrow, sectionH2, tilde } from "@/lib/styles";
import { CountryNudge, ForYouFeed, Greeting } from "./ForYou";
import { Drawing } from "@/components/art/Drawing";
import { sunScene } from "@/components/art/scenes";
import { HeroSearch } from "./HeroSearch";
import { PeopleToFollow } from "./PeopleToFollow";
import { TopicFeed, type FeedTab } from "./TopicFeed";

type Props = {
  /** The landing hero (server-rendered), for signed-out visitors. */
  hero: ReactNode;
  /** Everything below the feed (server-rendered). */
  footer: ReactNode;
  topics: TopicListItem[];
  /** The browser sent a sign-in cookie: show the dashboard while the session is checked. */
  signedInHint: boolean;
  initialTab?: FeedTab;
  initialCat?: string | null;
  /** The AI web overview is switched on (else the search box shows it as coming soon). */
  aiWeb?: boolean;
};

/**
 * Home, kept as simple as a search page. Visitors get the landing hero, then
 * what people are answering. Signed in: a small sun, a greeting and the big
 * question box, then the topics (For you, All topics, Following), laid out
 * like a news front page.
 * Messages, notifications and your profile live in the header.
 */
// The home page uses more of wide screens than other pages.
const wide = { ...container, maxWidth: 1600 };

export function HomeSwitch({ hero, footer, topics, signedInHint, initialTab, initialCat, aiWeb = false }: Props) {
  const { user, ready } = usePrefs();
  const signedIn = ready ? !!user : signedInHint;
  const stats = Object.fromEntries(topics.map((t) => [t.slug, topicStatLine(t)]));

  return (
    <>
      {signedIn ? (
        <>
          <div style={wide}>
            <SiteHeader shareHref="/share" search={false} />
          </div>
          <section className="sw-home-top" style={container} aria-labelledby="hello-title">
            <span className="sw-home-sun" aria-hidden="true">
              <Drawing {...sunScene()} animate />
            </span>
            <Greeting center />
            <HeroSearch stats={stats} center aiWeb={aiWeb} />
          </section>
        </>
      ) : (
        hero
      )}
      <div style={wide}>
        <section id="feed" aria-labelledby={signedIn ? "feed-tabs-title" : "feed-title"} className="sw-home-feed">
          <TopicFeed
            key={`${signedIn ? "me" : "all"}-${initialTab ?? ""}-${initialCat ?? ""}`}
            topics={topics}
            forYou={signedIn ? <ForYouFeed topics={topics} /> : undefined}
            initialTab={initialTab}
            initialCat={initialCat}
            middle={signedIn ? <PeopleToFollow topics={topics} /> : undefined}
            heading={
              signedIn ? (
                <>
                  <h2 id="feed-tabs-title" className="sr-only">
                    Topics
                  </h2>
                  <CountryNudge />
                </>
              ) : (
                <div style={{ marginBottom: 14 }}>
                  <p style={{ ...eyebrow, margin: "0 0 6px" }}>Right now</p>
                  <h2 id="feed-title" style={{ ...sectionH2, fontFamily: HEADER_SERIF, fontSize: "clamp(32px,3vw,44px)" }}>
                    What people are answering <span style={tilde}>~</span>
                  </h2>
                </div>
              )
            }
          />
        </section>
      </div>
      <div style={wide}>
        {footer}
      </div>
    </>
  );
}
