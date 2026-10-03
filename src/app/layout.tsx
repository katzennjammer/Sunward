import type { Metadata } from "next";
import { InlineScript } from "@/components/InlineScript";
import { PrefsProvider } from "@/components/PrefsProvider";
import { THEME_SCRIPT } from "@/lib/theme-script";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sunward",
};

/*
 * Fonts are loaded with the design's original Google Fonts <link> rather than
 * next/font: next/font self-hosts differently-built font files (e.g. Bodoni
 * Moda's full 400–900 axis instead of the requested 400–700), which renders
 * glyph edges measurably differently. The link reproduces the design exactly.
 */
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: THEME_SCRIPT sets data-theme on <html> before React hydrates.
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        {/* Runs before paint so the page never flashes the wrong theme. */}
        <InlineScript html={THEME_SCRIPT} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font -- App Router root layout; intentional, see note above */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:ital,wght@0,400;0,700;1,400&family=Bodoni+Moda:ital,opsz,wght@0,6..96,400..700;1,6..96,400..700&family=DM+Serif+Display&display=swap"
        />
      </head>
      <body>
        <PrefsProvider>{children}</PrefsProvider>
      </body>
    </html>
  );
}
