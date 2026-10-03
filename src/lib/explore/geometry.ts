/**
 * Geometry for the Explore shapes: a cube (one cluster per face) or a prism (one cluster per side).
 *
 * Everything lives on the surface of a convex solid centred at the origin, so any direction can be
 * pushed out onto the surface (`toSurface`). Paths between two surface points are drawn by sweeping
 * the direction from one to the other and pushing each step onto the surface, which makes them
 * hug the faces and bend naturally over edges.
 */
import type { ProcessedTopic } from "./types";

export type Vec3 = [number, number, number];
export type ShapeKind = "cube" | "prism";

export type Face = {
  /** Outward unit normal */
  n: Vec3;
  /** Centre point (n * distance from origin) */
  c: Vec3;
  /** In-plane axes (unit) and half-extents along them */
  u: Vec3;
  v: Vec3;
  hu: number;
  hv: number;
  /** Cluster shown on this face, or null for prism caps */
  cluster: number | null;
  /** Outline, counter-clockwise seen from outside */
  corners: Vec3[];
};

const rectCorners = (f: Omit<Face, "cluster" | "corners">): Vec3[] =>
  [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([a, b]) => facePoint(f, a, b));

export type Shape = { kind: ShapeKind; faces: Face[]; faceOfCluster: number[]; radius: number };

const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a: Vec3) => Math.sqrt(dot(a, a));
const norm = (a: Vec3): Vec3 => scale(a, 1 / (len(a) || 1));

/** All permutations of 0..n-1 (n is at most 8 here). */
function permutations(n: number): number[][] {
  if (n === 1) return [[0]];
  return permutations(n - 1).flatMap((p) => Array.from({ length: n }, (_, i) => [...p.slice(0, i), n - 1, ...p.slice(i)]));
}

/** Cube with clusters placed so that similar clusters share an edge (dissimilar ones end up opposite). */
function cube(sim: number[][]): Shape {
  const F: Omit<Face, "cluster" | "corners">[] = [
    { n: [0, 0, 1], c: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0], hu: 1, hv: 1 },
    { n: [1, 0, 0], c: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0], hu: 1, hv: 1 },
    { n: [0, 0, -1], c: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0], hu: 1, hv: 1 },
    { n: [-1, 0, 0], c: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0], hu: 1, hv: 1 },
    { n: [0, 1, 0], c: [0, 1, 0], u: [1, 0, 0], v: [0, 0, -1], hu: 1, hv: 1 },
    { n: [0, -1, 0], c: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1], hu: 1, hv: 1 },
  ];
  const opposite = [2, 3, 0, 1, 5, 4];
  // Minimise similarity between opposite faces; the largest cluster (0) stays in front.
  let best: number[] = [0, 1, 2, 3, 4, 5];
  let bestScore = Infinity;
  for (const p of permutations(6)) {
    if (p[0] !== 0) continue;
    let s = 0;
    for (let f = 0; f < 6; f++) if (f < opposite[f]) s += sim[p[f]][p[opposite[f]]];
    if (s < bestScore) [best, bestScore] = [p, s];
  }
  const faces = F.map((f, i) => ({ ...f, cluster: best[i], corners: rectCorners(f) }));
  return { kind: "cube", faces, faceOfCluster: inverse(best), radius: Math.sqrt(3) };
}

/** Prism with one side per cluster, ordered around the ring so neighbours are the most similar. */
function prism(sim: number[][]): Shape {
  const K = sim.length;
  let best: number[] = Array.from({ length: K }, (_, i) => i);
  if (K <= 8) {
    let bestScore = -Infinity;
    for (const p of permutations(K)) {
      if (p[0] !== 0) continue;
      let s = 0;
      for (let i = 0; i < K; i++) s += sim[p[i]][p[(i + 1) % K]];
      if (s > bestScore) [best, bestScore] = [p, s];
    }
  }
  const hu = Math.tan(Math.PI / K);
  const hv = 1.15;
  const faces: Face[] = best.map((cl, i) => {
    const a = (2 * Math.PI * i) / K;
    const n: Vec3 = [Math.sin(a), 0, Math.cos(a)];
    const f = { n, c: n, u: [Math.cos(a), 0, -Math.sin(a)] as Vec3, v: [0, 1, 0] as Vec3, hu, hv };
    return { ...f, cluster: cl, corners: rectCorners(f) };
  });
  // Caps are K-gons through the prism's vertical edges.
  const R = 1 / Math.cos(Math.PI / K);
  const ring = (y: number) =>
    Array.from({ length: K }, (_, i): Vec3 => {
      const a = (2 * Math.PI * i) / K + Math.PI / K;
      return [Math.sin(a) * R, y, Math.cos(a) * R];
    });
  const cap = { u: [1, 0, 0] as Vec3, hu: R, hv: R, cluster: null };
  faces.push({ ...cap, n: [0, 1, 0], c: [0, hv, 0], v: [0, 0, -1], corners: ring(hv) });
  faces.push({ ...cap, n: [0, -1, 0], c: [0, -hv, 0], v: [0, 0, 1], corners: ring(-hv).reverse() });
  const faceOfCluster: number[] = [];
  best.forEach((cl, i) => (faceOfCluster[cl] = i));
  return { kind: "prism", faces, faceOfCluster, radius: Math.hypot(1 / Math.cos(Math.PI / K), hv) };
}

function inverse(p: number[]) {
  const out: number[] = [];
  p.forEach((v, i) => (out[v] = i));
  return out;
}

export function makeShape(kind: ShapeKind, sim: number[][]): Shape {
  return kind === "cube" && sim.length === 6 ? cube(sim) : prism(sim);
}

/** Push a direction out until it touches the surface of the solid. */
export function toSurface(shape: Shape, dir: Vec3, lift = 1): Vec3 {
  let t = Infinity;
  for (const f of shape.faces) {
    const nd = dot(f.n, dir);
    if (nd > 1e-9) t = Math.min(t, dot(f.n, f.c) / nd);
  }
  return scale(dir, t * lift);
}

/** A point on a face from in-face coordinates (-1…1 on each axis). */
export function facePoint(f: Pick<Face, "c" | "u" | "v" | "hu" | "hv">, a: number, b: number): Vec3 {
  return add(f.c, add(scale(f.u, a * f.hu), scale(f.v, b * f.hv)));
}

/* ------------------------------------------------------------ Layout */

export type Layout = {
  shape: Shape;
  /** Dot position of each viewpoint (xyz per viewpoint) */
  dots: Float32Array;
  /** Face index of each viewpoint's dot */
  dotFace: Uint16Array;
  /** Line segments for every path (pairs of xyz) and the viewpoint each segment belongs to */
  segments: Float32Array;
  segmentOwner: Uint32Array;
  /** Where each viewpoint's path starts and ends in `segments` (segment index) */
  pathStart: Uint32Array;
  pathEnd: Uint32Array;
  /** How long building this layout took */
  buildMs: number;
};

const LIFT = 1.004;

/**
 * Place every viewpoint on its cluster's face and build its path.
 *  - A viewpoint sits on its own cluster's face: typical ones near the centre, fringe ones towards the edges,
 *    and on the side facing the cluster it also touches.
 *  - Its path crosses over the edges to each other cluster it touches. Viewpoints that touch nothing else
 *    get a short stroke towards the centre of their own face.
 */
export function buildLayout(topic: ProcessedTopic, kind: ShapeKind): Layout {
  const t0 = performance.now();
  const shape = makeShape(kind, topic.similarity);
  const vps = topic.viewpoints;
  const N = vps.length;
  const dots = new Float32Array(N * 3);
  const dotFace = new Uint16Array(N);
  const pathStart = new Uint32Array(N);
  const pathEnd = new Uint32Array(N);
  const segs: number[] = [];
  const owners: number[] = [];

  const pushLeg = (from: Vec3, to: Vec3, owner: number, stopAt = 1) => {
    let a = norm(from);
    let b = norm(to);
    // Nearly opposite: go round via the face most at right angles to both, so the sweep is defined.
    if (dot(a, b) < -0.3) {
      const via = shape.faces
        .map((f) => ({ f, s: Math.abs(dot(f.n, a)) + Math.abs(dot(f.n, b)) }))
        .sort((x, y) => x.s - y.s)[0].f;
      const mid = norm(add(add(a, b), scale(via.n, 1.2)));
      pushLeg(a, mid, owner);
      a = mid;
      b = norm(to);
    }
    const ang = Math.acos(Math.max(-1, Math.min(1, dot(a, b))));
    const steps = Math.max(2, Math.ceil((ang * stopAt) / 0.07));
    let prev = toSurface(shape, a, LIFT);
    for (let s = 1; s <= steps; s++) {
      const t = (s / steps) * stopAt;
      const p = toSurface(shape, slerp(a, b, ang, t), LIFT);
      segs.push(prev[0], prev[1], prev[2], p[0], p[1], p[2]);
      owners.push(owner);
      prev = p;
    }
  };

  for (let i = 0; i < N; i++) {
    const v = vps[i];
    const fi = shape.faceOfCluster[v.c];
    const f = shape.faces[fi];
    // Angle on the face: towards the first linked cluster's face, otherwise spread by the stable jitter.
    let angle = v.j * Math.PI * 2;
    if (v.l.length) {
      const g = shape.faces[shape.faceOfCluster[v.l[0]]];
      const toward = add(g.c, scale(f.c, -1));
      angle = Math.atan2(dot(toward, f.v) / f.hv, dot(toward, f.u) / f.hu) + (v.j - 0.5) * 1.6;
    }
    const r = Math.min(0.9, 0.12 + 0.72 * v.d + 0.08 * ((v.j * 7.3) % 1));
    const p = toSurface(shape, norm(facePoint(f, Math.cos(angle) * r, Math.sin(angle) * r)), LIFT);
    dots.set(p, i * 3);
    dotFace[i] = fi;

    pathStart[i] = owners.length;
    if (v.l.length === 0) {
      pushLeg(p, f.c, i, 0.55);
    } else {
      let from = p;
      v.l.forEach((c, k) => {
        const g = shape.faces[shape.faceOfCluster[c]];
        const jj = (v.j * (13 + k * 7)) % 1;
        const a = jj * Math.PI * 2;
        const rr = 0.15 + 0.55 * ((v.j * 31) % 1);
        const to = facePoint(g, Math.cos(a) * rr, Math.sin(a) * rr);
        pushLeg(from, to, i);
        from = to;
      });
    }
    pathEnd[i] = owners.length;
  }

  return {
    shape,
    dots,
    dotFace,
    segments: Float32Array.from(segs),
    segmentOwner: Uint32Array.from(owners),
    pathStart,
    pathEnd,
    buildMs: performance.now() - t0,
  };
}

function slerp(a: Vec3, b: Vec3, ang: number, t: number): Vec3 {
  if (ang < 1e-4) return a;
  const s = Math.sin(ang);
  const wa = Math.sin((1 - t) * ang) / s;
  const wb = Math.sin(t * ang) / s;
  return [a[0] * wa + b[0] * wb, a[1] * wa + b[1] * wb, a[2] * wa + b[2] * wb];
}

/** Polyline of one viewpoint's path, for the highlighted tube. */
export function pathPoints(layout: Layout, i: number): Vec3[] {
  const out: Vec3[] = [];
  const s = layout.segments;
  for (let k = layout.pathStart[i]; k < layout.pathEnd[i]; k++) {
    if (k === layout.pathStart[i]) out.push([s[k * 6], s[k * 6 + 1], s[k * 6 + 2]]);
    out.push([s[k * 6 + 3], s[k * 6 + 4], s[k * 6 + 5]]);
  }
  return out;
}

/** Cluster colours, chosen to sit well on the site's dark green. */
export const CLUSTER_COLORS = ["#ff7a4d", "#f2c14e", "#7fd1ae", "#78aee8", "#c9a0e0", "#ef9fbf", "#b5d36a", "#f3eee2"];
export const clusterColor = (c: number) => CLUSTER_COLORS[c % CLUSTER_COLORS.length];
