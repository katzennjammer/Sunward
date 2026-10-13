import type { Metadata } from "next";
import { Suspense } from "react";
import { PageShell } from "@/components/PageShell";
import { SiteHeader } from "@/components/SiteHeader";
import { MessagesView } from "@/components/chat/MessagesView";

export const metadata: Metadata = { title: "Messages · Sunward", robots: { index: false } };

export default function MessagesPage() {
  return (
    <PageShell>
      <SiteHeader navBase="/" shareHref="/share" />
      <Suspense fallback={<p style={{ padding: "64px 0", color: "var(--fg3)" }}>Loading…</p>}>
        <MessagesView />
      </Suspense>
    </PageShell>
  );
}
