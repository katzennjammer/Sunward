import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import { ChatProvider } from "@/components/chat/ChatProvider";
import { InlineScript } from "@/components/InlineScript";
import { PrefsProvider } from "@/components/PrefsProvider";
import { TopicsProvider } from "@/components/TopicsProvider";
import { getTopics } from "@/lib/data";
import { THEME_SCRIPT } from "@/lib/theme-script";
import { LANG_SCRIPT } from "@/lib/lang-script";
import { Translator } from "@/components/Translator";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sunward",
};

/*
 * Fonts are loaded with the design's original Google Fonts <link> rather than
 * next/font: next/font self-hosts differently-built font files (e.g. Bodoni
 * Moda's full 400–900 axis instead of the requested 400–700), which renders
 * glyph edges measurably differently. The link reproduces the design exactly.
 * Instrument Serif (italic) is for headings, Barlow for everything else.
 */
export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Published topics for the menus, search suggestions and pickers (cached for a minute).
  const topics = (await getTopics()).map(({ slug, title, category, health }) => ({ slug, title, category, health }));
  return (
    // suppressHydrationWarning: THEME_SCRIPT sets data-theme on <html> before React hydrates.
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        {/* Runs before paint so the page never flashes the wrong theme. */}
        <InlineScript html={THEME_SCRIPT} />
        {/* Chinese chosen with the 中 toggle: mark the page and hide it until translated (no flash of English). */}
        <InlineScript html={LANG_SCRIPT} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font -- App Router root layout; intentional, see note above */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Barlow:ital,wght@0,300;0,400;0,500;0,600;0,700;1,400&family=Instrument+Serif:ital@0;1&display=swap"
        />
      </head>
      <body>
        <TopicsProvider topics={topics}>
          <PrefsProvider>
            <ChatProvider>{children}</ChatProvider>
          </PrefsProvider>
        </TopicsProvider>
        <Translator />
        <Analytics />
      </body>
    </html>
  );
}
