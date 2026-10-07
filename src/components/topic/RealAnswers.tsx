"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import { Avatar } from "@/components/explore/panels";
import { getSupabase } from "@/lib/supabase/client";
import { HEADER_SERIF, eyebrow } from "@/lib/styles";

type Row = {
  id: number;
  user_id: string;
  viewpoint: string;
  explanation: string;
  source: string | null;
  role: string | null;
  created_at: string;
  profiles: { display_name: string } | null;
  agrees: { count: number }[];
};

/**
 * Answers real people saved for this topic (from the database), newest first,
 * with "I agree" (one per person per answer, not on your own). Hidden until
 * accounts are connected.
 */
export function RealAnswers({ slug, shareHref }: { slug: string; shareHref: string }) {
  const { user, accounts, openSignin } = usePrefs();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [mine, setMine] = useState<Set<number>>(new Set());
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    const { data, error } = await supabase
      .from("answers")
      .select("id, user_id, viewpoint, explanation, source, role, created_at, profiles(display_name), agrees(count)")
      .eq("topic_slug", slug)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) {
      setError(error.message);
      return;
    }
    const list = (data ?? []) as unknown as Row[];
    setRows(list);
    if (user && list.length) {
      const { data: a } = await supabase
        .from("agrees")
        .select("answer_id")
        .eq("user_id", user.id)
        .in(
          "answer_id",
          list.map((r) => r.id),
        );
      setMine(new Set((a ?? []).map((x: { answer_id: number }) => x.answer_id)));
    } else setMine(new Set());
  }, [slug, user]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load from the database after mount and on sign in/out
    void load();
  }, [load]);

  if (!accounts) return null;

  const toggle = async (r: Row) => {
    const supabase = getSupabase();
    if (!supabase) return;
    if (!user) {
      openSignin({ title: "Sign in to agree", cta: "Sign in", onSignedIn: () => void load() });
      return;
    }
    const on = mine.has(r.id);
    const { error } = on
      ? await supabase.from("agrees").delete().eq("answer_id", r.id).eq("user_id", user.id)
      : await supabase.from("agrees").insert({ answer_id: r.id });
    if (error) setError(error.message);
    await load();
  };

  return (
    <section aria-labelledby="real-title" style={{ marginTop: 40, padding: "clamp(20px,3vw,32px)", border: "1px solid rgb(255 122 77 / .45)", borderRadius: 28 }}>
      <p style={{ ...eyebrow, fontSize: 13, margin: "0 0 8px", color: "var(--accent-text)" }}>From real people</p>
      <h2 id="real-title" style={{ margin: 0, fontFamily: HEADER_SERIF, fontWeight: 400, fontSize: "clamp(26px,3vw,36px)" }}>
        {rows === null ? "Real answers" : rows.length === 0 ? "No real answers yet" : `${rows.length} real ${rows.length === 1 ? "answer" : "answers"} so far`}
      </h2>
      <p style={{ margin: "8px 0 0", fontSize: 16, color: "var(--fg3)" }}>
        The views above still use test data until there are enough real answers.
      </p>
      {error && (
        <p role="alert" style={{ color: "var(--error-text)" }}>
          {error}
        </p>
      )}
      {rows !== null && rows.length === 0 && (
        <Link href={shareHref} style={{ display: "inline-block", marginTop: 14, fontWeight: 700, fontSize: 17 }}>
          Be the first to share yours →
        </Link>
      )}
      {rows && rows.length > 0 && (
        <ul style={{ listStyle: "none", margin: "16px 0 0", padding: 0 }}>
          {rows.map((r) => {
            const name = r.profiles?.display_name ?? "Someone";
            const count = r.agrees[0]?.count ?? 0;
            const own = user?.id === r.user_id;
            const on = mine.has(r.id);
            return (
              <li key={r.id} style={{ borderTop: "1px solid rgb(var(--fg-rgb) / .15)", padding: "16px 0", display: "flex", gap: 14 }}>
                <Avatar name={name} size={40} />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <p style={{ margin: 0, fontSize: 15, color: "var(--fg3)" }}>
                    <strong style={{ color: "var(--fg)" }}>{name}</strong>
                    {r.role ? ` · ${r.role}` : ""} · {new Date(r.created_at).toLocaleDateString()}
                    {own ? " · you" : ""}
                  </p>
                  <p style={{ margin: "4px 0 0", fontSize: 19, fontWeight: 700 }}>{r.viewpoint}</p>
                  <p style={{ margin: "4px 0 0", fontSize: 17, color: "var(--fg2)" }}>{r.explanation}</p>
                  {r.source && <p style={{ margin: "6px 0 0", fontSize: 15, color: "var(--fg3)" }}>📄 {r.source}</p>}
                  <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 10 }}>
                    {!own && (
                      <button
                        type="button"
                        aria-pressed={on}
                        onClick={() => toggle(r)}
                        style={{
                          font: "inherit",
                          fontSize: 15,
                          fontWeight: 700,
                          color: on ? "var(--on-accent)" : "var(--fg)",
                          background: on ? "var(--accent)" : "transparent",
                          border: `1px solid ${on ? "var(--accent)" : "rgb(var(--fg-rgb) / .4)"}`,
                          borderRadius: 999,
                          padding: "6px 14px",
                          cursor: "pointer",
                        }}
                      >
                        {on ? "You agree ✓" : "I agree"}
                      </button>
                    )}
                    <span style={{ fontSize: 15, color: "var(--fg3)" }}>
                      {count} {count === 1 ? "person agrees" : "people agree"}
                    </span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
