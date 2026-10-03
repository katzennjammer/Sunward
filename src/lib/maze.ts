/**
 * Layout for the 3D answer explorer. Pure math, no three.js, so it can be
 * reasoned about (and tested) on its own.
 *
 * - A shape is a set of flat rectangular faces, one per group.
 * - Each face gets a square grid that grows with its number of answers.
 * - Every answer is a short path through free grid cells with right-angle
 *   turns, so a face fills up like a maze. A cell belongs to at most one
 *   answer, which also makes picking O(1): point → cell → owner.
 * - The hard truth is one continuous route that crosses from face to face
 *   over their shared edges and passes through answers that mention key 0.
 */

export type Vec3 = [number, number, number];
export type Vec2 = [number, number];
export type ShapeKind = "prism" | "cube";

export type Rect = { x0: number; y0: number; x1: number; y1: number };

export type Face = {
  center: Vec3;
  /** Unit vector pointing right on the face, seen from outside. */
  u: Vec3;
  /** Unit vector pointing up on the face, seen from outside. */
  v: Vec3;
  /** Outward normal. */
  n: Vec3;
  width: number;
  height: number;
  /** Band at the top of the face that holds the group's title (no answers). */
  header: Rect;
  /** Area the answer paths are drawn in. */
  maze: Rect;
};

export type Shape = {
  kind: ShapeKind;
  faces: Face[];
  /** Radius of a sphere that contains the whole shape. */
  radius: number;
  /** Hexagonal end caps (prism only). */
  caps?: { radius: number; height: number };
  /** Order the hard-truth route visits the faces in. */
  truthOrder: number[];
  /** Whether the route closes into a loop (prism) or has two ends (cube). */
  truthClosed: boolean;
};

export type FaceGrid = {
  cols: number;
  rows: number;
  cell: number;
  /** Local position of the bottom-left corner of cell (0, 0). */
  ox: number;
  oy: number;
  /** Answer index that owns each cell, or -1. */
  owner: Int32Array;
  /** Connection bits per cell: 1 = +x, 2 = -x, 4 = +y, 8 = -y. */
  mask: Uint8Array;
};

export type Layout = {
  shape: Shape;
  grids: FaceGrid[];
  /** Cell indices of each answer's path, by answer index. */
  paths: Int32Array[];
  /** Face of each answer, by answer index. */
  faceOf: Uint8Array;
  /** Hard-truth route as local 2D polylines, one per face it crosses. */
  truth: { face: number; pts: Vec2[] }[];
  /** Answers the hard-truth route passes through. */
  onTruth: Set<number>;
};

/* ------------------------------------------------------------- vectors */

const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const near = (a: Vec3, b: Vec3) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 1e-6;

/** Face-local (x, y) → object-space point, lifted `off` along the normal. */
export function facePoint(f: Face, x: number, y: number, off = 0): Vec3 {
  return add(add(add(f.center, mul(f.u, x)), mul(f.v, y)), mul(f.n, off));
}

/** Object-space point on (or near) the face → face-local (x, y). */
export function faceLocal(f: Face, p: Vec3): Vec2 {
  const d = sub(p, f.center);
  return [dot(d, f.u), dot(d, f.v)];
}

export function faceCorners(f: Face): Vec3[] {
  const w = f.width / 2;
  const h = f.height / 2;
  return [facePoint(f, -w, -h), facePoint(f, w, -h), facePoint(f, w, h), facePoint(f, -w, h)];
}

/* -------------------------------------------------------------- shapes */

function makeFace(center: Vec3, u: Vec3, v: Vec3, n: Vec3, width: number, height: number, headerH: number): Face {
  const m = Math.min(width, height) * 0.06;
  const top = height / 2 - headerH;
  return {
    center,
    u,
    v,
    n,
    width,
    height,
    header: { x0: -width / 2, y0: top, x1: width / 2, y1: height / 2 },
    maze: { x0: -width / 2 + m, y0: -height / 2 + m, x1: width / 2 - m, y1: top },
  };
}

export const PRISM_R = 1.15;
export const PRISM_H = 2.2;

export function makeShape(kind: ShapeKind): Shape {
  if (kind === "prism") {
    // Regular hexagon: side length = circumradius. Face 0 faces +Z (the camera).
    const a = PRISM_R * Math.cos(Math.PI / 6);
    const faces = Array.from({ length: 6 }, (_, i) => {
      const t = (i * Math.PI) / 3;
      const n: Vec3 = [Math.sin(t), 0, Math.cos(t)];
      const u: Vec3 = [Math.cos(t), 0, -Math.sin(t)];
      return makeFace(mul(n, a), u, [0, 1, 0], n, PRISM_R, PRISM_H, 0.5);
    });
    return {
      kind,
      faces,
      radius: Math.hypot(PRISM_R, PRISM_H / 2),
      caps: { radius: PRISM_R, height: PRISM_H },
      truthOrder: [0, 1, 2, 3, 4, 5],
      truthClosed: true,
    };
  }
  // Cube: 0 front, 1 right, 2 back, 3 left, 4 top, 5 bottom.
  const S = 2;
  const h = S / 2;
  const hh = 0.42;
  const faces = [
    makeFace([0, 0, h], [1, 0, 0], [0, 1, 0], [0, 0, 1], S, S, hh),
    makeFace([h, 0, 0], [0, 0, -1], [0, 1, 0], [1, 0, 0], S, S, hh),
    makeFace([0, 0, -h], [-1, 0, 0], [0, 1, 0], [0, 0, -1], S, S, hh),
    makeFace([-h, 0, 0], [0, 0, 1], [0, 1, 0], [-1, 0, 0], S, S, hh),
    makeFace([0, h, 0], [1, 0, 0], [0, 0, -1], [0, 1, 0], S, S, hh),
    makeFace([0, -h, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], S, S, hh),
  ];
  // bottom → front → right → back → left → top: every step crosses a shared edge.
  return { kind, faces, radius: Math.sqrt(3), truthOrder: [5, 0, 1, 2, 3, 4], truthClosed: false };
}

/* ---------------------------------------------------------------- grids */

const AVG_CELLS = 4.4;
const FILL = 0.58;

function makeGrid(face: Face, answers: number, scale: number): FaceGrid {
  const mw = face.maze.x1 - face.maze.x0;
  const mh = face.maze.y1 - face.maze.y0;
  const target = Math.max(56, ((answers * AVG_CELLS) / FILL) * scale);
  const cell = Math.sqrt((mw * mh) / target);
  const cols = Math.max(6, Math.floor(mw / cell));
  const rows = Math.max(6, Math.floor(mh / cell));
  const c = Math.min(mw / cols, mh / rows);
  return {
    cols,
    rows,
    cell: c,
    ox: face.maze.x0 + (mw - cols * c) / 2,
    oy: face.maze.y0 + (mh - rows * c) / 2,
    owner: new Int32Array(cols * rows).fill(-1),
    mask: new Uint8Array(cols * rows),
  };
}

export function cellCenter(g: FaceGrid, idx: number): Vec2 {
  const col = idx % g.cols;
  const row = (idx - col) / g.cols;
  return [g.ox + (col + 0.5) * g.cell, g.oy + (row + 0.5) * g.cell];
}

const DIRS: [number, number, number][] = [
  [1, 0, 1],
  [-1, 0, 2],
  [0, 1, 4],
  [0, -1, 8],
];
const OPPOSITE = [1, 0, 3, 2];

/** Lays out one face's answers as maze paths. Returns null if the grid ran out of room. */
function fillFace(g: FaceGrid, members: number[], rnd: () => number, paths: Int32Array[]): boolean {
  const { cols, rows, owner, mask } = g;
  const total = cols * rows;
  const order = new Int32Array(total);
  for (let i = 0; i < total; i++) order[i] = i;
  for (let i = total - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const t = order[i];
    order[i] = order[j];
    order[j] = t;
  }
  let cursor = 0;

  const free = (col: number, row: number) =>
    col >= 0 && row >= 0 && col < cols && row < rows && owner[row * cols + col] === -1;

  const hasFreeNeighbour = (idx: number) => {
    const col = idx % cols;
    const row = (idx - col) / cols;
    return DIRS.some(([dx, dy]) => free(col + dx, row + dy));
  };

  for (const a of members) {
    let start = -1;
    while (cursor < total) {
      const c = order[cursor++];
      if (owner[c] === -1 && hasFreeNeighbour(c)) {
        start = c;
        break;
      }
    }
    if (start < 0) return false;

    const r = rnd();
    const len = r < 0.12 ? 7 + Math.floor(rnd() * 3) : 2 + Math.floor(rnd() * 5);
    const cells = [start];
    owner[start] = a;
    let col = start % cols;
    let row = (start - col) / cols;
    const open = [0, 1, 2, 3].filter((d) => free(col + DIRS[d][0], row + DIRS[d][1]));
    let dir = open[Math.floor(rnd() * open.length)];
    let run = 1 + Math.floor(rnd() * 3);

    while (cells.length < len) {
      let next = -1;
      if (run > 0 && free(col + DIRS[dir][0], row + DIRS[dir][1])) next = dir;
      else {
        // Turn 90°: try the two perpendicular directions in random order, then straight on.
        const perp = dir < 2 ? [2, 3] : [0, 1];
        if (rnd() < 0.5) perp.reverse();
        const options = [...perp, dir];
        next = options.find((d) => free(col + DIRS[d][0], row + DIRS[d][1])) ?? -1;
        if (next < 0) break;
        if (next !== dir) run = 1 + Math.floor(rnd() * 3);
      }
      const from = row * cols + col;
      col += DIRS[next][0];
      row += DIRS[next][1];
      const to = row * cols + col;
      owner[to] = a;
      mask[from] |= DIRS[next][2];
      mask[to] |= DIRS[OPPOSITE[next]][2];
      cells.push(to);
      dir = next;
      run--;
    }
    paths[a] = Int32Array.from(cells);
  }
  return true;
}

/* ------------------------------------------------------------ hard truth */

/** Point on the edge shared by faces a and b, at fraction t along it. */
function crossing(shape: Shape, a: number, b: number, t: number): Vec3 {
  const ca = faceCorners(shape.faces[a]);
  const cb = faceCorners(shape.faces[b]);
  const shared = ca.filter((p) => cb.some((q) => near(p, q)));
  if (shared.length !== 2) throw new Error(`faces ${a} and ${b} do not share an edge`);
  const [p, q] = shared;
  return add(p, mul(sub(q, p), t));
}

/** Manhattan route from p to q; `xFirst` decides which axis moves first. */
function manhattan(pts: Vec2[], q: Vec2, xFirst: boolean) {
  const p = pts[pts.length - 1];
  const mid: Vec2 = xFirst ? [q[0], p[1]] : [p[0], q[1]];
  if (Math.abs(mid[0] - p[0]) + Math.abs(mid[1] - p[1]) > 1e-9) pts.push(mid);
  if (Math.abs(q[0] - mid[0]) + Math.abs(q[1] - mid[1]) > 1e-9) pts.push(q);
}

/** True when a boundary point lies on the face's left or right edge. */
const onSideEdge = (f: Face, p: Vec2) => Math.abs(Math.abs(p[0]) - f.width / 2) < 1e-6;

function routeTruth(
  shape: Shape,
  grids: FaceGrid[],
  paths: Int32Array[],
  key0ByFace: number[][],
  rnd: () => number,
): { truth: Layout["truth"]; onTruth: Set<number> } {
  const order = shape.truthOrder;
  const n = order.length;
  const onTruth = new Set<number>();
  // One crossing point per consecutive pair of faces (plus the closing pair for a loop).
  const crossings: Vec3[] = [];
  const pairs = shape.truthClosed ? n : n - 1;
  for (let i = 0; i < pairs; i++) crossings.push(crossing(shape, order[i], order[(i + 1) % n], 0.3 + rnd() * 0.4));

  const truth: Layout["truth"] = [];
  order.forEach((fi, i) => {
    const face = shape.faces[fi];
    const g = grids[fi];
    const entry = shape.truthClosed || i > 0 ? faceLocal(face, crossings[(i - 1 + n) % n]) : null;
    const exit = shape.truthClosed || i < n - 1 ? faceLocal(face, crossings[i]) : null;

    // Waypoints: key 0 answers nearest to evenly spaced targets between entry and exit.
    const cands = key0ByFace[fi];
    const k = Math.max(2, Math.min(6, Math.round(Math.sqrt(cands.length) / 1.6)));
    const m = face.maze;
    const from: Vec2 = entry ?? [m.x0 + (m.x1 - m.x0) * 0.2, (m.y0 + m.y1) / 2];
    const to: Vec2 = exit ?? [m.x0 + (m.x1 - m.x0) * 0.8, (m.y0 + m.y1) / 2];
    const used = new Set<number>();
    const way: Vec2[] = [];
    for (let j = 0; j < k && used.size < cands.length; j++) {
      const t = (j + 1) / (k + 1);
      const target: Vec2 = [
        from[0] + (to[0] - from[0]) * t + (rnd() - 0.5) * (m.x1 - m.x0) * 0.5,
        from[1] + (to[1] - from[1]) * t + (rnd() - 0.5) * (m.y1 - m.y0) * 0.5,
      ];
      let best = -1;
      let bestD = Infinity;
      for (const a of cands) {
        if (used.has(a)) continue;
        const c = cellCenter(g, paths[a][0]);
        const d = (c[0] - target[0]) ** 2 + (c[1] - target[1]) ** 2;
        if (d < bestD) {
          bestD = d;
          best = a;
        }
      }
      if (best < 0) break;
      used.add(best);
      onTruth.add(best);
      way.push(cellCenter(g, paths[best][0]));
    }

    const pts: Vec2[] = [entry ?? way.shift() ?? from];
    // Leave the entry edge at a right angle to it.
    let xFirst = entry ? onSideEdge(face, entry) : rnd() < 0.5;
    for (const w of way) {
      manhattan(pts, w, xFirst);
      xFirst = !xFirst;
    }
    if (exit) manhattan(pts, exit, !onSideEdge(face, exit));
    truth.push({ face: fi, pts });
  });
  return { truth, onTruth };
}

/* --------------------------------------------------------------- layout */

/**
 * Lays out every answer on its group's face. `groupOf[i]` is the group (=
 * face) of answer i; `key0[i]` says whether it mentions key 0.
 */
export function buildLayout(
  kind: ShapeKind,
  groupOf: ArrayLike<number>,
  key0: ArrayLike<boolean>,
  rnd: () => number,
): Layout {
  const shape = makeShape(kind);
  const count = groupOf.length;
  const members: number[][] = shape.faces.map(() => []);
  for (let i = 0; i < count; i++) members[groupOf[i]].push(i);

  const paths: Int32Array[] = new Array(count);
  const grids = shape.faces.map((face, fi) => {
    // Retry on a bigger grid in the rare case the random walk runs out of room.
    for (let scale = 1; ; scale *= 1.2) {
      const g = makeGrid(face, members[fi].length, scale);
      if (fillFace(g, members[fi], rnd, paths)) return g;
    }
  });

  const key0ByFace = members.map((list) => list.filter((a) => key0[a]));
  const { truth, onTruth } = routeTruth(shape, grids, paths, key0ByFace, rnd);
  return { shape, grids, paths, faceOf: Uint8Array.from(groupOf), truth, onTruth };
}

/* -------------------------------------------------------------- picking */

function distToSeg(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/**
 * The answer whose line is nearest to face-local (x, y) within `radius`, or
 * -1 for empty space. Only looks at the cells around the point, so the cost
 * does not depend on how many answers there are.
 */
export function pickAnswer(g: FaceGrid, x: number, y: number, radius: number): number {
  const col = Math.floor((x - g.ox) / g.cell);
  const row = Math.floor((y - g.oy) / g.cell);
  const reach = Math.min(4, Math.ceil(radius / g.cell));
  let best = -1;
  let bestD = radius;
  for (let r = row - reach; r <= row + reach; r++) {
    if (r < 0 || r >= g.rows) continue;
    for (let c = col - reach; c <= col + reach; c++) {
      if (c < 0 || c >= g.cols) continue;
      const idx = r * g.cols + c;
      const a = g.owner[idx];
      if (a < 0) continue;
      const cx = g.ox + (c + 0.5) * g.cell;
      const cy = g.oy + (r + 0.5) * g.cell;
      const half = g.cell / 2;
      const m = g.mask[idx];
      let d = Math.hypot(x - cx, y - cy);
      for (let k = 0; k < 4; k++) {
        if (m & DIRS[k][2]) d = Math.min(d, distToSeg(x, y, cx, cy, cx + DIRS[k][0] * half, cy + DIRS[k][1] * half));
      }
      if (d < bestD) {
        bestD = d;
        best = a;
      }
    }
  }
  return best;
}

/** Turning points of an answer's path (local 2D), for drawing it as straight segments. */
export function pathCorners(g: FaceGrid, cells: Int32Array): Vec2[] {
  const pts: Vec2[] = [cellCenter(g, cells[0])];
  for (let i = 1; i < cells.length; i++) {
    const isLast = i === cells.length - 1;
    if (isLast || cells[i] - cells[i - 1] !== cells[i + 1] - cells[i]) pts.push(cellCenter(g, cells[i]));
  }
  return pts;
}
