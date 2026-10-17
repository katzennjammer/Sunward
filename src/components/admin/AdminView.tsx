"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import { topicHref } from "@/data/content";
import { timeAgo } from "@/data/topics/list";
import { firstSentence, plain } from "@/data/topics/stats";
import { CLAIM_LABELS, type ClaimKind, type TopicContent, type TopicGroup, type TopicSource, type TopicStatus } from "@/data/topics/types";
import { useIsAdmin } from "@/lib/me";
import { answerHref } from "@/lib/notifications";
import { countryName } from "@/data/countries";
import { getSupabase } from "@/lib/supabase/client";
import { HEADER_SERIF, eyebrow, sectionH2, tilde } from "@/lib/styles";

/**
 * Admin page: turn asked questions into topics, edit topics (a changed hard
 * truth notifies followers and everyone who answered), and handle reports.
 * Everything here is also enforced by the database: only admins
 * (profiles.is_admin) can write topics, updates and report decisions.
 */

type Tab = "questions" | "topics" | "reports" | "countries";

type Request = { id: number; title: string; details: string | null; status: string; created_at: string; profiles: { display_name: string } | null };
type TopicRow = { slug: string; title: string; category: string; health: boolean; status: TopicStatus; content: TopicContent; updated_at: string };
type Report = {
  id: number;
  reason: string;
  created_at: string;
  answer_id: number;
  answers: { id: number; topic_slug: string; topic_title: string; viewpoint: string; explanation: string; hidden: boolean; user_id: string } | null;
  reply_id?: number | null;
  replies?: { id: number; body: string; user_id: string; hidden: boolean } | null;
};

const card: CSSProperties = { borderRadius: 14, padding: "clamp(18px,3vw,26px)" };
const label: CSSProperties = { display: "grid", gap: 6, fontSize: 15, fontWeight: 700 };
const input: CSSProperties = {
  font: "inherit",
  fontSize: 16,
  fontWeight: 400,
  color: "var(--field-fg)",
  background: "var(--field-bg)",
  border: "1px solid rgb(var(--fg-rgb) / .2)",
  borderRadius: 12,
  padding: "10px 12px",
  width: "100%",
};
const btn: CSSProperties = {
  font: "inherit",
  fontSize: 15,
  fontWeight: 700,
  color: "var(--on-accent)",
  background: "var(--accent)",
  border: 0,
  borderRadius: 999,
  padding: "9px 18px",
  cursor: "pointer",
};
const ghost: CSSProperties = { ...btn, color: "var(--fg)", background: "transparent", border: "1px solid rgb(var(--fg-rgb) / .35)" };
const note: CSSProperties = { margin: 0, fontSize: 14, fontWeight: 400, color: "var(--fg3)" };

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");

const emptySide = (): TopicGroup => ({ name: "", claim: "popular", claimNote: "", summary: "", keywords: [] });
const emptyContent = (): TopicContent => ({
  hardTruth: { text: "", claim: "hard-truth", note: "" },
  key0: { word: "", idea: "", match: "" },
  key1: { word: "" },
  disagreement: "",
  sides: [emptySide(), emptySide()],
  sources: [],
});

export function AdminView() {
  const { user, ready, openSignin } = usePrefs();
  const admin = useIsAdmin(user?.id);
  const [tab, setTab] = useState<Tab>("questions");
  const [editing, setEditing] = useState<{ topic: TopicRow | null; fromRequest?: Request } | null>(null);

  if (!ready || (user && admin === null)) return <p style={{ padding: "64px 0", color: "var(--fg3)" }}>Loading…</p>;
  if (!user)
    return (
      <Gate>
        <button type="button" style={btn} onClick={() => openSignin()}>
          Sign in
        </button>
      </Gate>
    );
  if (!admin)
    return (
      <Gate>
        <p style={{ margin: 0, fontSize: 18, color: "var(--fg2)" }}>This page is for Sunward&apos;s editors. Your account isn&apos;t an editor.</p>
      </Gate>
    );

  return (
    <section aria-labelledby="admin-title" style={{ padding: "56px 0 100px" }}>
      <p style={{ ...eyebrow, margin: "0 0 14px" }}>Editors</p>
      <h1 id="admin-title" style={sectionH2}>
        Admin <span style={tilde}>~</span>
      </h1>

      {editing ? (
        <TopicEditor
          key={editing.topic?.slug ?? `new-${editing.fromRequest?.id ?? ""}`}
          topic={editing.topic}
          fromRequest={editing.fromRequest}
          onDone={() => {
            setEditing(null);
            setTab(editing.fromRequest ? "questions" : "topics");
          }}
        />
      ) : (
        <>
          <div role="tablist" aria-label="Admin sections" className="sw-card" style={{ display: "inline-flex", flexWrap: "wrap", gap: 2, padding: 4, borderRadius: 999, marginTop: 28 }}>
            {(
              [
                ["questions", "Asked questions"],
                ["topics", "Topics"],
                ["reports", "Reports"],
                ["countries", "Countries"],
              ] as const
            ).map(([id, text]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                style={{
                  font: "inherit",
                  fontSize: 15,
                  fontWeight: 600,
                  border: 0,
                  borderRadius: 999,
                  padding: "8px 16px",
                  cursor: "pointer",
                  color: tab === id ? "var(--bg)" : "var(--fg)",
                  background: tab === id ? "var(--fg)" : "transparent",
                }}
              >
                {text}
              </button>
            ))}
          </div>
          <div role="tabpanel" style={{ marginTop: 24 }}>
            {tab === "questions" && <Questions onCreate={(r) => setEditing({ topic: null, fromRequest: r })} />}
            {tab === "topics" && <Topics onEdit={(t) => setEditing({ topic: t })} />}
            {tab === "reports" && (
              <>
                <Reports />
                <MessageReports />
              </>
            )}
            {tab === "countries" && <Countries />}
          </div>
        </>
      )}
    </section>
  );
}

function Gate({ children }: { children: ReactNode }) {
  return (
    <section style={{ padding: "64px 0 100px" }}>
      <h1 style={sectionH2}>
        Admin <span style={tilde}>~</span>
      </h1>
      <div style={{ marginTop: 24 }}>{children}</div>
    </section>
  );
}

function ErrorText({ msg }: { msg: string }) {
  return msg ? (
    <p role="alert" style={{ margin: "10px 0 0", color: "var(--error-text)", fontWeight: 600 }}>
      {msg}
    </p>
  ) : null;
}

/* ------------------------------------------------------------ questions */

function Questions({ onCreate }: { onCreate: (r: Request) => void }) {
  const [list, setList] = useState<Request[] | null>(null);
  const [msg, setMsg] = useState("");
  const load = useCallback(async () => {
    const { data, error } = await getSupabase()!
      .from("topic_requests")
      .select("id, title, details, status, created_at, profiles(display_name)")
      .eq("status", "new")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) setMsg(error.message);
    else setList(data as unknown as Request[]);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load from the database after mount
    void load();
  }, [load]);

  const decline = async (r: Request) => {
    if (!window.confirm(`Decline “${r.title}”? The person sees it as “Not added”.`)) return;
    const { error } = await getSupabase()!.from("topic_requests").update({ status: "declined", updated_at: new Date().toISOString() }).eq("id", r.id);
    if (error) setMsg(error.message);
    else void load();
  };

  if (!list) return <p style={{ color: "var(--fg3)" }}>{msg || "Loading…"}</p>;
  return (
    <>
      <ErrorText msg={msg} />
      {list.length === 0 ? (
        <p style={{ fontSize: 18, color: "var(--fg2)" }}>No new questions.</p>
      ) : (
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 12 }}>
          {list.map((r) => (
            <li key={r.id} className="sw-card" style={card}>
              <p style={{ ...note, marginBottom: 6 }} suppressHydrationWarning>
                {`${r.profiles?.display_name ?? "Someone"} · ${timeAgo(r.created_at)}`}
              </p>
              <p style={{ margin: 0, fontFamily: HEADER_SERIF, fontSize: 26, lineHeight: 1.1 }}>{r.title}</p>
              {r.details && <p style={{ margin: "8px 0 0", fontSize: 16, color: "var(--fg2)" }}>{r.details}</p>}
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 14 }}>
                <button type="button" style={btn} onClick={() => onCreate(r)}>
                  Make it a topic
                </button>
                <button type="button" style={ghost} onClick={() => decline(r)}>
                  Decline
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/* --------------------------------------------------------------- topics */

function Topics({ onEdit }: { onEdit: (t: TopicRow | null) => void }) {
  const [list, setList] = useState<TopicRow[] | null>(null);
  const [summarising, setSummarising] = useState<string | null>(null);
  const [bulk, setBulk] = useState("");
  const [msg, setMsg] = useState("");
  useEffect(() => {
    getSupabase()!
      .from("topics")
      .select("slug, title, category, health, status, content, updated_at")
      .order("updated_at", { ascending: false })
      .then(({ data, error }) => {
        if (error) setMsg(error.message);
        else setList(data as TopicRow[]);
      });
  }, []);
  // Write and save AI summaries for every published topic, one topic at a time.
  const summariseAll = async () => {
    if (!list || !window.confirm("Write AI summaries for every published topic and show them right away? You can still edit any of them after.")) return;
    const supabase = getSupabase()!;
    let done = 0;
    let saved = 0;
    for (const t of list.filter((x) => x.status === "published")) {
      setBulk(`Summarising ${++done} of ${list.filter((x) => x.status === "published").length}: ${t.title}…`);
      const res = await fetch("/api/admin/summarize", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ slug: t.slug }) });
      const json = (await res.json().catch(() => ({}))) as { error?: string; model?: string; summaries?: { side: number; summary: string; answers: number }[] };
      if (!res.ok) {
        setBulk(json.error ?? "Couldn't write summaries.");
        return;
      }
      const rows = (json.summaries ?? [])
        .filter((x) => x.answers > 0 && x.summary.trim())
        .map((x) => ({ topic_slug: t.slug, side: x.side, summary: x.summary.trim().slice(0, 600), answers_used: x.answers, model: json.model ?? null, updated_at: new Date().toISOString() }));
      if (rows.length) {
        const { error } = await supabase.from("side_summaries").upsert(rows, { onConflict: "topic_slug,side" });
        if (error) return setBulk(summaryError(error.message));
        saved += rows.length;
      }
    }
    setBulk(saved ? `Done: ${saved} summaries (each topic's “In short” and its sides) written and showing. Sides with no answers yet are skipped.` : "No side has answers yet, so there was nothing to summarise.");
  };

  if (!list) return <p style={{ color: "var(--fg3)" }}>{msg || "Loading…"}</p>;
  return (
    <>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
        <button type="button" style={btn} onClick={() => onEdit(null)}>
          New topic
        </button>
        <button type="button" style={ghost} onClick={summariseAll} disabled={!!bulk && bulk.startsWith("Summarising")}>
          ✦ Write AI summaries for every topic
        </button>
      </div>
      {bulk && (
        <p role="status" style={{ ...note, marginTop: 10, color: "var(--fg2)" }}>
          {bulk}
        </p>
      )}
      <ul style={{ listStyle: "none", margin: "18px 0 0", padding: 0 }}>
        {list.map((t) => (
          <li key={t.slug} style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "6px 16px", padding: "14px 0", borderTop: "1px solid rgb(var(--fg-rgb) / .15)" }}>
            <span style={{ minWidth: 0 }}>
              <span style={{ fontSize: 19 }}>{t.title}</span>
              <span style={{ ...note, display: "block" }} suppressHydrationWarning>
                {`${t.category} · ${t.status} · ${t.content.sides.length} sides · edited ${timeAgo(t.updated_at)}`}
              </span>
              {(() => {
                const bare = t.content.sides.filter((x) => x.claim === "hard-truth" && !x.sources?.length).length;
                return bare ? <span style={{ ...note, display: "block", color: "var(--accent-text)" }}>{`${bare} “Backed by evidence” ${bare === 1 ? "side has" : "sides have"} no source linked yet`}</span> : null;
              })()}
            </span>
            <span style={{ display: "flex", gap: 14, fontSize: 15 }}>
              {t.status === "published" && <Link href={topicHref(t.slug)}>View</Link>}
              {t.status === "published" && (
                <button type="button" onClick={() => setSummarising(summarising === t.slug ? null : t.slug)} aria-expanded={summarising === t.slug} style={{ ...ghost, padding: "6px 14px" }}>
                  ✦ AI summaries
                </button>
              )}
              <button type="button" onClick={() => onEdit(t)} style={{ ...ghost, padding: "6px 14px" }}>
                Edit
              </button>
            </span>
            {summarising === t.slug && <Summaries topic={t} />}
          </li>
        ))}
      </ul>
    </>
  );
}

type Draft = { side: number; summary: string; answers: number; saved: boolean };

/** Side -1 is the whole topic's "In short"; it comes first. */
const IN_SHORT = -1;
const bySide = (a: Draft, b: Draft) => a.side - b.side;
const summaryError = (m: string) =>
  /side_summaries_side_check/.test(m) ? "Run the In short SQL (supabase/editor/in_short.sql) in Supabase first, then try again." : m;

/**
 * AI summaries of each side: the AI drafts them from the answers, the editor
 * reads and fixes them, then saves. Saved ones show on the topic page,
 * labelled "AI summary of N answers".
 */
function Summaries({ topic }: { topic: TopicRow }) {
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [model, setModel] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    getSupabase()!
      .from("side_summaries")
      .select("side, summary, answers_used, model")
      .eq("topic_slug", topic.slug)
      .then(({ data, error }) => {
        if (error) {
          setMsg(/side_summaries/.test(error.message) ? "Run the summaries migration (20261016000000_summaries.sql) first." : error.message);
          setDrafts([]);
          return;
        }
        const rows = (data ?? []) as { side: number; summary: string; answers_used: number; model: string | null }[];
        setDrafts(rows.map((r) => ({ side: r.side, summary: r.summary, answers: r.answers_used, saved: true })).sort(bySide));
        setModel(rows[0]?.model ?? null);
      });
  }, [topic.slug]);

  const generate = async () => {
    setBusy(true);
    setMsg("");
    const res = await fetch("/api/admin/summarize", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ slug: topic.slug }) });
    const json = (await res.json().catch(() => ({}))) as { error?: string; model?: string; summaries?: { side: number; summary: string; answers: number }[] };
    setBusy(false);
    if (!res.ok || !json.summaries) return setMsg(json.error ?? "Couldn't write summaries. Please try again.");
    if (!json.summaries.length) return setMsg("No side has answers yet, so there's nothing to summarise.");
    setModel(json.model ?? null);
    setDrafts(json.summaries.map((s) => ({ ...s, saved: false })).sort(bySide));
  };

  const save = async () => {
    if (!drafts) return;
    setBusy(true);
    setMsg("");
    const rows = drafts
      .filter((d) => d.summary.trim())
      .map((d) => ({ topic_slug: topic.slug, side: d.side, summary: d.summary.trim(), answers_used: d.answers, model, updated_at: new Date().toISOString() }));
    const { error } = await getSupabase()!.from("side_summaries").upsert(rows, { onConflict: "topic_slug,side" });
    setBusy(false);
    if (error) return setMsg(summaryError(error.message));
    setDrafts(drafts.map((d) => ({ ...d, saved: true })));
    setMsg("Saved. They show on the topic page now.");
  };

  const remove = async (side: number) => {
    await getSupabase()!.from("side_summaries").delete().eq("topic_slug", topic.slug).eq("side", side);
    setDrafts((ds) => (ds ?? []).filter((d) => d.side !== side));
  };

  return (
    <div className="sw-card" style={{ ...card, flexBasis: "100%", marginTop: 8, display: "grid", gap: 12 }}>
      <p style={{ ...note, margin: 0 }}>
        The AI reads each side&apos;s answers (up to 40, most agreed first) and writes one or two sentences per side, plus a short
        “In short” for the whole topic. Check every one before saving: they show on the topic page as AI summaries, with how many answers
        they cover.
      </p>
      {drafts === null ? (
        <p style={note}>Loading…</p>
      ) : (
        drafts.map((d) => (
          <label key={d.side} style={label}>
            {`${d.side === IN_SHORT ? "In short: the whole topic" : `Side ${d.side + 1}: ${topic.content.sides[d.side]?.name ?? ""}`} · ${d.answers} answers${d.saved ? "" : " · not saved"}`}
            <textarea
              rows={2}
              maxLength={600}
              value={d.summary}
              onChange={(e) => setDrafts((ds) => (ds ?? []).map((x) => (x.side === d.side ? { ...x, summary: e.target.value, saved: false } : x)))}
              style={input}
            />
            {d.saved && (
              <button type="button" onClick={() => remove(d.side)} style={{ ...ghost, justifySelf: "start", padding: "4px 12px", fontSize: 13 }}>
                Remove
              </button>
            )}
          </label>
        ))
      )}
      <ErrorText msg={msg.startsWith("Saved") ? "" : msg} />
      {msg.startsWith("Saved") && <p role="status" style={{ ...note, color: "var(--fg2)" }}>{msg}</p>}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        <button type="button" onClick={generate} disabled={busy} style={btn}>
          {busy ? "Working…" : drafts?.length ? "Write them again" : "Write AI summaries"}
        </button>
        {!!drafts?.some((d) => !d.saved) && (
          <button type="button" onClick={save} disabled={busy} style={ghost}>
            Save summaries
          </button>
        )}
      </div>
    </div>
  );
}

function TopicEditor({ topic, fromRequest, onDone }: { topic: TopicRow | null; fromRequest?: Request; onDone: () => void }) {
  const isNew = !topic;
  const [title, setTitle] = useState(topic?.title ?? fromRequest?.title ?? "");
  const [slug, setSlug] = useState(topic?.slug ?? slugify(fromRequest?.title ?? ""));
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [category, setCategory] = useState(topic?.category ?? "");
  const [health, setHealth] = useState(topic?.health ?? false);
  const [status, setStatus] = useState<TopicStatus>(topic?.status ?? "published");
  const [c, setC] = useState<TopicContent>(() => structuredClone(topic?.content ?? emptyContent()));
  // Each side's index when the editor opened (null for new sides), so answers can follow their side.
  const [orig, setOrig] = useState<(number | null)[]>(() => (topic ? topic.content.sides.map((_, i) => i) : c.sides.map(() => null)));
  const [notify, setNotify] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const truthChanged = !isNew && topic.content.hardTruth.text.trim() !== c.hardTruth.text.trim();

  const setSide = (i: number, patch: Partial<TopicGroup>) => setC((x) => ({ ...x, sides: x.sides.map((s, k) => (k === i ? { ...s, ...patch } : s)) }));

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setMsg("");
    const kept = c.sides.map((s, i) => ({ s, from: orig[i] })).filter((x) => x.s.name.trim());
    const sides = kept.map((x) => x.s);
    if (status === "published" && sides.length < 2) return setMsg("A published topic needs at least two sides.");
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return setMsg("The web address may only use a–z, 0–9 and single dashes.");
    if (c.key0.match) {
      try {
        new RegExp(c.key0.match, "i");
      } catch {
        return setMsg("The “matches” pattern isn’t valid. Use words separated by | (for example: habit|every day|routine).");
      }
    }
    const content: TopicContent = {
      ...c,
      sides: sides.map((s) => ({
        ...s,
        name: s.name.trim(),
        keywords: s.keywords.map((k) => k.trim()).filter(Boolean),
        // Only real web links, each with a title.
        sources: (s.sources ?? []).map((x) => ({ title: x.title.trim() || x.url.trim(), url: x.url.trim() })).filter((x) => /^https?:\/\/\S+$/.test(x.url)),
      })),
    };
    const row = { slug, title: title.trim(), category: category.trim(), health, status, content, updated_at: new Date().toISOString() };
    setBusy(true);
    const supabase = getSupabase()!;
    const { error } = isNew ? await supabase.from("topics").insert(row) : await supabase.from("topics").update(row).eq("slug", topic.slug);
    if (error) {
      setBusy(false);
      return setMsg(error.code === "23505" ? "A topic with that web address already exists." : error.message);
    }
    if (!isNew) {
      // Answers store their side's position: move them with their side.
      const map = topic.content.sides.map((_, old) => {
        const at = kept.findIndex((x) => x.from === old);
        return at < 0 ? null : at;
      });
      if (map.some((to, old) => to !== old)) {
        const { error: e1 } = await supabase.rpc("remap_answer_sides", { p_slug: slug, p_map: map });
        if (e1) {
          setBusy(false);
          return setMsg(`Saved, but answers weren't moved to their new sides: ${e1.message}`);
        }
      }
    }
    if (truthChanged && notify && status === "published") {
      const { error: e2 } = await supabase
        .from("topic_updates")
        .insert({ topic_slug: slug, kind: "hard_truth", title: row.title.slice(0, 160), body: firstSentence(plain(c.hardTruth.text)).slice(0, 1000) });
      if (e2) {
        setBusy(false);
        return setMsg(`Saved, but people weren't notified: ${e2.message}`);
      }
    }
    if (fromRequest && status === "published") {
      const { error: e3 } = await supabase.from("topic_requests").update({ status: "published", topic_slug: slug, updated_at: new Date().toISOString() }).eq("id", fromRequest.id);
      if (e3) {
        setBusy(false);
        return setMsg(`Topic saved, but the question wasn't marked done: ${e3.message}`);
      }
    }
    setBusy(false);
    onDone();
  };

  const field = (text: string, el: ReactNode, hint?: string) => (
    <label style={label}>
      {text}
      {el}
      {hint && <span style={note}>{hint}</span>}
    </label>
  );

  return (
    <form onSubmit={save} style={{ display: "grid", gap: 18, marginTop: 28, maxWidth: 860 }}>
      <div className="sw-card" style={{ ...card, display: "grid", gap: 16 }}>
        <h2 style={{ margin: 0, fontFamily: HEADER_SERIF, fontWeight: 400, fontSize: 32 }}>{isNew ? "New topic" : `Edit “${topic.title}”`}</h2>
        {fromRequest && <p style={note}>{`From a question asked ${timeAgo(fromRequest.created_at)}. Publishing it tells them and makes them follow it.`}</p>}
        {field(
          "Question",
          <input
            required
            minLength={5}
            maxLength={160}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (!slugTouched) setSlug(slugify(e.target.value));
            }}
            style={input}
          />,
        )}
        {field(
          "Web address",
          <input
            required
            value={slug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(e.target.value);
            }}
            style={input}
          />,
          `sunward…/topic/${slug || "…"}${isNew ? "" : " (changing it breaks old links)"}`,
        )}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,200px),1fr))", gap: 16 }}>
          {field("Category", <input required maxLength={40} value={category} onChange={(e) => setCategory(e.target.value)} style={input} />, "e.g. Health, Money, School")}
          {field(
            "Status",
            <select value={status} onChange={(e) => setStatus(e.target.value as TopicStatus)} style={input}>
              <option value="published">Published (public)</option>
              <option value="draft">Draft (only editors)</option>
              <option value="hidden">Hidden</option>
            </select>,
          )}
          <label style={{ ...label, alignContent: "end", display: "flex", alignItems: "center", gap: 8, fontWeight: 600 }}>
            <input type="checkbox" checked={health} onChange={(e) => setHealth(e.target.checked)} />
            Health topic (shows “not medical advice”)
          </label>
        </div>
      </div>

      <div className="sw-card" style={{ ...card, display: "grid", gap: 16 }}>
        <h3 style={{ margin: 0, fontSize: 20 }}>The hard truth</h3>
        {field(
          "Hard truth",
          <textarea required rows={3} value={c.hardTruth.text} onChange={(e) => setC({ ...c, hardTruth: { ...c.hardTruth, text: e.target.value } })} style={input} />,
          "Put the shared key word in [brackets] to highlight it.",
        )}
        {truthChanged && status === "published" && (
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 15, fontWeight: 600, color: "var(--accent-text)" }}>
            <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} />
            Tell followers and everyone who answered that the hard truth changed
          </label>
        )}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,200px),1fr))", gap: 16 }}>
          {field(
            "Label",
            <select value={c.hardTruth.claim} onChange={(e) => setC({ ...c, hardTruth: { ...c.hardTruth, claim: e.target.value as ClaimKind } })} style={input}>
              {(Object.keys(CLAIM_LABELS) as ClaimKind[]).map((k) => (
                <option key={k} value={k}>
                  {CLAIM_LABELS[k].label}
                </option>
              ))}
            </select>,
          )}
          {field("Key word (Key 0)", <input required value={c.key0.word} onChange={(e) => setC({ ...c, key0: { ...c.key0, word: e.target.value } })} style={input} />, "The word every side uses")}
          {field("Second word (Key 1)", <input value={c.key1.word} onChange={(e) => setC({ ...c, key1: { word: e.target.value } })} style={input} />, "Where sides split, e.g. diet/exercise")}
        </div>
        {field("Why it has this label", <input value={c.hardTruth.note} onChange={(e) => setC({ ...c, hardTruth: { ...c.hardTruth, note: e.target.value } })} style={input} />)}
        {field("The key idea, in a sentence", <input value={c.key0.idea} onChange={(e) => setC({ ...c, key0: { ...c.key0, idea: e.target.value } })} style={input} />)}
        {field(
          "An answer backs the hard truth when it mentions",
          <input value={c.key0.match} onChange={(e) => setC({ ...c, key0: { ...c.key0, match: e.target.value } })} style={input} />,
          "Words separated by |, for example: habit|every day|routine. Changing this re-checks every answer.",
        )}
        {field("Where people disagree", <textarea rows={2} value={c.disagreement} onChange={(e) => setC({ ...c, disagreement: e.target.value })} style={input} />)}
      </div>

      <div className="sw-card" style={{ ...card, display: "grid", gap: 16 }}>
        <h3 style={{ margin: 0, fontSize: 20 }}>Sides</h3>
        <p style={note}>Answers pick a side and stay with it when sides are reordered. Answers on a removed side are shown on the closest remaining one.</p>
        {c.sides.map((s, i) => (
          <fieldset key={i} style={{ display: "grid", gap: 12, margin: 0, padding: 16, border: "1px solid rgb(var(--fg-rgb) / .18)", borderRadius: 16 }}>
            <legend style={{ padding: "0 6px", fontSize: 14, fontWeight: 700 }}>{`Side ${i + 1}`}</legend>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,220px),1fr))", gap: 12 }}>
              {field("Name", <input value={s.name} onChange={(e) => setSide(i, { name: e.target.value })} style={input} />)}
              {field(
                "Label",
                <select value={s.claim} onChange={(e) => setSide(i, { claim: e.target.value as ClaimKind })} style={input}>
                  {(Object.keys(CLAIM_LABELS) as ClaimKind[]).map((k) => (
                    <option key={k} value={k}>
                      {CLAIM_LABELS[k].label}
                    </option>
                  ))}
                </select>,
              )}
            </div>
            {field("What this side says", <textarea rows={2} value={s.summary} onChange={(e) => setSide(i, { summary: e.target.value })} style={input} />)}
            {field("Why it has this label", <input value={s.claimNote} onChange={(e) => setSide(i, { claimNote: e.target.value })} style={input} />)}
            <SideSources topicTitle={title} side={s} onChange={(sources) => setSide(i, { sources })} />
            {field(
              "Key words",
              <input value={s.keywords.join(", ")} onChange={(e) => setSide(i, { keywords: e.target.value.split(",") })} style={input} />,
              "Comma separated. Used to suggest this side to people writing an answer.",
            )}
            {c.sides.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  setC((x) => ({ ...x, sides: x.sides.filter((_, k) => k !== i) }));
                  setOrig((o) => o.filter((_, k) => k !== i));
                }}
                style={{ ...ghost, justifySelf: "start", padding: "6px 14px" }}
              >
                Remove side
              </button>
            )}
          </fieldset>
        ))}
        {c.sides.length < 12 && (
          <button
            type="button"
            onClick={() => {
              setC((x) => ({ ...x, sides: [...x.sides, emptySide()] }));
              setOrig((o) => [...o, null]);
            }}
            style={{ ...ghost, justifySelf: "start" }}
          >
            Add a side
          </button>
        )}
      </div>

      <ErrorText msg={msg} />
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        <button type="submit" disabled={busy} style={btn}>
          {busy ? "Saving…" : status === "published" ? "Save and publish" : "Save"}
        </button>
        <button type="button" onClick={onDone} style={ghost}>
          Cancel
        </button>
      </div>
    </form>
  );
}

/** The evidence linked for a side: add links by hand, or search PubMed and Wikipedia and attach what really backs it. */
function SideSources({ topicTitle, side, onChange }: { topicTitle: string; side: TopicGroup; onChange: (s: TopicSource[]) => void }) {
  const sources = side.sources ?? [];
  const [found, setFound] = useState<{ source: string; title: string; text: string; url: string }[] | null>(null);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const search = async () => {
    setBusy(true);
    setMsg("");
    const res = await fetch("/api/admin/find-sources", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query: query.trim(), topic: topicTitle, side: side.name, keywords: side.keywords }),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: string; results?: typeof found };
    setBusy(false);
    if (!res.ok) return setMsg(json.error ?? "Couldn't search. Please try again.");
    setFound(json.results ?? []);
    if (!json.results?.length) setMsg("Nothing found. Try fewer or different words.");
  };
  const add = (s: TopicSource) => !sources.some((x) => x.url === s.url) && onChange([...sources, s]);
  return (
    <div style={{ display: "grid", gap: 8 }}>
      <span style={{ fontSize: 15, fontWeight: 600 }}>
        Evidence for the label{" "}
        <span style={{ ...note, display: "inline" }}>{side.claim === "hard-truth" ? "(needed for “Backed by evidence”: link the reviews or guidelines it rests on)" : "(optional)"}</span>
      </span>
      {sources.map((s, k) => (
        <div key={k} style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr) auto", gap: 8 }}>
          <input aria-label="Source title" value={s.title} placeholder="Title" onChange={(e) => onChange(sources.map((x, j) => (j === k ? { ...x, title: e.target.value } : x)))} style={input} />
          <input aria-label="Source link" value={s.url} placeholder="https://…" onChange={(e) => onChange(sources.map((x, j) => (j === k ? { ...x, url: e.target.value } : x)))} style={input} />
          <button type="button" aria-label={`Remove ${s.title || "source"}`} onClick={() => onChange(sources.filter((_, j) => j !== k))} style={{ ...ghost, padding: "6px 12px" }}>
            ×
          </button>
        </div>
      ))}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
        <button type="button" onClick={() => onChange([...sources, { title: "", url: "" }])} style={{ ...ghost, padding: "6px 14px" }}>
          + Add a link
        </button>
        <input aria-label="Search words (optional)" value={query} placeholder="Search words (optional)" onChange={(e) => setQuery(e.target.value)} style={{ ...input, flex: "1 1 220px", width: "auto" }} />
        <button type="button" onClick={search} disabled={busy} style={{ ...ghost, padding: "6px 14px" }}>
          {busy ? "Searching…" : "Find sources"}
        </button>
      </div>
      {msg && <p style={note}>{msg}</p>}
      {found && found.length > 0 && (
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 6 }}>
          <li style={note}>Open each one and only attach it if it really backs this side.</li>
          {found.map((r) => (
            <li key={r.url} style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 15 }}>
              <button type="button" disabled={sources.some((x) => x.url === r.url)} onClick={() => add({ title: `${r.title} (${r.source})`, url: r.url })} style={{ ...ghost, padding: "4px 12px", fontSize: 13, flex: "none" }}>
                {sources.some((x) => x.url === r.url) ? "Attached" : "Attach"}
              </button>
              <span>
                <a href={r.url} target="_blank" rel="noopener noreferrer">
                  {r.title}
                </a>
                <span style={{ ...note, display: "block" }}>{`${r.source} · ${r.text}`}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* -------------------------------------------------------------- reports */

function Reports() {
  const [list, setList] = useState<Report[] | null>(null);
  const [msg, setMsg] = useState("");
  const load = useCallback(async () => {
    const supabase = getSupabase()!;
    const base = "id, reason, created_at, answer_id, answers(id, topic_slug, topic_title, viewpoint, explanation, hidden, user_id)";
    const query = (cols: string) => supabase.from("reports").select(cols).is("resolved_at", null).order("created_at", { ascending: false }).limit(200);
    let { data, error } = await query(`${base}, reply_id, replies(id, body, user_id, hidden)`);
    // Before the replies migration: answers only.
    if (error) ({ data, error } = await query(base));
    if (error) setMsg(error.message);
    else setList(data as unknown as Report[]);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load from the database after mount
    void load();
  }, [load]);

  const decide = async (r: Report, hide: boolean) => {
    const supabase = getSupabase()!;
    const now = new Date().toISOString();
    const { error } = r.reply_id
      ? hide
        ? await supabase.rpc("set_reply_hidden", { p_reply_id: r.reply_id, p_hidden: true })
        : await supabase.from("reports").update({ resolved_at: now }).eq("reply_id", r.reply_id).is("resolved_at", null)
      : hide
        ? await supabase.rpc("set_answer_hidden", { p_answer_id: r.answer_id, p_hidden: true })
        : await supabase.from("reports").update({ resolved_at: now }).eq("answer_id", r.answer_id).is("reply_id", null).is("resolved_at", null);
    if (error) setMsg(error.message);
    else void load();
  };

  if (!list) return <p style={{ color: "var(--fg3)" }}>{msg || "Loading…"}</p>;
  // One card per reported answer or reply, with every reason given.
  const groups = new Map<string, Report[]>();
  for (const r of list) {
    const key = r.reply_id ? `reply-${r.reply_id}` : `answer-${r.answer_id}`;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  return (
    <>
      <ErrorText msg={msg} />
      {groups.size === 0 ? (
        <p style={{ fontSize: 18, color: "var(--fg2)" }}>No open reports.</p>
      ) : (
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 12 }}>
          {[...groups.entries()].map(([key, reports]) => {
            const first = reports[0];
            const a = first.answers;
            const reply = first.reply_id ? first.replies : null;
            const thing = first.reply_id ? "reply" : "answer";
            return (
              <li key={key} className="sw-card" style={card}>
                <p style={{ ...note, marginBottom: 6 }}>
                  {a ? (
                    <>
                      {first.reply_id ? "A reply under an answer on " : "On "}
                      <Link href={answerHref(a.topic_slug, a.id)}>{a.topic_title}</Link> · by{" "}
                      <Link href={`/people/${reply?.user_id ?? a.user_id}`}>this person</Link>
                    </>
                  ) : (
                    "Answer deleted"
                  )}
                </p>
                {reply ? (
                  <>
                    <p style={{ margin: 0, fontSize: 18, fontWeight: 600, whiteSpace: "pre-wrap" }}>{reply.body}</p>
                    {a && <p style={{ margin: "6px 0 0", fontSize: 14, color: "var(--fg3)" }}>{`Replying to: “${a.viewpoint}”`}</p>}
                  </>
                ) : (
                  a && (
                    <>
                      <p style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>{a.viewpoint}</p>
                      <p style={{ margin: "4px 0 0", fontSize: 16, color: "var(--fg2)" }}>{a.explanation}</p>
                    </>
                  )
                )}
                <ul style={{ margin: "12px 0 0", paddingLeft: 18, fontSize: 15, color: "var(--fg2)" }}>
                  {reports.map((r) => (
                    <li key={r.id} suppressHydrationWarning>{`${r.reason} · ${timeAgo(r.created_at)}`}</li>
                  ))}
                </ul>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 14 }}>
                  <button type="button" style={btn} onClick={() => decide(first, true)}>
                    {`Hide the ${thing}`}
                  </button>
                  <button type="button" style={ghost} onClick={() => decide(first, false)}>
                    Keep it
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

type MessageReport = {
  id: number;
  message_id: number;
  reason: string;
  created_at: string;
  reporter: string;
  messages: { id: number; body: string; sender: string; created_at: string; profiles: { display_name: string } | null } | null;
};

/** Reported private messages: the only messages editors can read. */
function MessageReports() {
  const [list, setList] = useState<MessageReport[] | null>(null);
  const [msg, setMsg] = useState("");
  const load = useCallback(async () => {
    const { data, error } = await getSupabase()!
      .from("message_reports")
      .select("id, message_id, reason, created_at, reporter, messages(id, body, sender, created_at, profiles(display_name))")
      .is("resolved_at", null)
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) setMsg(/message_reports/.test(error.message) ? "Run the messages migration (20261017000000_messages.sql) to see reported messages." : error.message);
    else setList(data as unknown as MessageReport[]);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load from the database after mount
    void load();
  }, [load]);

  const decide = async (r: MessageReport, remove: boolean) => {
    const supabase = getSupabase()!;
    const { error } = remove
      ? await supabase.from("messages").delete().eq("id", r.message_id)
      : await supabase.from("message_reports").update({ resolved_at: new Date().toISOString() }).eq("message_id", r.message_id).is("resolved_at", null);
    if (error) setMsg(error.message);
    else void load();
  };

  const groups = new Map<number, MessageReport[]>();
  for (const r of list ?? []) groups.set(r.message_id, [...(groups.get(r.message_id) ?? []), r]);
  return (
    <section aria-labelledby="msg-reports-title" style={{ marginTop: 36 }}>
      <h2 id="msg-reports-title" style={{ margin: "0 0 6px", fontFamily: HEADER_SERIF, fontWeight: 400, fontSize: 30 }}>
        Reported messages
      </h2>
      <p style={{ ...note, marginBottom: 14 }}>Messages are private. You only see one here because someone in the chat reported it.</p>
      {list && <ErrorText msg={msg} />}
      {!list ? (
        <p style={{ color: "var(--fg3)" }}>{msg || "Loading…"}</p>
      ) : groups.size === 0 ? (
        <p style={{ fontSize: 18, color: "var(--fg2)" }}>No reported messages.</p>
      ) : (
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 12 }}>
          {[...groups.entries()].map(([id, reports]) => {
            const m = reports[0].messages;
            return (
              <li key={id} className="sw-card" style={card}>
                <p style={{ ...note, marginBottom: 6 }} suppressHydrationWarning>
                  {m ? (
                    <>
                      A message from <Link href={`/people/${m.sender}`}>{m.profiles?.display_name ?? "someone"}</Link> · {timeAgo(m.created_at)}
                    </>
                  ) : (
                    "Message deleted"
                  )}
                </p>
                {m && <p style={{ margin: 0, fontSize: 18, fontWeight: 600, whiteSpace: "pre-wrap" }}>{m.body}</p>}
                <ul style={{ margin: "12px 0 0", paddingLeft: 18, fontSize: 15, color: "var(--fg2)" }}>
                  {reports.map((r) => (
                    <li key={r.id} suppressHydrationWarning>{`${r.reason} · ${timeAgo(r.created_at)}`}</li>
                  ))}
                </ul>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 14 }}>
                  <button type="button" style={btn} onClick={() => decide(reports[0], true)}>
                    Remove the message
                  </button>
                  <button type="button" style={ghost} onClick={() => decide(reports[0], false)}>
                    Keep it
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/* ------------------------------------------------------------ countries */

type CountryRow = { country: string; answers: number; people: number };

/** Where answers come from (editors only for now; small numbers could point to a person). */
function Countries() {
  const [rows, setRows] = useState<CountryRow[] | null>(null);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    getSupabase()!
      .rpc("country_stats")
      .then(({ data, error }) => {
        if (error) setMsg(/country_stats/.test(error.message) ? "Run the hard-truth migration (20261015000000_truth.sql) to see countries." : error.message);
        else setRows((data ?? []) as CountryRow[]);
      });
  }, []);
  if (!rows) return <p style={{ color: "var(--fg3)" }}>{msg || "Loading…"}</p>;
  const total = rows.reduce((n, r) => n + r.answers, 0);
  const max = Math.max(1, ...rows.map((r) => r.answers));
  const known = rows.filter((r) => r.country !== "??");
  const unknown = rows.find((r) => r.country === "??");
  return (
    <section aria-labelledby="countries-title" className="sw-card" style={{ ...card, maxWidth: 820 }}>
      <h2 id="countries-title" style={{ margin: 0, fontFamily: HEADER_SERIF, fontWeight: 400, fontSize: 30 }}>
        Answers by country
      </h2>
      <p style={{ ...note, marginTop: 6 }}>
        {`${total.toLocaleString("en-US")} answers from ${known.length} ${known.length === 1 ? "country" : "countries"}`}
        {unknown ? ` · ${unknown.answers.toLocaleString("en-US")} didn't say where they're from` : ""}. Only editors can see this page.
      </p>
      {known.length === 0 ? (
        <p style={{ fontSize: 17, color: "var(--fg2)" }}>No one has said where they&apos;re from yet.</p>
      ) : (
        <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 18, fontSize: 15 }}>
          <thead>
            <tr style={{ textAlign: "left", color: "var(--fg3)", fontSize: 13 }}>
              <th scope="col" style={{ fontWeight: 600, padding: "0 12px 8px 0" }}>Country</th>
              <th scope="col" style={{ fontWeight: 600, padding: "0 12px 8px 0", width: "50%" }}>
                <span className="sr-only">Share of answers</span>
              </th>
              <th scope="col" style={{ fontWeight: 600, padding: "0 12px 8px 0", textAlign: "right" }}>Answers</th>
              <th scope="col" style={{ fontWeight: 600, padding: "0 0 8px", textAlign: "right" }}>People</th>
            </tr>
          </thead>
          <tbody>
            {known.map((r) => (
              <tr key={r.country} title={`${countryName(r.country) ?? r.country}: ${r.answers} answers from ${r.people} people (${Math.round((r.answers / total) * 100)}%)`}>
                <th scope="row" style={{ textAlign: "left", fontWeight: 500, padding: "7px 12px 7px 0", whiteSpace: "nowrap" }}>
                  {countryName(r.country) ?? r.country}
                </th>
                <td style={{ padding: "7px 12px 7px 0" }}>
                  <div style={{ height: 10, width: `${Math.max(2, (r.answers / max) * 100)}%`, background: "rgb(var(--fg-rgb) / .75)", borderRadius: "0 4px 4px 0" }} />
                </td>
                <td style={{ padding: "7px 12px 7px 0", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{r.answers.toLocaleString("en-US")}</td>
                <td style={{ padding: "7px 0", textAlign: "right", fontVariantNumeric: "tabular-nums", color: "var(--fg3)" }}>{r.people.toLocaleString("en-US")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
