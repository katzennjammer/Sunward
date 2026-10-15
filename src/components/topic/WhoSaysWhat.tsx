"use client";

import { useMemo, useState } from "react";
import { countryName } from "@/data/countries";
import { rolePlural } from "@/data/topics/stats";
import type { Answer, TopicData } from "@/data/topics/types";
import { fmt, linkBtn } from "@/components/explore/panels";
import { HEADER_SERIF, eyebrow } from "@/lib/styles";

const FEW = 20; // below this many answers, a kind of person's numbers are shaky

/** The kind of person an answer is from ("Other" when they didn't say). */
export const roleOf = (a: Pick<Answer, "role">) => a.role || "Other";

/**
 * "Who says what": how each kind of person answers the topic (how many, how
 * many agree with the hard truth, their most common group). Clicking a row
 * filters the whole topic page to that kind of person.
 */
export function WhoSaysWhat({
  topic,
  answers,
  role,
  setRole,
}: {
  topic: TopicData;
  answers: Answer[];
  role: string | null;
  setRole: (r: string | null) => void;
}) {
  const [all, setAll] = useState(false);

  const rows = useMemo(() => {
    const by = new Map<string, { n: number; key0: number; groups: number[] }>();
    for (const a of answers) {
      const kind = roleOf(a);
      let r = by.get(kind);
      if (!r) by.set(kind, (r = { n: 0, key0: 0, groups: topic.groups.map(() => 0) }));
      r.n++;
      if (a.key0) r.key0++;
      r.groups[a.group]++;
    }
    return [...by.entries()]
      .map(([name, r]) => ({
        name,
        n: r.n,
        agree: Math.round((r.key0 / r.n) * 100),
        top: r.groups.indexOf(Math.max(...r.groups)),
      }))
      .sort((a, b) => b.n - a.n);
  }, [answers, topic.groups]);

  // Where answers come from (only people who said).
  const countries = useMemo(() => {
    const by = new Map<string, { n: number; key0: number }>();
    for (const a of answers) {
      if (!a.country) continue;
      const r = by.get(a.country) ?? { n: 0, key0: 0 };
      r.n++;
      if (a.key0) r.key0++;
      by.set(a.country, r);
    }
    return [...by.entries()].sort((x, y) => y[1].n - x[1].n);
  }, [answers]);

  const total = answers.length;
  const everyone = total ? Math.round((answers.filter((a) => a.key0).length / total) * 100) : 0;
  const solid = rows.filter((r) => r.n >= FEW);
  const most = solid.length > 1 ? solid.reduce((a, b) => (b.agree > a.agree ? b : a)) : null;
  const least = solid.length > 1 ? solid.reduce((a, b) => (b.agree < a.agree ? b : a)) : null;
  const shown = all ? rows : rows.slice(0, 8);

  return (
    <section
      aria-labelledby="who-title"
      style={{
        marginTop: 32,
        padding: "clamp(20px,3vw,32px)",
        border: "1px solid rgb(var(--fg-rgb) / .18)",
        borderRadius: 16,
        background: "var(--sunk)",
      }}
    >
      <p style={{ ...eyebrow, fontSize: 13, margin: "0 0 8px" }}>Who says what</p>
      <h2 id="who-title" style={{ margin: 0, fontFamily: HEADER_SERIF, fontWeight: 400, fontSize: "clamp(26px,3vw,36px)", lineHeight: 1.1 }}>
        How different people answer
      </h2>
      <p style={{ margin: "10px 0 0", fontSize: 17, color: "var(--fg2)", maxWidth: 760 }}>
        {most && least && most.name !== least.name
          ? `${capital(rolePlural(most.name))} agree most with the hard truth (${most.agree}%), ${rolePlural(least.name)} least (${least.agree}%).`
          : "Each kind of person, and how many of them agree with the hard truth."}{" "}
        Pick one to see only their answers everywhere on this page.
      </p>

      <ul style={{ listStyle: "none", margin: "20px 0 0", padding: 0, display: "grid", gap: 6 }}>
        <Row label="Everyone" n={total} agree={everyone} top={null} on={role === null} onClick={() => setRole(null)} topic={topic} />
        {shown.map((r) => (
          <Row
            key={r.name}
            label={capital(rolePlural(r.name))}
            n={r.n}
            agree={r.agree}
            top={r.top}
            few={r.n < FEW}
            on={role === r.name}
            onClick={() => setRole(role === r.name ? null : r.name)}
            topic={topic}
          />
        ))}
      </ul>
      {rows.length > 8 && (
        <button type="button" onClick={() => setAll((v) => !v)} style={{ ...linkBtn, marginTop: 14 }}>
          {all ? "Show fewer" : `Show all ${rows.length} kinds of people`}
        </button>
      )}
      {countries.length > 0 && (
        <div style={{ marginTop: 22, paddingTop: 16, borderTop: "1px solid rgb(var(--fg-rgb) / .14)" }}>
          <p style={{ ...eyebrow, fontSize: 13, margin: "0 0 10px" }}>{`Where answers come from · ${countries.length} ${countries.length === 1 ? "country" : "countries"}`}</p>
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexWrap: "wrap", gap: 8 }}>
            {countries.slice(0, 12).map(([code, r]) => (
              <li key={code} className="sw-card" style={{ borderRadius: 999, padding: "6px 14px", fontSize: 15 }}>
                {countryName(code) ?? code} <span style={{ color: "var(--fg3)" }}>{`${r.n}${r.n >= FEW ? ` · ${Math.round((r.key0 / r.n) * 100)}% back it` : ""}`}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

const capital = (s: string) => s[0].toUpperCase() + s.slice(1);

function Row({
  label,
  n,
  agree,
  top,
  few,
  on,
  onClick,
  topic,
}: {
  label: string;
  n: number;
  agree: number;
  top: number | null;
  few?: boolean;
  on: boolean;
  onClick: () => void;
  topic: TopicData;
}) {
  return (
    <li>
      <button
        type="button"
        aria-pressed={on}
        onClick={onClick}
        className="sw-who-row"
        style={{
          width: "100%",
          display: "grid",
          alignItems: "center",
          gap: "6px 16px",
          textAlign: "left",
          font: "inherit",
          color: "var(--fg)",
          background: on ? "rgb(var(--accent-rgb) / .12)" : "transparent",
          border: `1px solid ${on ? "var(--accent)" : "rgb(var(--fg-rgb) / .14)"}`,
          borderRadius: 14,
          padding: "10px 14px",
          cursor: "pointer",
        }}
      >
        <span style={{ fontWeight: 700, fontSize: 16 }}>
          {label} <span style={{ fontWeight: 400, fontSize: 14, color: "var(--fg3)" }}>· {fmt(n)}{few ? " (few answers)" : ""}</span>
        </span>
        <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ flex: 1, height: 8, borderRadius: 999, background: "rgb(var(--fg-rgb) / .12)", overflow: "hidden" }}>
            <span style={{ display: "block", width: `${agree}%`, height: "100%", background: "var(--bar)", opacity: few ? 0.55 : 1 }} />
          </span>
          <span style={{ width: 92, fontSize: 14, color: "var(--fg2)", whiteSpace: "nowrap" }}>{agree}% agree</span>
        </span>
        <span style={{ fontSize: 14, color: "var(--fg3)" }}>{top === null ? "All groups" : `Mostly: ${topic.groups[top].name}`}</span>
      </button>
    </li>
  );
}
