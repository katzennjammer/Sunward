"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Answer, TopicData } from "@/data/topics/types";
import { timeAgo } from "@/data/topics/list";
import { countryName } from "@/data/countries";
import { Avatar } from "@/components/explore/panels";
import { HEADER_SERIF, eyebrow } from "@/lib/styles";
import { AnswerButtons } from "./AnswerButtons";
import { AnswerLink } from "@/components/AnswerLink";

type Sort = "top" | "new";
const PAGE = 20;

/** Every answer on the topic, most agreed-with or newest first, with "I agree" and "Report". */
export function AnswersList({ topic, answers, shareHref, answered }: { topic: TopicData; answers: Answer[]; shareHref: string; answered: boolean }) {
  const [sort, setSort] = useState<Sort>("top");
  const [limit, setLimit] = useState(PAGE);
  const sorted = useMemo(
    () =>
      [...answers].sort((a, b) =>
        sort === "top" ? b.agree - a.agree || b.createdAt.localeCompare(a.createdAt) : b.createdAt.localeCompare(a.createdAt),
      ),
    [answers, sort],
  );
  // A notification links here with ?answer=ID: make sure that answer is on screen.
  useEffect(() => {
    const id = Number(new URLSearchParams(window.location.search).get("answer"));
    const at = sorted.findIndex((a) => a.id === id);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- show enough answers to include the linked one
    if (at >= PAGE) setLimit(at + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
  }, []);

  return (
    <section aria-labelledby="answers-title" style={{ paddingBottom: 60 }}>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "end", gap: 16 }}>
        <div>
          <p style={{ ...eyebrow, margin: "0 0 8px" }}>From real people</p>
          <h2 id="answers-title" style={{ margin: 0, fontFamily: HEADER_SERIF, fontWeight: 400, fontSize: "clamp(34px,3.6vw,52px)", lineHeight: 1 }}>
            {answers.length === 0 ? "No answers yet" : `${answers.length.toLocaleString("en-US")} ${answers.length === 1 ? "answer" : "answers"}`}
          </h2>
        </div>
        {answers.length > 1 && (
          <div role="radiogroup" aria-label="Sort answers" className="sw-card" style={{ display: "flex", padding: 4, borderRadius: 999, gap: 2 }}>
            {(
              [
                ["top", "Most agreed"],
                ["new", "Newest"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={sort === k}
                onClick={() => setSort(k)}
                style={{
                  font: "inherit",
                  fontSize: 15,
                  fontWeight: 600,
                  border: 0,
                  borderRadius: 999,
                  padding: "8px 16px",
                  cursor: "pointer",
                  color: sort === k ? "var(--bg)" : "var(--fg)",
                  background: sort === k ? "var(--fg)" : "transparent",
                }}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {answers.length === 0 ? (
        <div className="sw-card" style={{ marginTop: 20, borderRadius: 14, padding: "28px clamp(20px,3vw,32px)" }}>
          <p style={{ margin: 0, fontSize: 18, color: "var(--fg2)" }}>
            Every hard truth starts with one answer. Say what you know from your own life or work, and why.
          </p>
          {!answered && (
            <AnswerLink href={shareHref} style={{ display: "inline-block", marginTop: 14, fontWeight: 700, fontSize: 17 }}>
              Be the first to answer →
            </AnswerLink>
          )}
        </div>
      ) : (
        <ul style={{ listStyle: "none", margin: "20px 0 0", padding: 0 }}>
          {sorted.slice(0, limit).map((a) => (
            <li key={a.id} id={`answer-${a.id}`} style={{ scrollMarginTop: 20, display: "flex", gap: 14, padding: "18px 0", borderTop: "1px solid rgb(var(--fg-rgb) / .14)" }}>
              <Link href={`/people/${a.person}`} aria-label={`${a.name}'s profile`} style={{ flex: "none" }}>
                <Avatar name={a.name} id={a.person} size={40} />
              </Link>
              <div style={{ minWidth: 0, flex: 1 }}>
                <p style={{ margin: 0, fontSize: 14, color: "var(--fg3)", display: "flex", flexWrap: "wrap", gap: "2px 8px" }}>
                  <Link href={`/people/${a.person}`} style={{ fontWeight: 700, color: "var(--fg)" }}>
                    {a.name}
                  </Link>
                  {a.role && <span>{a.role}</span>}
                  {a.country && <span>{countryName(a.country)}</span>}
                  <span suppressHydrationWarning>{timeAgo(a.createdAt)}</span>
                  <Link href={`/topic/${topic.slug}?group=${a.group}`} style={{ color: "var(--fg3)", textDecoration: "underline", textUnderlineOffset: 3 }}>
                    {topic.groups[a.group]?.name}
                  </Link>
                </p>
                <p style={{ margin: "6px 0 0", fontSize: 19, fontWeight: 600, lineHeight: 1.3 }}>{a.viewpoint}</p>
                <p style={{ margin: "4px 0 0", fontSize: 17, lineHeight: 1.5, color: "var(--fg2)" }}>{a.explanation}</p>
                {a.source && (
                  <p style={{ margin: "6px 0 0", fontSize: 14, color: "var(--fg3)" }}>
                    <span aria-hidden="true">📄 </span>
                    {a.source}
                  </p>
                )}
                <AnswerButtons answer={a} compact linkable />
              </div>
            </li>
          ))}
        </ul>
      )}
      {sorted.length > limit && (
        <button
          type="button"
          onClick={() => setLimit((l) => l + PAGE)}
          className="sw-card"
          style={{ marginTop: 16, font: "inherit", fontSize: 16, fontWeight: 600, color: "var(--fg)", border: 0, borderRadius: 999, padding: "10px 20px", cursor: "pointer" }}
        >
          Show more ({(sorted.length - limit).toLocaleString("en-US")} left)
        </button>
      )}
      <p style={{ margin: "18px 0 0", fontSize: 14, color: "var(--fg4)" }}>{`Answers on “${topic.title}” are written by the people named, not by Sunward.`}</p>
    </section>
  );
}
