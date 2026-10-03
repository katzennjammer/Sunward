import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageShell } from "@/components/PageShell";
import { SiteHeader } from "@/components/SiteHeader";
import { CompactFooter } from "@/components/SiteFooter";
import { ClaimBadge } from "@/components/explore/claims";
import { Avatar, FollowButton, TestDataBadge } from "@/components/explore/panels";
import { TOPIC_DATA } from "@/data/topics";
import { generateAnswers, personById } from "@/data/topics/answers";
import { ANSWER_COUNTS, DEFAULT_COUNT } from "@/data/topics/types";
import { HEADER_SERIF, SERIF, borderTop18, eyebrow } from "@/lib/styles";

const fmt = (n: number) => n.toLocaleString("en-US");

/** Validates the person id and picks the test-set size their answers come from. */
async function resolve(props: PageProps<"/people/[id]">) {
  const id = Number((await props.params).id);
  if (!Number.isInteger(id) || id < 0 || id >= ANSWER_COUNTS[ANSWER_COUNTS.length - 1]) return null;
  const raw = Number((await props.searchParams).n);
  const asked = ANSWER_COUNTS.find((c) => c === raw) ?? DEFAULT_COUNT;
  // Everyone below the size answered every topic; use a size big enough to include this person.
  const size = ANSWER_COUNTS.find((c) => c >= asked && c > id)!;
  return { id, size };
}

export async function generateMetadata(props: PageProps<"/people/[id]">): Promise<Metadata> {
  const r = await resolve(props);
  return { title: r ? `${personById(r.id).name} · Sunward` : "Sunward", robots: { index: false } };
}

/** A (test) person's profile: who they are and their answer on every topic. */
export default async function PersonPage(props: PageProps<"/people/[id]">) {
  const r = await resolve(props);
  if (!r) notFound();
  const { id, size } = r;
  const person = personById(id);
  const maxAgree = Math.max(6, Math.round(size / 25));

  const rows = Object.values(TOPIC_DATA).flatMap((t) => {
    const a = generateAnswers(t, size).find((x) => x.person === id);
    return a ? [{ t, a }] : [];
  });
  const onTruth = rows.filter((x) => x.a.key0).length;
  const agrees = rows.reduce((n, x) => n + x.a.agree, 0);
  const cited = rows.filter((x) => x.a.source).length;
  const badges = [
    onTruth >= rows.length - 2 && { name: "Hard-truth finder", why: `On the hard-truth side in ${onTruth} of ${rows.length} topics` },
    cited >= 3 && { name: "Evidence bringer", why: `Cites a source in ${cited} answers` },
    rows.some((x) => x.a.agree >= maxAgree * 0.6) && { name: "Well received", why: "One of their answers is among the most agreed with" },
  ].filter(Boolean) as { name: string; why: string }[];

  return (
    <PageShell>
      <SiteHeader navBase="/" signIn="link" shareHref="/share" />
      <section aria-labelledby="person-name" style={{ padding: "56px 0 40px" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px 14px", marginBottom: 20 }}>
          <p style={{ ...eyebrow, margin: 0 }}>Profile</p>
          <TestDataBadge />
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "16px 24px" }}>
          <Avatar name={person.name} size={88} />
          <div style={{ minWidth: 0 }}>
            <h1 id="person-name" style={{ margin: 0, fontFamily: HEADER_SERIF, fontWeight: 400, fontSize: "clamp(40px,5vw,64px)", lineHeight: 1 }}>
              {person.name}
            </h1>
            <p style={{ margin: "8px 0 0", fontSize: 19, color: "var(--fg2)" }}>
              {person.role}, {person.age}
            </p>
          </div>
          <div style={{ marginLeft: "auto" }}>
            <FollowButton person={id} name={person.name} />
          </div>
        </div>
        <p style={{ margin: "18px 0 0", fontSize: 15, color: "var(--fg4)", maxWidth: 640 }}>
          A generated test person, not a real user. Following is saved on this device until accounts exist.
        </p>

        <dl style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,180px),1fr))", gap: 16, margin: "32px 0 0" }}>
          {[
            [String(rows.length), "answers, one per topic"],
            [`${onTruth} of ${rows.length}`, "topics on the hard-truth side"],
            [fmt(agrees), agrees === 1 ? "person agrees with them" : "people agree with them"],
            [String(cited), cited === 1 ? "answer cites a source" : "answers cite a source"],
          ].map(([v, l]) => (
            <div key={l} style={{ padding: "16px 18px", border: "1px solid rgb(var(--fg-rgb) / .18)", borderRadius: 18 }}>
              <dd style={{ margin: 0, fontFamily: SERIF, fontSize: 36, lineHeight: 1, color: "var(--accent-text)" }}>{v}</dd>
              <dt style={{ marginTop: 6, fontSize: 15, color: "var(--fg3)" }}>{l}</dt>
            </div>
          ))}
        </dl>

        {badges.length > 0 && (
          <ul aria-label="Badges" style={{ listStyle: "none", margin: "20px 0 0", padding: 0, display: "flex", flexWrap: "wrap", gap: 10 }}>
            {badges.map((b) => (
              <li
                key={b.name}
                title={b.why}
                style={{ fontSize: 15, padding: "7px 14px", borderRadius: 999, border: "1px solid rgb(255 122 77 / .6)", background: "rgb(255 122 77 / .08)" }}
              >
                <span aria-hidden="true">☀ </span>
                <strong>{b.name}</strong> <span style={{ color: "var(--fg3)" }}>· {b.why}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="person-answers" style={{ padding: "8px 0 100px", borderTop: borderTop18 }}>
        <h2 id="person-answers" style={{ ...eyebrow, margin: "32px 0 8px" }}>
          {`${person.name}'s answers`}
        </h2>
        <ol style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {rows.map(({ t, a }) => {
            const g = t.groups[a.group];
            return (
              <li key={t.slug} style={{ borderTop: "1px solid rgb(var(--fg-rgb) / .18)", padding: "22px 0" }}>
                <Link href={`/topic/${t.slug}?group=${a.group}#sides-title`} className="hv-color" style={{ fontSize: 22, color: "var(--fg)" }}>
                  {t.title}
                </Link>
                <blockquote style={{ margin: "8px 0 0", fontSize: 18, lineHeight: 1.5, color: "var(--fg2)" }}>“{a.text}”</blockquote>
                <p style={{ margin: "10px 0 0", display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px 12px", fontSize: 15, color: "var(--fg3)" }}>
                  <span>
                    In <strong style={{ color: "var(--fg2)" }}>{g.name}</strong>
                  </span>
                  <ClaimBadge kind={g.claim} style={{ fontSize: 11, padding: "3px 8px" }} />
                  <span>{a.key0 ? `☀ On the hard-truth side (${t.key0.word})` : "Not on the hard-truth side"}</span>
                  <span>· {fmt(a.agree)} {a.agree === 1 ? "person agrees" : "agree"}</span>
                  {a.source && <span>· cites {a.source}</span>}
                </p>
              </li>
            );
          })}
        </ol>
      </section>
      <CompactFooter />
    </PageShell>
  );
}
