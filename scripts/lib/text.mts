/** Tokenising and light stemming for clustering short viewpoints. */

const STOP = new Set(
  `a about above after again against all almost also am an and any are around as at away back be because been
  before being below best better between both but by can cannot could did do does doing done down during each
  even ever every few first for from further get gets getting got gave give had has have having he her here
  hers him his how i if in into is it its itself just know last less let like little lot lots made make makes
  making many may me more most much must my myself need never next no nor not now of off often on once one only
  or other our ours out over own put quite rather really same say said see she should since so some something
  start started still such sure take than that the their theirs them then there these they thing things think
  this those though through time times to too took try tried under until up upon us use used very want was way
  we well went were what when where which while who whom why will with without would year years yes yet you
  your yours ago always actually anyone without day days week weeks month months people person able keep kept
  go going goes come came feel felt work worked works`
    .split(/\s+/)
    .filter(Boolean),
);

/** Turns "consistently", "consistency" and "consistent" into one key; "running" into "run". */
export function stem(w: string) {
  let s = w;
  if (s.length > 6 && s.endsWith("ently")) s = s.slice(0, -3);
  else if (s.length > 6 && s.endsWith("ency")) s = s.slice(0, -2) + "t";
  else if (s.length > 4 && s.endsWith("ies")) s = s.slice(0, -3) + "y";
  else if (s.length > 5 && s.endsWith("ing")) s = undouble(s.slice(0, -3));
  else if (s.length > 4 && s.endsWith("ed") && !s.endsWith("eed")) s = undouble(s.slice(0, -2));
  else if (s.length > 4 && s.endsWith("ly")) s = s.slice(0, -2);
  else if (s.length > 3 && s.endsWith("s") && !s.endsWith("ss") && !s.endsWith("us")) s = s.slice(0, -1);
  return s;
}

function undouble(s: string) {
  const n = s.length;
  if (n > 2 && s[n - 1] === s[n - 2] && !"lsz".includes(s[n - 1])) return s.slice(0, -1);
  return s;
}

export type Tokenized = { stems: string[]; surface: Map<string, string> };

/** Words → stems, plus the original word each stem came from (for display). */
export function tokenize(text: string): Tokenized {
  const stems: string[] = [];
  const surface = new Map<string, string>();
  for (const raw of text.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) ?? []) {
    const w = raw.replace(/'.*$/, "");
    if (w.length < 3 || STOP.has(w)) continue;
    const s = stem(w);
    if (s.length < 3 || STOP.has(s)) continue;
    stems.push(s);
    if (!surface.has(s)) surface.set(s, w);
  }
  return { stems, surface };
}
