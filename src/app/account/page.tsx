import type { Metadata } from "next";
import { Suspense } from "react";
import { PageShell } from "@/components/PageShell";
import { SiteHeader } from "@/components/SiteHeader";
import { CompactFooter } from "@/components/SiteFooter";
import { AccountView } from "@/components/account/AccountView";

export const metadata: Metadata = { title: "Your account · Sunward", robots: { index: false } };

export default function AccountPage() {
  return (
    <PageShell>
      <SiteHeader navBase="/" shareHref="/share" />
      <Suspense fallback={<p style={{ padding: "64px 0", color: "var(--fg3)" }}>Loading your account…</p>}>
        <AccountView />
      </Suspense>
      <CompactFooter />
    </PageShell>
  );
}
