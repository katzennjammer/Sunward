import type { Metadata } from "next";
import { PageShell } from "@/components/PageShell";
import { SiteHeader } from "@/components/SiteHeader";
import { CompactFooter } from "@/components/SiteFooter";
import { AdminView } from "@/components/admin/AdminView";

export const metadata: Metadata = { title: "Admin · Sunward", robots: { index: false } };

export default function AdminPage() {
  return (
    <PageShell>
      <SiteHeader navBase="/" shareHref="/share" />
      <AdminView />
      <CompactFooter />
    </PageShell>
  );
}
