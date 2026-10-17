"use client";

import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react";
import { answerStats, rolePlural, sideCovers, type AnswerStats } from "@/data/topics/stats";
import { MIN_ANSWERS, TRUTH_STATUS, truthFromCounts, type Answer, type TopicData, type TopicTruth } from "@/data/topics/types";
import { heldFor } from "@/data/topics/list";
import { usePrefs } from "@/components/PrefsProvider";
import { getSupabase } from "@/lib/supabase/client";
import { ClaimLegend, Evidence, TruthBadge } from "@/components/explore/claims";
import { Explorer } from "@/components/explore/Explorer";
import {
  AnswerPanel,
  GroupPanel,
  OverviewPanel,
  SourcePanel,
  fmt,
  srOnly,
  type Selection,
} from "@/components/explore/panels";
import { Marked } from "@/lib/marked";
import { HEADER_SERIF, SERIF, eyebrow, markStyle } from "@/lib/styles";
import { useStored } from "@/lib/useStored";
import { BrainForm } from "./BrainForm";
import { HexPrism } from "./HexPrism";
import { AnswerActionsContext, type AnswerActions } from "./answer-actions";
import { AnswersList } from "./AnswersList";
import { ShareTruth } from "./ShareTruth";
import { TruthVote } from "./TruthVote";
import { SideSummariesContext, type SideSummary } from "./side-summaries";
import { InShort } from "./InShort";
import { WhereYouStand, parseStand, standKey } from "./WhereYouStand";
import { WhoSaysWhat, roleOf } from "./WhoSaysWhat";
import { AnswerLink } from "@/components/AnswerLink";
import { TopicArt } from "@/components/art/TopicArt";

type View = "prism" | "brain" | "maze";
const VIEWS: [View, string][] = [
  ["prism", "Prism"],
  ["brain", "Brain Form"],
  ["maze", "3D maze"],
];

const tabBtn = (on: boolean): CSSProperties => ({
  font: "inherit",
  fontSize: 17,
  fontWeight: 700,
  whiteSpace: "nowrap",
  border: 0,
  borderRadius: 999,
  padding: "11px 20px",
  cursor: "pointer",
  background: on ? "var(--accent)" : "transparent",
  color: on ? "var(--on-accent)" : "var(--fg)",
});
const statNum: CSSProperties = { fontFamily: SERIF, fontSize: 34, color: "var(--fg)", fontWeight: 500 };

/** Below this many answers the 3D maze has too few paths to read. */
const MAZE_MIN = 10;

/**
 * Everything on a topic page that depends on the answers: the hard-truth
 * card, "Where do you stand?", "Who says what", the three views and the
 * answers list. One set of real answers feeds them all, so every number on
 * the page agrees. Agreeing and reporting update the page right away.
 */
export function TopicView({
  topic,
  initialAnswers,
  initialTruth,
  summaries,
  inShort,
}: {
  topic: TopicData;
  initialAnswers: Answer[];
  initialTruth: TopicTruth;
  /** AI summaries of each side's answers (index = side). */
  summaries: (SideSummary | null)[];
  /** The AI summary of the whole topic, if an editor has saved one. */
  inShort: SideSummary | null;
}) {
  const { user, openSignin } = usePrefs();
  const [answers, setAnswers] = useState(initialAnswers);
  const [truth, setTruth] = useState(initialTruth);
  const [agreed, setAgreed] = useState<ReadonlySet<number>>(new Set());
  const [reported, setReported] = useState<ReadonlySet<number>>(new Set());
  const [view, setView] = useState<View>("prism");
  // The 3D views (and "who says what") only open when someone asks for them: the page stays simple.
  const [threeD, setThreeD] = useState(true);
  const [showTruth, setShowTruth] = useState(false);
  const [sel, setSel] = useState<Selection>({ kind: "none" });
  const [listLimit, setListLimit] = useState(100);
  const [prismStep, setPrismStep] = useState(0);

  // ?group=N (from the home tower, the feed and search results) opens that side, turns the prism to it
  // and scrolls down to it, so each link lands on its own side.
  useEffect(() => {
    const raw = new URLSearchParams(window.location.search).get("group");
    const g = Number(raw);
    if (raw === null || !Number.isInteger(g) || g < 0 || g >= topic.groups.length) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync from the URL once after mount
    setSel({ kind: "group", g });
    setPrismStep(g);
    const frame = requestAnimationFrame(() => document.getElementById("sides-title")?.scrollIntoView({ block: "start" }));
    return () => cancelAnimationFrame(frame);
  }, [topic.groups.length]);

  // Which answers the signed-in person already agrees with.
  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase || !user) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- signed out: nothing agreed
      setAgreed(new Set());
      return;
    }
    let alive = true;
    supabase
      .from("agrees")
      .select("answer_id")
      .eq("user_id", user.id)
      .then(({ data }) => {
        if (alive) setAgreed(new Set(((data ?? []) as { answer_id: number }[]).map((r) => Number(r.answer_id))));
      });
    return () => {
      alive = false;
    };
  }, [user]);

  /** Writes an agree to the database and updates the page; puts it back if refused. */
  const writeAgree = useCallback(async (a: Answer, on: boolean) => {
    const supabase = getSupabase();
    if (!supabase) return;
    const bump = (d: number) => setAnswers((list) => list.map((x) => (x.id === a.id ? { ...x, agree: Math.max(0, x.agree + d) } : x)));
    const mark = (v: boolean) =>
      setAgreed((s) => {
        const n = new Set(s);
        if (v) n.add(a.id);
        else n.delete(a.id);
        return n;
      });
    mark(on);
    bump(on ? 1 : -1);
    const { error } = on
      ? await supabase.from("agrees").insert({ answer_id: a.id })
      : await supabase.from("agrees").delete().eq("answer_id", a.id);
    if (error && !(on && error.code === "23505")) {
      mark(!on);
      bump(on ? -1 : 1);
    }
  }, []);

  const actions: AnswerActions = {
    me: user?.id ?? null,
    agreed,
    reported,
    toggleAgree(a) {
      if (!user) {
        openSignin({
          title: "Sign in to agree",
          intro: "Agreeing is how the hard truth is found, so it needs an account (one agree per person).",
          cta: "Sign in",
          onSignedIn: (u) => {
            if (u.id !== a.person) void writeAgree(a, true);
          },
        });
        return;
      }
      if (a.person === user.id) return;
      void writeAgree(a, !agreed.has(a.id));
    },
    async report(a, reason) {
      const supabase = getSupabase();
      if (!supabase) return "Reporting needs accounts to be switched on.";
      if (!user) {
        openSignin({ title: "Sign in to report", cta: "Sign in", intro: "Reports come from signed-in people, so they can't be used for spam." });
        return "Sign in first, then report it again.";
      }
      const { error } = await supabase.from("reports").insert({ answer_id: a.id, reason });
      if (error && error.code !== "23505") return "Couldn't send the report. Please try again.";
      setReported((s) => new Set(s).add(a.id));
      return null;
    },
  };

  const [role, setRole] = useState<string | null>(null);
  const [storedStand] = useStored(standKey(topic.slug));
  const mine = parseStand(storedStand, topic.groups.length)?.g ?? null;
  const myAnswer = user ? answers.find((a) => a.person === user.id) ?? null : null;

  const stats = useMemo(() => answerStats(topic, answers), [topic, answers]);
  // "Who says what" filter: every view, the card and the panel show only this kind of person.
  const shown = useMemo(() => (role ? answers.filter((a) => roleOf(a) === role) : answers), [answers, role]);
  const shownStats = useMemo(() => (role ? answerStats(topic, shown) : stats), [topic, shown, role, stats]);
  const groupAnswers = useMemo(() => topic.groups.map((_, g) => shown.filter((a) => a.group === g)), [topic, shown]);
  const covers = useMemo(() => sideCovers(topic, shown), [topic, shown]);
  const who = role ? rolePlural(role) : null;
  const shareHref = `/share?t=${topic.slug}`;

  const pickRole = (r: string | null) => {
    setRole(r);
    setSel({ kind: "none" });
  };
  // Turn the prism (the shortest way round) to side g, open it, and bring the views into sight.
  const showSide = (g: number) => {
    const n = topic.groups.length;
    setPrismStep((s) => {
      const d = ((((g - s) % n) + n) % n);
      return s + (d > n / 2 ? d - n : d);
    });
    if (threeD && view !== "prism") setView("prism");
    openGroup(g);
    document.getElementById("sides-title")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const openGroup = (g: number) => {
    setSel({ kind: "group", g });
    setListLimit(100);
  };

  const views: [View, string][] = VIEWS;
  const locked = (v: View) => (v === "brain" ? shown.length === 0 : v === "maze" ? shown.length < MAZE_MIN : false);

  // The details card: the sides, one side with its answers, one answer, or one source.
  const details = (
    <>
      <p role="status" style={srOnly}>
        {sel.kind === "answer" ? `Answer by ${shown[sel.i]?.name} opened` : sel.kind === "group" ? `${topic.groups[sel.g].name} opened` : ""}
      </p>
      {sel.kind === "answer" && shown[sel.i] ? (
        <AnswerPanel
          topic={topic}
          answer={shown[sel.i]}
          onTruth={false}
          openGroup={openGroup}
          openSource={(name) => setSel({ kind: "source", name })}
          back={() => setSel({ kind: "none" })}
        />
      ) : sel.kind === "source" ? (
        <SourcePanel
          topic={topic}
          name={sel.name}
          answers={shown}
          pickAnswer={(a) => setSel({ kind: "answer", i: shown.indexOf(a) })}
          openGroup={openGroup}
          back={() => setSel({ kind: "none" })}
        />
      ) : sel.kind === "group" ? (
        <GroupPanel
          topic={topic}
          g={sel.g}
          stats={shownStats}
          list={groupAnswers[sel.g]}
          limit={listLimit}
          more={() => setListLimit((l) => l + 200)}
          pickAnswer={(a) => setSel({ kind: "answer", i: shown.indexOf(a) })}
          openSource={(name) => setSel({ kind: "source", name })}
          back={() => setSel({ kind: "none" })}
        />
      ) : (
        <OverviewPanel topic={topic} stats={shownStats} openGroup={openGroup} plain={!threeD} />
      )}
    </>
  );

  return (
    <AnswerActionsContext.Provider value={actions}>
      <SideSummariesContext.Provider value={summaries}>
      <HardTruthCard
        topic={topic}
        truth={truth}
        onTruth={setTruth}
        stats={shownStats}
        who={who}
        shareHref={shareHref}
        canShow={shown.length >= MAZE_MIN}
        onShow={() => {
          setThreeD(true);
          setView("maze");
          setShowTruth(true);
          document.getElementById("sides-title")?.scrollIntoView({ behavior: "smooth", block: "start" });
        }}
      />

      {/* Headline numbers + share */}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "16px 28px", marginTop: 24 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px 28px", fontSize: 18, color: "var(--fg2)" }}>
          <span>
            <strong style={statNum}>{fmt(stats.total)}</strong> {stats.total === 1 ? "answer" : "answers"}
          </span>
          <span>
            <strong style={statNum}>{topic.groups.length}</strong> sides
          </span>
          {stats.kindsOfPeople > 0 && (
            <span>
              <strong style={statNum}>{stats.kindsOfPeople}</strong> {stats.kindsOfPeople === 1 ? "kind of person" : "kinds of people"}
            </span>
          )}
        </div>
        {myAnswer ? (
          <AnswerLink href={shareHref} className="sw-card" style={shareBtn}>
            Edit your answer
          </AnswerLink>
        ) : (
          <AnswerLink href={shareHref} className="hv-accent-bg" style={{ ...shareBtn, color: "var(--on-accent)", background: "var(--accent)" }}>
            Add your answer →
          </AnswerLink>
        )}
      </div>

      {who && (
        <p
          role="status"
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: "8px 14px",
            margin: "20px 0 0",
            padding: "10px 16px",
            border: "1px solid var(--accent)",
            borderRadius: 999,
            width: "fit-content",
            maxWidth: "100%",
            fontSize: 16,
          }}
        >
          <span>
            Showing only <strong>{who}</strong> · {fmt(shownStats.total)} answers
          </span>
          <button type="button" onClick={() => pickRole(null)} style={{ font: "inherit", fontWeight: 700, fontSize: 15, color: "var(--accent-text)", background: "none", border: 0, padding: 0, cursor: "pointer" }}>
            Show everyone ✕
          </button>
        </p>
      )}


      <InShort summary={inShort} />

      {/* "Where do you stand?": one line that opens, instead of a big block at the top. */}
      <details className="sw-card sw-fold" style={{ marginTop: 20 }}>
        <summary>
          <strong>Where do you stand?</strong> <span style={{ color: "var(--fg3)" }}>Pick the side closest to yours and see how many stand with you.</span>
        </summary>
        <div style={{ marginTop: 6 }}>
          <WhereYouStand topic={topic} stats={stats} onSeeSide={showSide} myAnswerGroup={myAnswer?.group ?? null} bare />
        </div>
      </details>

      <section aria-labelledby="sides-title" style={{ padding: "48px 0 32px" }}>
        <div id="sides-title-row" style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 16, marginBottom: 18, scrollMarginTop: 20 }}>
          <h2 id="sides-title" style={{ margin: 0, fontFamily: SERIF, fontWeight: 500, fontSize: "clamp(32px,3.4vw,46px)", lineHeight: 1, color: "var(--fg)", scrollMarginTop: 24 }}>
            Every side
          </h2>
          <button type="button" aria-expanded={threeD} onClick={() => setThreeD((v) => !v)} className="sw-card" style={{ ...shareBtn, font: "inherit", fontSize: 15, fontWeight: 700, cursor: "pointer" }}>
            {threeD ? "Show as a list" : "See it in 3D"}
          </button>
        </div>
        <div className="sw-topic-art-wrap">
          <TopicArt
            slug={topic.slug}
            sides={topic.groups.map((g, i) => ({ name: g.name, count: shownStats.perGroup[i]?.count ?? 0 }))}
            selected={sel.kind === "group" ? sel.g : null}
            onPick={showSide}
          />
        </div>

        {!threeD ? (
          <aside
              aria-label="Details"
              style={{
                minWidth: 0,
                border: "1px solid rgb(var(--fg-rgb) / .18)",
                borderRadius: 16,
                background: "var(--sunk)",
                padding: "24px clamp(18px,2.4vw,28px)",
                alignSelf: "start",
                maxWidth: 860,
              }}
            >
              {details}
            </aside>
        ) : (
          <>
            {stats.enough && <WhoSaysWhat topic={topic} answers={answers} role={role} setRole={pickRole} />}
            <div role="tablist" aria-label="Choose a view" className="sw-card" style={{ display: "flex", flexWrap: "wrap", width: "fit-content", padding: 5, borderRadius: 999, gap: 2, margin: "18px 0 18px" }}>
              {views.map(([v, label]) => (
                <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => setView(v)} style={tabBtn(view === v)}>
                  {label}
                </button>
              ))}
            </div>
            {locked(view) ? (
              <Locked view={view} count={shown.length} shareHref={shareHref} answered={!!myAnswer} />
            ) : view === "maze" ? (
              <Explorer topic={topic} answers={shown} stats={shownStats} showTruth={showTruth} setShowTruth={setShowTruth} />
            ) : (
              <div className="sw-explore-grid">
                <div style={{ minWidth: 0 }}>
                  {view === "prism" ? (
                    <HexPrism topic={topic} stats={shownStats} covers={covers} openGroup={openGroup} step={prismStep} setStep={setPrismStep} mine={mine} />
                  ) : (
                    <BrainForm
                      topic={topic}
                      answers={shown}
                      stats={shownStats}
                      covers={covers}
                      mine={mine}
                      openGroup={openGroup}
                      pickAnswer={(i) => setSel({ kind: "answer", i })}
                    />
                  )}
                </div>
                <aside
                  aria-label="Details"
                  style={{
                    minWidth: 0,
                    border: "1px solid rgb(var(--fg-rgb) / .18)",
                    borderRadius: 16,
                    background: "var(--sunk)",
                    padding: "24px clamp(18px,2.4vw,28px)",
                    alignSelf: "start",
                  }}
                >
                  {details}
                </aside>
              </div>
            )}

          </>
        )}

        <details className="sw-fold" style={{ marginTop: 18 }}>
          <summary style={{ fontSize: 15 }}>What the labels mean</summary>
          <div style={{ marginTop: 12 }}>
            <ClaimLegend />
          </div>
        </details>
      </section>

      <AnswersList topic={topic} answers={shown} shareHref={shareHref} answered={!!myAnswer} />
      </SideSummariesContext.Provider>
    </AnswerActionsContext.Provider>
  );
}

const shareBtn: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 8,
  fontSize: 16,
  fontWeight: 600,
  color: "var(--fg)",
  borderRadius: 999,
  padding: "11px 20px",
};

/** A view that needs more answers than the topic has yet. */
function Locked({ view, count, shareHref, answered }: { view: View; count: number; shareHref: string; answered: boolean }) {
  const need = view === "maze" ? MAZE_MIN : 1;
  return (
    <div
      className="sw-card"
      style={{ borderRadius: 16, padding: "clamp(28px,5vw,64px)", textAlign: "center", display: "grid", justifyItems: "center", gap: 14 }}
    >
      <p style={{ ...eyebrow, margin: 0 }}>{view === "maze" ? "3D maze" : "Brain Form"}</p>
      <h3 style={{ margin: 0, fontFamily: SERIF, fontWeight: 400, fontSize: "clamp(28px,3vw,40px)", lineHeight: 1.1 }}>
        {view === "maze" ? `Opens at ${need} answers` : "Opens with the first answer"}
      </h3>
      <p style={{ margin: 0, maxWidth: 520, fontSize: 17, color: "var(--fg2)" }}>
        {view === "maze"
          ? `Each answer becomes a path through the maze, so it needs a few to read. This topic has ${fmt(count)} so far.`
          : "Each answer becomes a dot in its side's cloud. No one has answered yet."}
      </p>
      {!answered && (
        <AnswerLink href={shareHref} className="hv-accent-bg" style={{ ...shareBtn, color: "var(--on-accent)", background: "var(--accent)" }}>
          Add your answer →
        </AnswerLink>
      )}
    </div>
  );
}

function HardTruthCard({
  topic,
  truth,
  onTruth,
  stats,
  who,
  shareHref,
  canShow,
  onShow,
}: {
  topic: TopicData;
  /** Where the hard truth stands with everyone (one voice per person). */
  truth: TopicTruth;
  onTruth: (t: TopicTruth) => void;
  stats: AnswerStats;
  /** Plural name of the kind of person the page is filtered to, if any. */
  who: string | null;
  shareHref: string;
  /** Enough answers for the 3D maze. */
  canShow: boolean;
  onShow: () => void;
}) {
  // Filtered to one kind of person: their answers only. Otherwise everyone's voice.
  const t = who ? truthFromCounts(stats.total, stats.key0) : truth;
  const enough = t.people >= MIN_ANSWERS;
  const pct = t.people ? Math.round((t.backing / t.people) * 100) : 0;
  const since = [t.since, topic.truthUpdatedAt].filter((d): d is string => !!d).sort().at(-1) ?? null;
  const rows = [
    {
      term: "Key word",
      detail: stats.enough ? `“${topic.key0.word}” · in ${stats.key0Sides} of ${topic.groups.length} sides` : `“${topic.key0.word}” (${topic.key0.idea})`,
    },
    ...(stats.enough && topic.key1.word
      ? [{ term: "Also shared", detail: `“${topic.key1.word}” · in ${stats.key1Sides} ${stats.key1Sides === 1 ? "side" : "sides"}` }]
      : []),
    { term: "Disagreement", detail: topic.disagreement },
  ];
  const progress = Math.min(100, Math.round((t.people / MIN_ANSWERS) * 100));
  return (
    <div
      id="hard-truth"
      className="sw-inverse"
      role="region"
      aria-labelledby="ht-label"
      style={{
        scrollMarginTop: 24,
        marginTop: 32,
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,340px),1fr))",
        gap: "28px 48px",
        alignItems: "start",
        padding: "clamp(24px,4vw,48px)",
        background: "var(--inv-bg)",
        color: "var(--inv-fg)",
        borderRadius: 16,
      }}
    >
      <div style={{ minWidth: 0 }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, marginBottom: 14 }}>
          <p
            id="ht-label"
            style={{
              margin: 0,
              fontSize: 15,
              fontWeight: 700,
              letterSpacing: ".16em",
              textTransform: "uppercase",
              color: "var(--inv-accent)",
            }}
          >
            The hard truth{stats.enough ? ` · ${stats.key0Sides} of ${topic.groups.length} sides agree` : ""}
          </p>
          <TruthBadge status={t.status} />
        </div>
        <p style={{ margin: 0, fontFamily: HEADER_SERIF, fontSize: "clamp(26px,2.8vw,38px)", lineHeight: 1.2, textWrap: "pretty" }}>
          <Marked text={topic.hardTruth.text} markStyle={markStyle(8, 8)} />
        </p>
        <Evidence kind={topic.hardTruth.claim} note={topic.hardTruth.note} sources={topic.sources} inverted />
        {since && !who && (
          <p suppressHydrationWarning style={{ margin: "12px 0 0", fontSize: 14, color: "var(--inv-muted)" }}>
            {t.status === "draft"
              ? `Draft since ${dateLong(since)}`
              : `${TRUTH_STATUS[t.status].label} since ${dateLong(since)} · held for ${heldFor(since)}`}
            {t.disagree ? ` · ${fmt(t.disagree)} ${t.disagree === 1 ? "person disagrees" : "people disagree"}` : ""}
          </p>
        )}
        <p style={{ margin: "8px 0 0", fontSize: 13, color: "var(--inv-muted)" }}>{TRUTH_STATUS[t.status].explain}</p>
        <ShareTruth topic={topic} truth={t} />
      </div>
      <div style={{ minWidth: 0 }}>
        {enough ? (
          <>
            <p style={{ margin: 0, fontSize: 19, fontWeight: 700 }}>
              Based on {fmt(t.people)} people{who ? ` (${who})` : ""} · {pct}% back it
            </p>
            <div
              role="meter"
              aria-label="Agreement with the hard truth"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={pct}
              aria-valuetext={`${pct}% of ${fmt(t.people)} people back it`}
              style={{ position: "relative", marginTop: 12, height: 14, borderRadius: 999, background: "rgb(var(--inv-fg-rgb) / .14)", overflow: "hidden" }}
            >
              <div style={{ width: `${pct}%`, height: "100%", background: "var(--inv-fg)", borderRadius: 999 }} />
              {/* Where it becomes a hard truth */}
              <span aria-hidden="true" style={{ position: "absolute", top: 0, bottom: 0, left: "90%", width: 2, background: "var(--inv-fg)" }} />
            </div>
            <p style={{ margin: "10px 0 0", fontSize: 15, color: "var(--inv-muted)" }}>
              {fmt(t.backing)} of {fmt(t.people)} back it ({topic.key0.idea}). The line marks 90%, where it counts as a hard truth.
            </p>
          </>
        ) : (
          <>
            <p style={{ margin: 0, fontSize: 19, fontWeight: 700 }}>
              {t.people === 0 ? "Waiting for the first answers" : `${fmt(t.people)} of ${MIN_ANSWERS} people so far`}
            </p>
            <div
              role="progressbar"
              aria-label="People needed to measure agreement"
              aria-valuemin={0}
              aria-valuemax={MIN_ANSWERS}
              aria-valuenow={t.people}
              style={{ marginTop: 12, height: 14, borderRadius: 999, background: "rgb(var(--inv-fg-rgb) / .14)", overflow: "hidden" }}
            >
              <div style={{ width: `${progress}%`, height: "100%", background: "var(--inv-accent)", borderRadius: 999 }} />
            </div>
            <p style={{ margin: "10px 0 0", fontSize: 15, color: "var(--inv-muted)" }}>
              This hard truth is a draft. At {MIN_ANSWERS} people, Sunward shows how many actually back it.
              {t.people > 0 ? ` ${fmt(t.backing)} of ${fmt(t.people)} back it so far.` : ""}
            </p>
          </>
        )}
        <dl style={{ margin: "18px 0 0", fontSize: 17 }}>
          {rows.map((row, i) => (
            <div
              key={row.term}
              style={{
                display: "flex",
                flexWrap: "wrap",
                justifyContent: "space-between",
                gap: "4px 16px",
                padding: "11px 0",
                borderTop: "1px solid rgb(var(--inv-fg-rgb) / .18)",
                ...(i === rows.length - 1 ? { borderBottom: "1px solid rgb(var(--inv-fg-rgb) / .18)" } : null),
              }}
            >
              <dt style={{ fontWeight: 700 }}>{row.term}</dt>
              <dd style={{ margin: 0 }}>{row.detail}</dd>
            </div>
          ))}
        </dl>
        {canShow ? (
          <button type="button" onClick={onShow} style={invBtn}>
            Show the hard truth in 3D
          </button>
        ) : (
          <AnswerLink href={shareHref} style={{ ...invBtn, display: "inline-block", textDecoration: "none" }}>
            Add your answer →
          </AnswerLink>
        )}
        <TruthVote slug={topic.slug} onChange={onTruth} />
      </div>
    </div>
  );
}

const dateLong = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

const invBtn: CSSProperties = {
  marginTop: 18,
  font: "inherit",
  fontSize: 16,
  fontWeight: 700,
  color: "var(--inv-fg)",
  background: "transparent",
  border: "1px solid var(--inv-fg)",
  borderRadius: 999,
  padding: "10px 18px",
  cursor: "pointer",
};
