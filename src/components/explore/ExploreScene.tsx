"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";
import {
  facePoint,
  pathCorners,
  pickAnswer,
  type Face,
  type Layout,
  type Vec2,
} from "@/lib/maze";
import { CLAIM_COLORS } from "./claims";

/* ------------------------------------------------------------------ API */

/** Imperative controls the surrounding UI uses (buttons, keyboard). */
export type SceneApi = {
  goToSide: (face: number) => void;
  zoomBy: (factor: number) => void;
  /** Turn by small angles (radians) around the screen's x / y axes. */
  nudge: (ax: number, ay: number) => void;
  reset: () => void;
};

export type FaceInfo = {
  name: string;
  claimLabel: string;
  claim: keyof typeof CLAIM_COLORS;
  count: number;
  pct: number;
};

export type SceneProps = {
  layout: Layout;
  topicTitle: string;
  faces: FaceInfo[];
  key0: Uint8Array;
  showTruth: boolean;
  hovered: number;
  selected: number;
  reducedMotion: boolean;
  theme: "light" | "dark";
  apiRef: RefObject<SceneApi | null>;
  /** Answer under the pointer (-1 for none) and where the pointer is. */
  onHover: (answer: number, clientX: number, clientY: number) => void;
  onPickAnswer: (answer: number) => void;
  onPickFace: (face: number) => void;
  onFrontFace: (face: number) => void;
};

/* --------------------------------------------------------------- colours */

const col = (hex: string) => new THREE.Color(hex);

/** Scene colours per theme. Canvas textures and WebGL can't read CSS variables, so they live here. */
const PALETTES = {
  dark: {
    stage: "#050505",
    face: "#141414",
    band: "rgba(0,0,0,.22)",
    bandLine: "rgba(247,244,238,.55)",
    number: "#f7f4ee",
    name: "#f7f4ee",
    meta: "#b9b6b0",
    frame: "rgba(255,255,255,.22)",
    cap: "#0c0c0c",
    capTitle: "#f7f4ee",
    popularPill: { bg: "#f7f4ee", fg: "#111111" },
    outlineOpacity: 0.6,
    line: col("#cfcac0"),
    dim: col("#3b3b3b"),
    key0: col("#bdb9b1"),
    hover: col("#e6e2da"),
    selected: col("#ffffff"),
    truth: col("#f7f4ee"),
    truthOn: col("#ffffff"),
  },
  light: {
    stage: "#ebe4d4",
    face: "#fbf7ee",
    band: "rgba(23,35,28,.06)",
    bandLine: "rgba(23,35,28,.7)",
    number: "#17231c",
    name: "#17231c",
    meta: "#4d5a50",
    frame: "rgba(23,35,28,.22)",
    cap: "#f1ead9",
    capTitle: "#17231c",
    popularPill: { bg: "#17231c", fg: "#f3eee2" },
    outlineOpacity: 0.85,
    line: col("#3f5a4a"),
    dim: col("#d3d6ca"),
    key0: col("#5c665d"),
    hover: col("#34433a"),
    selected: col("#000000"),
    truth: col("#17231c"),
    truthOn: col("#000000"),
  },
};
type Palette = (typeof PALETTES)["dark"];

const LIFT = { line: 0.002, truth: 0.004, overlay: 0.006 };
const FOV = 35;
const TILT = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.38, -0.32, 0, "XYZ"));

/* ------------------------------------------------------------- geometry */

type Ribbon = { pos: Float32Array; nor: Float32Array; idx: Uint32Array; v: number; i: number };

function newRibbon(quads: number): Ribbon {
  return {
    pos: new Float32Array(quads * 12),
    nor: new Float32Array(quads * 12),
    idx: new Uint32Array(quads * 6),
    v: 0,
    i: 0,
  };
}

/** Adds one axis-aligned segment as a flat quad of half-width hw, extended at both ends so corners meet. */
function addSegment(r: Ribbon, f: Face, a: Vec2, b: Vec2, hw: number, lift: number) {
  const horizontal = Math.abs(a[1] - b[1]) < 1e-9;
  const x0 = Math.min(a[0], b[0]) - hw;
  const x1 = Math.max(a[0], b[0]) + hw;
  const y0 = Math.min(a[1], b[1]) - hw;
  const y1 = Math.max(a[1], b[1]) + hw;
  const pts = horizontal
    ? [facePoint(f, x0, a[1] - hw, lift), facePoint(f, x1, a[1] - hw, lift), facePoint(f, x1, a[1] + hw, lift), facePoint(f, x0, a[1] + hw, lift)]
    : [facePoint(f, a[0] - hw, y0, lift), facePoint(f, a[0] + hw, y0, lift), facePoint(f, a[0] + hw, y1, lift), facePoint(f, a[0] - hw, y1, lift)];
  const base = r.v;
  for (const p of pts) {
    r.pos.set(p, r.v * 3);
    r.nor.set(f.n, r.v * 3);
    r.v++;
  }
  r.idx.set([base, base + 1, base + 2, base, base + 2, base + 3], r.i);
  r.i += 6;
}

function toGeometry(r: Ribbon, withColor: boolean): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(r.pos.subarray(0, r.v * 3), 3));
  g.setAttribute("normal", new THREE.BufferAttribute(r.nor.subarray(0, r.v * 3), 3));
  if (withColor) g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(r.v * 3), 3));
  g.setIndex(new THREE.BufferAttribute(r.idx.subarray(0, r.i), 1));
  g.computeBoundingSphere();
  return g;
}

const lineHalfWidth = (cell: number) => cell * 0.22;

/** One merged mesh for every answer; `start[i]..start[i+1]` are answer i's vertices. */
function buildAnswerGeometry(layout: Layout) {
  const corners = layout.paths.map((p, i) => pathCorners(layout.grids[layout.faceOf[i]], p));
  const quads = corners.reduce((n, c) => n + Math.max(1, c.length - 1), 0);
  const r = newRibbon(quads);
  const start = new Uint32Array(corners.length + 1);
  corners.forEach((pts, i) => {
    const fi = layout.faceOf[i];
    const g = layout.grids[fi];
    const face = layout.shape.faces[fi];
    start[i] = r.v;
    for (let k = 1; k < pts.length; k++) addSegment(r, face, pts[k - 1], pts[k], lineHalfWidth(g.cell), LIFT.line);
  });
  start[corners.length] = r.v;
  return { geometry: toGeometry(r, true), start };
}

/** Thicker copy of a few answers, drawn on top to make hover / selection obvious at any density. */
function buildOverlay(layout: Layout, answers: number[]) {
  const list = answers.filter((a) => a >= 0 && a < layout.paths.length);
  if (!list.length) return null;
  const all = list.map((a) => pathCorners(layout.grids[layout.faceOf[a]], layout.paths[a]));
  const r = newRibbon(all.reduce((n, c) => n + c.length, 0));
  all.forEach((pts, k) => {
    const fi = layout.faceOf[list[k]];
    const hw = Math.max(layout.grids[fi].cell * 0.36, 0.009);
    for (let j = 1; j < pts.length; j++) addSegment(r, layout.shape.faces[fi], pts[j - 1], pts[j], hw, LIFT.overlay);
  });
  return toGeometry(r, false);
}

function buildTruthGeometry(layout: Layout, widthScale: number, lift: number) {
  const r = newRibbon(layout.truth.reduce((n, t) => n + t.pts.length, 0));
  for (const { face, pts } of layout.truth) {
    const hw = Math.min(0.022, Math.max(0.008, layout.grids[face].cell * 0.32)) * widthScale;
    for (let k = 1; k < pts.length; k++) addSegment(r, layout.shape.faces[face], pts[k - 1], pts[k], hw, lift);
  }
  return toGeometry(r, false);
}

type PaintState = { showTruth: boolean; hovered: number; selected: number; pal: Palette };

function answerColor(i: number, key0: Uint8Array, st: PaintState) {
  const C = st.pal;
  if (i === st.hovered) return C.hover;
  if (i === st.selected) return C.selected;
  return st.showTruth ? (key0[i] ? C.key0 : C.dim) : C.line;
}

/**
 * Writes answer vertex colours. With `prev` (same geometry, same truth mode)
 * only the answers whose hover/selection changed are rewritten and uploaded,
 * so hovering stays cheap at 10,000 answers.
 */
function paintAnswers(
  geometry: THREE.BufferGeometry,
  start: Uint32Array,
  key0: Uint8Array,
  st: PaintState,
  prev: PaintState | null,
) {
  const attr = geometry.getAttribute("color") as THREE.BufferAttribute;
  const arr = attr.array as Float32Array;
  const n = start.length - 1;
  const paint = (i: number) => {
    if (i < 0 || i >= n) return;
    const c = answerColor(i, key0, st);
    for (let v = start[i]; v < start[i + 1]; v++) {
      arr[v * 3] = c.r;
      arr[v * 3 + 1] = c.g;
      arr[v * 3 + 2] = c.b;
    }
    if (prev) attr.addUpdateRange(start[i] * 3, (start[i + 1] - start[i]) * 3);
  };
  attr.clearUpdateRanges();
  if (prev && prev.showTruth === st.showTruth && prev.pal === st.pal) {
    new Set([prev.hovered, prev.selected, st.hovered, st.selected]).forEach(paint);
  } else {
    for (let i = 0; i < n; i++) paint(i);
  }
  attr.needsUpdate = true;
}

/* -------------------------------------------------------------- textures */

const SERIF_FONT = '"Instrument Serif", Georgia, serif';
const SANS_FONT = '"Barlow", system-ui, sans-serif';

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number, maxLines: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width > width && line) {
      lines.push(line);
      line = w;
    } else line = next;
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] += "…";
    return kept;
  }
  return lines;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function faceTexture(face: Face, info: FaceInfo, index: number, maxAniso: number, P: Palette): THREE.CanvasTexture {
  const scale = 1000 / Math.max(face.width, face.height);
  const W = Math.round(face.width * scale);
  const H = Math.round(face.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = P.face;
  ctx.fillRect(0, 0, W, H);

  // Header band (canvas y grows downwards; face y grows upwards).
  const headerH = (face.header.y1 - face.header.y0) * scale;
  ctx.fillStyle = P.band;
  ctx.fillRect(0, 0, W, headerH);
  ctx.fillStyle = P.bandLine;
  ctx.fillRect(0, headerH - 3, W, 3);

  const pad = Math.round(W * 0.05);
  const u = Math.min(headerH / 150, W / 480); // type scale follows the band size
  ctx.textBaseline = "top";
  ctx.fillStyle = P.number;
  ctx.font = `italic ${Math.round(40 * u)}px ${SERIF_FONT}`;
  ctx.fillText(String(index + 1).padStart(2, "0"), pad, pad * 0.8);

  // Claim pill, top right.
  const claim = info.claim === "popular" ? P.popularPill : CLAIM_COLORS[info.claim];
  ctx.font = `700 ${Math.round(19 * u)}px ${SANS_FONT}`;
  const label = info.claimLabel.toUpperCase();
  const tw = ctx.measureText(label).width;
  const ph = Math.round(32 * u);
  const pw = tw + ph;
  roundRect(ctx, W - pad - pw, pad * 0.8, pw, ph, ph / 2);
  ctx.fillStyle = claim.bg;
  ctx.fill();
  ctx.fillStyle = claim.fg;
  ctx.textBaseline = "middle";
  ctx.fillText(label, W - pad - pw + ph / 2, pad * 0.8 + ph / 2 + 1);

  // Group name, wrapped.
  ctx.textBaseline = "top";
  ctx.fillStyle = P.name;
  const nameSize = Math.round(42 * u);
  ctx.font = `italic ${nameSize}px ${SERIF_FONT}`;
  const lines = wrap(ctx, info.name, W - pad * 2, 2);
  let y = pad * 0.8 + Math.round(52 * u);
  for (const l of lines) {
    ctx.fillText(l, pad, y);
    y += nameSize * 1.05;
  }
  ctx.fillStyle = P.meta;
  ctx.font = `${Math.round(21 * u)}px ${SANS_FONT}`;
  ctx.fillText(`${info.count.toLocaleString("en-US")} people · ${Math.round(info.pct)}%`, pad, y + 6 * u);

  // Thin frame around the face.
  ctx.strokeStyle = P.frame;
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, W - 4, H - 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function capTexture(title: string, maxAniso: number, P: Palette): THREE.CanvasTexture {
  const S = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = S;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = P.cap;
  ctx.fillRect(0, 0, S, S);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = P.meta;
  ctx.font = `700 34px ${SANS_FONT}`;
  ctx.fillText("T O P I C", S / 2, S * 0.36);
  ctx.fillStyle = P.capTitle;
  ctx.font = `italic 86px ${SERIF_FONT}`;
  const lines = wrap(ctx, title, S * 0.62, 3);
  lines.forEach((l, i) => ctx.fillText(l, S / 2, S * 0.5 + (i - (lines.length - 1) / 2) * 96));
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/** Re-renders canvas textures once the web fonts are available. */
function useFontsReady() {
  const [ready, setReady] = useState(0);
  useEffect(() => {
    let alive = true;
    Promise.all([
      document.fonts.load(`italic 40px ${SERIF_FONT}`),
      document.fonts.load(`700 20px ${SANS_FONT}`),
      document.fonts.load(`20px ${SANS_FONT}`),
    ])
      .catch(() => undefined)
      .then(() => alive && setReady((n) => n + 1));
    return () => {
      alive = false;
    };
  }, []);
  return ready;
}

/* ----------------------------------------------------------------- scene */

function faceMatrix(f: Face) {
  const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(...f.u), new THREE.Vector3(...f.v), new THREE.Vector3(...f.n));
  m.setPosition(...f.center);
  return m;
}

/** Orientation that shows face i straight on (then tilted a little so it still reads as 3D). */
function sideQuaternion(f: Face) {
  const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(...f.u), new THREE.Vector3(...f.v), new THREE.Vector3(...f.n));
  return TILT.clone().multiply(new THREE.Quaternion().setFromRotationMatrix(m).invert());
}

function Shape3D({
  layout,
  topicTitle,
  faces,
  key0,
  showTruth,
  hovered,
  selected,
  faceMeshes,
  theme,
}: Pick<SceneProps, "layout" | "topicTitle" | "faces" | "key0" | "showTruth" | "hovered" | "selected" | "theme"> & {
  faceMeshes: RefObject<THREE.Mesh[]>;
}) {
  const invalidate = useThree((s) => s.invalidate);
  const gl = useThree((s) => s.gl);
  const fontsReady = useFontsReady();
  const P = PALETTES[theme];
  const shape = layout.shape;

  const answers = useMemo(() => buildAnswerGeometry(layout), [layout]);
  const truthCore = useMemo(() => buildTruthGeometry(layout, 1, LIFT.truth), [layout]);
  const truthHalo = useMemo(() => buildTruthGeometry(layout, 2.6, LIFT.truth - 0.0005), [layout]);
  const overlay = useMemo(() => buildOverlay(layout, [selected, hovered]), [layout, selected, hovered]);
  const outline = useMemo(() => {
    const pts: number[] = [];
    for (const f of shape.faces) {
      const w = f.width / 2;
      const h = f.height / 2;
      const c = [facePoint(f, -w, -h), facePoint(f, w, -h), facePoint(f, w, h), facePoint(f, -w, h)];
      for (let i = 0; i < 4; i++) pts.push(...c[i], ...c[(i + 1) % 4]);
    }
    return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  }, [shape]);
  const textures = useMemo(() => {
    void fontsReady;
    const aniso = gl.capabilities.getMaxAnisotropy();
    return {
      faces: shape.faces.map((f, i) => faceTexture(f, faces[i], i, aniso, P)),
      cap: shape.caps ? capTexture(topicTitle, aniso, P) : null,
    };
  }, [shape, faces, topicTitle, gl, fontsReady, P]);

  // What the colour buffer currently shows, so hover changes only repaint two answers.
  const painted = useRef<{ geometry: THREE.BufferGeometry; st: PaintState } | null>(null);
  useEffect(() => {
    const st = { showTruth, hovered, selected, pal: P };
    const prev = painted.current?.geometry === answers.geometry ? painted.current.st : null;
    paintAnswers(answers.geometry, answers.start, key0, st, prev);
    painted.current = { geometry: answers.geometry, st };
    invalidate();
  }, [answers, key0, showTruth, hovered, selected, P, invalidate]);

  // Free GPU memory when the data or shape changes.
  useEffect(() => () => answers.geometry.dispose(), [answers]);
  useEffect(() => () => truthCore.dispose(), [truthCore]);
  useEffect(() => () => truthHalo.dispose(), [truthHalo]);
  useEffect(() => () => overlay?.dispose(), [overlay]);
  useEffect(() => () => outline.dispose(), [outline]);
  useEffect(
    () => () => {
      textures.faces.forEach((t) => t.dispose());
      textures.cap?.dispose();
    },
    [textures],
  );
  useEffect(() => invalidate(), [overlay, textures, showTruth, invalidate]);

  const caps = shape.caps;
  const hoverIsSelected = hovered >= 0 && hovered === selected;

  return (
    <>
      {shape.faces.map((f, i) => (
        <mesh
          key={`${shape.kind}-${i}`}
          ref={(m) => {
            if (m) faceMeshes.current[i] = m;
          }}
          matrix={faceMatrix(f)}
          matrixAutoUpdate={false}
          userData={{ face: i }}
        >
          <planeGeometry args={[f.width, f.height]} />
          <meshLambertMaterial map={textures.faces[i]} />
        </mesh>
      ))}
      {caps &&
        [1, -1].map((s) => (
          <mesh key={s} position={[0, (s * caps.height) / 2, 0]} rotation={[(-s * Math.PI) / 2, 0, 0]}>
            <circleGeometry args={[caps.radius, 6]} />
            <meshLambertMaterial map={textures.cap} />
          </mesh>
        ))}
      <mesh geometry={answers.geometry}>
        <meshLambertMaterial vertexColors />
      </mesh>
      <mesh geometry={truthHalo} visible={showTruth}>
        <meshBasicMaterial color={P.truthOn} transparent opacity={0.28} depthWrite={false} />
      </mesh>
      <mesh geometry={truthCore}>
        <meshBasicMaterial color={showTruth ? P.truthOn : P.truth} />
      </mesh>
      {overlay && (
        <mesh geometry={overlay}>
          <meshBasicMaterial color={hoverIsSelected || hovered < 0 ? P.selected : P.hover} />
        </mesh>
      )}
      <lineSegments geometry={outline}>
        <lineBasicMaterial color={P.selected} transparent opacity={P.outlineOpacity} />
      </lineSegments>
    </>
  );
}

/* ------------------------------------------------------------ controller */

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

function Controller({
  layout,
  root,
  faceMeshes,
  reducedMotion,
  apiRef,
  onHover,
  onPickAnswer,
  onPickFace,
  onFrontFace,
}: Pick<
  SceneProps,
  "layout" | "reducedMotion" | "apiRef" | "onHover" | "onPickAnswer" | "onPickFace" | "onFrontFace"
> & { root: RefObject<THREE.Group | null>; faceMeshes: RefObject<THREE.Mesh[]> }) {
  // Three objects are read through get() so React's rules don't treat them as immutable hook values.
  const get = useThree((s) => s.get);
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  const getCamera = () => get().camera as THREE.PerspectiveCamera;

  // Mutable interaction state lives in one ref: it changes every frame and must not re-render React.
  const st = useRef({
    vel: new THREE.Vector3(), // axis * radians per ms
    anim: null as null | { from: THREE.Quaternion; to: THREE.Quaternion; t0: number; dur: number },
    zoom: 1,
    zoomTarget: 1,
    front: -1,
    hover: -1,
  });

  // Latest props for the long-lived DOM listeners.
  const props = useRef({ layout, reducedMotion, onHover, onPickAnswer, onPickFace, onFrontFace });
  useEffect(() => {
    props.current = { layout, reducedMotion, onHover, onPickAnswer, onPickFace, onFrontFace };
  });

  const fitDistance = () => {
    const r = layout.shape.radius * 1.08;
    const vHalf = THREE.MathUtils.degToRad(FOV / 2);
    const hHalf = Math.atan(Math.tan(vHalf) * (size.width / Math.max(1, size.height)));
    return Math.max(r / Math.sin(vHalf), r / Math.sin(hHalf));
  };

  // Start each layout facing side 1, and re-fit the camera when the stage resizes.
  useEffect(() => {
    root.current?.quaternion.copy(sideQuaternion(layout.shape.faces[0]));
    st.current.vel.set(0, 0, 0);
    st.current.anim = null;
    st.current.front = -1;
    invalidate();
  }, [layout.shape, root, invalidate]);

  useEffect(() => {
    const cam = getCamera();
    cam.position.set(0, 0, fitDistance() * st.current.zoom);
    cam.updateProjectionMatrix();
    invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fitDistance only depends on these
  }, [size.width, size.height, layout.shape]);

  useEffect(() => {
    const s = st.current;
    const animateTo = (to: THREE.Quaternion) => {
      const q = root.current?.quaternion;
      if (!q) return;
      s.vel.set(0, 0, 0);
      if (props.current.reducedMotion) {
        q.copy(to);
        s.anim = null;
      } else s.anim = { from: q.clone(), to, t0: performance.now(), dur: 750 };
      invalidate();
    };
    const setZoom = (z: number) => {
      s.zoomTarget = THREE.MathUtils.clamp(z, 0.28, 2.2);
      if (props.current.reducedMotion) s.zoom = s.zoomTarget;
      invalidate();
    };
    apiRef.current = {
      goToSide: (i) => animateTo(sideQuaternion(props.current.layout.shape.faces[i])),
      zoomBy: (f) => setZoom(s.zoomTarget * f),
      nudge: (ax, ay) => {
        const q = root.current?.quaternion;
        if (!q) return;
        const d = new THREE.Quaternion().setFromEuler(new THREE.Euler(ax, ay, 0));
        animateTo(d.multiply(s.anim ? s.anim.to : q.clone()));
      },
      reset: () => {
        setZoom(1);
        animateTo(sideQuaternion(props.current.layout.shape.faces[Math.max(0, s.front)]));
      },
    };
    return () => {
      apiRef.current = null;
    };
  }, [apiRef, root, invalidate]);

  // Pointer, wheel and pinch input on the canvas element.
  useEffect(() => {
    const el = get().gl.domElement;
    const cam = getCamera();
    const s = st.current;
    const raycaster = new THREE.Raycaster();
    const pointers = new Map<number, { x: number; y: number }>();
    let drag: null | { id: number; x0: number; y0: number; lx: number; ly: number; lt: number; moved: boolean; touch: boolean } =
      null;
    let pinch = 0;

    const pick = (clientX: number, clientY: number, touch: boolean) => {
      const g = root.current;
      if (!g) return null;
      g.updateMatrixWorld();
      const rect = el.getBoundingClientRect();
      const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(ndc, cam);
      const hit = raycaster.intersectObjects(faceMeshes.current.filter(Boolean), false)[0];
      if (!hit) return null;
      const face = hit.object.userData.face as number;
      const { layout: L } = props.current;
      const f = L.shape.faces[face];
      const p = g.worldToLocal(hit.point.clone());
      const d = new THREE.Vector3(p.x - f.center[0], p.y - f.center[1], p.z - f.center[2]);
      const x = d.dot(new THREE.Vector3(...f.u));
      const y = d.dot(new THREE.Vector3(...f.v));
      if (y > f.header.y0) return { face, answer: -1 };
      // Pick radius: a few screen pixels, converted to world units at the hit distance.
      const worldPerPx = (2 * hit.distance * Math.tan(THREE.MathUtils.degToRad(FOV / 2))) / rect.height;
      const grid = L.grids[face];
      const radius = Math.max(grid.cell * 0.5, (touch ? 12 : 5) * worldPerPx);
      return { face, answer: pickAnswer(grid, x, y, radius) };
    };

    const setHover = (a: number, x: number, y: number) => {
      if (a !== s.hover || a >= 0) props.current.onHover(a, x, y);
      s.hover = a;
      el.style.cursor = drag?.moved ? "grabbing" : a >= 0 ? "pointer" : "grab";
    };

    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      el.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      s.vel.set(0, 0, 0);
      s.anim = null;
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinch = Math.hypot(a.x - b.x, a.y - b.y);
        if (drag) drag.moved = true; // a pinch is never a tap
        return;
      }
      drag = {
        id: e.pointerId,
        x0: e.clientX,
        y0: e.clientY,
        lx: e.clientX,
        ly: e.clientY,
        lt: performance.now(),
        moved: false,
        touch: e.pointerType !== "mouse",
      };
    };

    const onMove = (e: PointerEvent) => {
      if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch > 0 && d > 0) {
          s.zoomTarget = s.zoom = THREE.MathUtils.clamp(s.zoom * (pinch / d), 0.28, 2.2);
          invalidate();
        }
        pinch = d;
        return;
      }
      if (!drag || drag.id !== e.pointerId) {
        if (e.pointerType === "mouse" && pointers.size === 0) {
          const hit = pick(e.clientX, e.clientY, false);
          setHover(hit?.answer ?? -1, e.clientX, e.clientY);
        }
        return;
      }
      const dx = e.clientX - drag.lx;
      const dy = e.clientY - drag.ly;
      if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > (drag.touch ? 10 : 5)) {
        drag.moved = true;
        setHover(-1, e.clientX, e.clientY);
      }
      if (!drag.moved) return;
      const len = Math.hypot(dx, dy);
      const now = performance.now();
      if (len > 0 && root.current) {
        // Rotate around the screen axis perpendicular to the drag: any direction works.
        const axis = new THREE.Vector3(dy, dx, 0).normalize();
        const angle = (len / Math.max(200, el.clientHeight)) * Math.PI * 1.1;
        root.current.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(axis, angle));
        const dt = Math.max(1, now - drag.lt);
        s.vel.lerp(axis.multiplyScalar(angle / dt), 0.6);
        invalidate();
      }
      drag.lx = e.clientX;
      drag.ly = e.clientY;
      drag.lt = now;
      el.style.cursor = "grabbing";
    };

    const onUp = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinch = 0;
      if (!drag || drag.id !== e.pointerId) return;
      const d = drag;
      drag = null;
      if (!d.moved) {
        s.vel.set(0, 0, 0);
        const hit = pick(e.clientX, e.clientY, d.touch);
        if (!hit) return;
        if (hit.answer >= 0) {
          props.current.onPickAnswer(hit.answer);
          if (d.touch) props.current.onHover(hit.answer, e.clientX, e.clientY);
        } else {
          props.current.onPickFace(hit.face);
          if (d.touch) props.current.onHover(-1, 0, 0);
        }
        return;
      }
      // Keep spinning after release unless the pointer had stopped, or motion is reduced.
      if (props.current.reducedMotion || performance.now() - d.lt > 80) s.vel.set(0, 0, 0);
      el.style.cursor = "grab";
      invalidate();
    };

    const onLeave = () => {
      if (!drag) setHover(-1, 0, 0);
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      s.zoomTarget = THREE.MathUtils.clamp(s.zoomTarget * Math.exp(delta * 0.0015), 0.28, 2.2);
      if (props.current.reducedMotion) s.zoom = s.zoomTarget;
      invalidate();
    };

    el.style.touchAction = "none";
    el.style.cursor = "grab";
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    el.addEventListener("pointerleave", onLeave);
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
      el.removeEventListener("pointerleave", onLeave);
      el.removeEventListener("wheel", onWheel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- getCamera reads from the stable get()
  }, [get, root, faceMeshes, invalidate]);

  const tmp = useMemo(() => ({ n: new THREE.Vector3(), q: new THREE.Quaternion() }), []);

  useFrame((state, delta) => {
    const cam = state.camera as THREE.PerspectiveCamera;
    const g = root.current;
    if (!g) return;
    const s = st.current;
    const ms = Math.min(delta * 1000, 50);
    let busy = false;

    if (s.anim) {
      const t = Math.min(1, (performance.now() - s.anim.t0) / s.anim.dur);
      g.quaternion.slerpQuaternions(s.anim.from, s.anim.to, ease(t));
      if (t >= 1) s.anim = null;
      busy = true;
    } else if (s.vel.lengthSq() > 1e-10) {
      const speed = s.vel.length();
      tmp.q.setFromAxisAngle(tmp.n.copy(s.vel).divideScalar(speed), speed * ms);
      g.quaternion.premultiply(tmp.q);
      s.vel.multiplyScalar(Math.exp(-ms / 320));
      if (s.vel.lengthSq() < 4e-10) s.vel.set(0, 0, 0);
      busy = true;
    }

    if (Math.abs(s.zoom - s.zoomTarget) > 1e-4) {
      s.zoom += (s.zoomTarget - s.zoom) * Math.min(1, ms / 90);
      busy = true;
    } else s.zoom = s.zoomTarget;
    const dist = fitDistance() * s.zoom;
    if (Math.abs(cam.position.z - dist) > 1e-5) {
      cam.position.set(0, 0, dist);
      cam.near = Math.max(0.05, dist - 4);
      cam.far = dist + 4;
      cam.updateProjectionMatrix();
    }

    // Report which side faces the viewer.
    let front = 0;
    let best = -Infinity;
    props.current.layout.shape.faces.forEach((f, i) => {
      const z = tmp.n.set(...f.n).applyQuaternion(g.quaternion).z;
      if (z > best) {
        best = z;
        front = i;
      }
    });
    if (front !== s.front) {
      s.front = front;
      props.current.onFrontFace(front);
    }
    if (busy) invalidate();
  });

  return null;
}

/* ------------------------------------------------------------------ root */

export default function ExploreScene(props: SceneProps) {
  const root = useRef<THREE.Group>(null);
  const faceMeshes = useRef<THREE.Mesh[]>([]);
  return (
    <Canvas
      frameloop="demand"
      flat
      dpr={[1, 2]}
      camera={{ fov: FOV, position: [0, 0, 7], near: 0.1, far: 30 }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      fallback={
        <p style={{ padding: 24, color: "var(--fg2)" }}>
          Your browser can&apos;t show the 3D view (WebGL is off). You can still browse every group in the panel.
        </p>
      }
      style={{ position: "absolute", inset: 0 }}
    >
      <color attach="background" args={[PALETTES[props.theme].stage]} />
      <ambientLight intensity={1.9} />
      <directionalLight position={[2.5, 3.5, 6]} intensity={1.5} />
      <group ref={root}>
        <Shape3D
          layout={props.layout}
          topicTitle={props.topicTitle}
          faces={props.faces}
          key0={props.key0}
          showTruth={props.showTruth}
          hovered={props.hovered}
          selected={props.selected}
          theme={props.theme}
          faceMeshes={faceMeshes}
        />
      </group>
      <Controller
        layout={props.layout}
        root={root}
        faceMeshes={faceMeshes}
        reducedMotion={props.reducedMotion}
        apiRef={props.apiRef}
        onHover={props.onHover}
        onPickAnswer={props.onPickAnswer}
        onPickFace={props.onPickFace}
        onFrontFace={props.onFrontFace}
      />
    </Canvas>
  );
}
