"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, Line, useTexture } from "@react-three/drei";
import { useRouter } from "next/navigation";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { seededRandom } from "@/data/topics/answers";

/**
 * One level of the tower: a viewpoint group (pct of all answers, lit = share of
 * its answers that mention the hard truth), or the summit (truth: the hard truth).
 */
export type Level = { label: string; pct: number; lit: number; href: string; color: string; truth?: boolean };
/** Where a level's label goes, in CSS pixels from the canvas's top left (wide screens only). */
export type LabelSpot = { i: number; x: number; y: number };

type SceneProps = {
  levels: Level[];
  still: boolean;
  /** Index into `levels` of the hovered level (tier, label or summit), shared with the labels outside the canvas. */
  hover: number | null;
  onHover: (i: number | null) => void;
  onLabels: (spots: LabelSpot[]) => void;
  onReady: () => void;
};

/* ------------------------------------------------------------------ beam */

/*
 * A beam is a flat quad drawn with additive blending: bright in the middle,
 * soft at the edges, narrow where it starts and wider further out,
 * fading in at the start and out at the end, with a slow shimmer.
 */
const beamVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const beamFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uTime;
  uniform float uTaper;
  uniform float uFadeIn;
  varying vec2 vUv;
  void main() {
    float along = vUv.x;
    float spread = mix(uTaper, 1.0, along);
    float d = abs(vUv.y - 0.5) * 2.0 / spread;
    if (d > 1.0) discard;
    float core = exp(-d * d * 5.0) + 0.6 * exp(-d * d * 40.0);
    float fade = smoothstep(0.0, uFadeIn, along) * (1.0 - smoothstep(0.45, 1.0, along));
    float shimmer = 0.88 + 0.12 * sin(along * 36.0 - uTime * 2.2);
    float a = core * fade * shimmer * uOpacity;
    gl_FragColor = vec4(uColor * a, a);
  }
`;

function Beam({
  from,
  angle,
  length,
  width,
  color,
  opacity,
  taper = 0.25,
  fadeIn = 0.06,
  time,
}: {
  from: THREE.Vector2;
  angle: number;
  length: number;
  width: number;
  color: string;
  opacity: number;
  taper?: number;
  fadeIn?: number;
  time: React.RefObject<number>;
}) {
  const mat = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
      uTime: { value: 0 },
      uTaper: { value: taper },
      uFadeIn: { value: fadeIn },
    }),
    // Created once; opacity and time are updated every frame below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [color, taper, fadeIn],
  );
  useFrame(() => {
    const m = mat.current;
    if (!m) return;
    m.uniforms.uTime.value = time.current ?? 0;
    // Ease towards the target so hovering brightens a ray smoothly.
    m.uniforms.uOpacity.value += (opacity - m.uniforms.uOpacity.value) * 0.15;
  });
  const cx = from.x + (Math.cos(angle) * length) / 2;
  const cy = from.y + (Math.sin(angle) * length) / 2;
  return (
    <mesh position={[cx, cy, -0.05]} rotation={[0, 0, angle]} renderOrder={1}>
      <planeGeometry args={[length, width]} />
      <shaderMaterial
        ref={mat}
        vertexShader={beamVertex}
        fragmentShader={beamFragment}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  );
}

/* ------------------------------------------------------------------ glow */

const glowFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    float d = length(vUv - 0.5) * 2.0;
    float a = pow(max(0.0, 1.0 - d), 2.4) * uOpacity;
    gl_FragColor = vec4(uColor * a, a);
  }
`;

function Glow({ position, size, color, opacity }: { position: [number, number, number]; size: number; color: string; opacity: number }) {
  const uniforms = useMemo(() => ({ uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity } }), [color, opacity]);
  return (
    <mesh position={position}>
      <planeGeometry args={[size, size]} />
      <shaderMaterial
        vertexShader={beamVertex}
        fragmentShader={glowFragment}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  );
}

/* ------------------------------------------------------------------- sun */

const sunFragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uTime;
  varying vec2 vUv;
  void main() {
    vec2 c = vUv - 0.5;
    float d = length(c) * 2.0;
    // Photo of the sun inside the disc, a soft corona outside it.
    vec3 photo = texture2D(uMap, 0.5 + c * 1.9).rgb * 1.35;
    float disc = 1.0 - smoothstep(0.49, 0.53, d);
    float corona = pow(max(0.0, 1.0 - d), 1.6) * (0.9 + 0.1 * sin(uTime * 0.8));
    vec3 col = photo * disc + vec3(1.0, 0.55, 0.25) * corona * 0.55;
    float a = max(disc, corona * 0.55);
    gl_FragColor = vec4(col, a);
  }
`;

/** The sun Icarus flew toward: NASA's photo of it, with a glowing corona. */
function Sun({ position, radius, time }: { position: [number, number, number]; radius: number; time: React.RefObject<number> }) {
  const map = useTexture("/assets/images/nasa-sdo-sun-disc.jpg");
  const mat = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(() => ({ uMap: { value: map }, uTime: { value: 0 } }), [map]);
  const spin = useRef<THREE.Mesh>(null);
  useFrame(() => {
    if (mat.current) mat.current.uniforms.uTime.value = time.current ?? 0;
    if (spin.current) spin.current.rotation.z = (time.current ?? 0) * 0.01;
  });
  return (
    <mesh ref={spin} position={position}>
      <planeGeometry args={[radius * 4, radius * 4]} />
      <shaderMaterial ref={mat} vertexShader={beamVertex} fragmentShader={sunFragment} uniforms={uniforms} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
    </mesh>
  );
}

/* --------------------------------------------------------------- feathers */

/** A feather outline: a curved vane on either side of a quill. */
function featherShape() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.5);
  s.bezierCurveTo(0.09, -0.3, 0.13, 0.1, 0.02, 0.5);
  s.bezierCurveTo(-0.07, 0.25, -0.1, -0.15, 0, -0.5);
  return new THREE.ShapeGeometry(s, 8);
}

/** Wax feathers from Icarus's wings, drifting down through the light. */
function Feathers({ count, area, still }: { count: number; area: [number, number]; still: boolean }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const geometry = useMemo(() => featherShape(), []);
  const state = useMemo(() => {
    const rand = seededRandom(11);
    return Array.from({ length: count }, () => ({
      x: (rand() - 0.5) * area[0],
      y: (rand() - 0.5) * area[1],
      z: -1 - rand() * 2.5,
      fall: 0.12 + rand() * 0.22,
      sway: rand() * Math.PI * 2,
      spin: (rand() - 0.5) * 1.2,
      size: 0.2 + rand() * 0.28,
    }));
  }, [count, area]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const t = useRef(0);
  useFrame((_, dt) => {
    const m = mesh.current;
    if (!m) return;
    const step = still ? 0 : Math.min(dt, 0.05);
    t.current += step;
    const bottom = -area[1] / 2 - 1;
    state.forEach((f, i) => {
      f.y -= f.fall * step;
      if (f.y < bottom) f.y = area[1] / 2 + 1;
      const swing = Math.sin(t.current * 0.9 + f.sway);
      dummy.position.set(f.x + swing * 0.35, f.y, f.z);
      dummy.rotation.set(swing * 0.5, t.current * f.spin, 0.6 + swing * 0.7);
      dummy.scale.setScalar(f.size);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[geometry, undefined, count]} frustumCulled={false}>
      <meshBasicMaterial color="#f6e7cf" transparent opacity={0.22} side={THREE.DoubleSide} depthWrite={false} />
    </instancedMesh>
  );
}

/* ------------------------------------------------------------------ dust */

/** Specks of dust drifting through the light. */
function Dust({ count, spread, still }: { count: number; spread: [number, number]; still: boolean }) {
  const points = useRef<THREE.Points>(null);
  const [geometry, speeds] = useMemo(() => {
    const rand = seededRandom(7);
    const pos = new Float32Array(count * 3);
    const sp = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (rand() - 0.5) * spread[0];
      pos[i * 3 + 1] = (rand() - 0.5) * spread[1];
      pos[i * 3 + 2] = (rand() - 0.5) * 3;
      sp[i] = 0.04 + rand() * 0.12;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return [g, sp];
  }, [count, spread]);
  useFrame((_, dt) => {
    if (still || !points.current) return;
    const attr = points.current.geometry.getAttribute("position") as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const top = spread[1] / 2;
    for (let i = 0; i < count; i++) {
      arr[i * 3 + 1] += speeds[i] * Math.min(dt, 0.05);
      arr[i * 3] += Math.sin((arr[i * 3 + 1] + i) * 0.7) * 0.002;
      if (arr[i * 3 + 1] > top) arr[i * 3 + 1] = -top;
    }
    attr.needsUpdate = true;
  });
  return (
    <points ref={points} geometry={geometry}>
      <pointsMaterial size={0.035} color="#ffd9b8" transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} sizeAttenuation />
    </points>
  );
}

/* ----------------------------------------------------------------- stone */

/** A tileable brick-and-mortar texture drawn once on a canvas (no download). */
function makeStoneTexture() {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  const rand = seededRandom(5);
  g.fillStyle = "#a8977c";
  g.fillRect(0, 0, size, size);
  const rows = 10;
  const rh = size / rows;
  for (let r = 0; r < rows; r++) {
    let x = r % 2 ? -18 : 0;
    while (x < size) {
      const w = 26 + rand() * 22;
      const l = 205 + rand() * 45;
      g.fillStyle = `rgb(${l},${l * 0.92},${l * 0.8})`;
      g.fillRect(x + 1.5, r * rh + 1.5, w - 3, rh - 3);
      x += w;
    }
  }
  // Weathering: specks and darker streaks.
  for (let k = 0; k < 2600; k++) {
    const v = rand() < 0.5 ? 0 : 255;
    g.fillStyle = `rgba(${v},${v},${v},${0.04 + rand() * 0.06})`;
    g.fillRect(rand() * size, rand() * size, 1 + rand() * 2, 1 + rand() * 2);
  }
  for (let k = 0; k < 18; k++) {
    g.fillStyle = `rgba(40,28,18,${0.05 + rand() * 0.08})`;
    g.fillRect(rand() * size, 0, 2 + rand() * 6, size);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

/* ----------------------------------------------------------------- tower */

type Tier = { level: Level; i: number; y0: number; h: number; r: number; tint: THREE.Color };

const LOW_STONE = new THREE.Color("#fff6e6");
const HIGH_BRICK = new THREE.Color("#f0b49a");
const LIT = new THREE.Color("#e8964f");

/**
 * Lay out the tiers like Bruegel's tower: biggest group at the bottom, tiers
 * a little taller for bigger groups, each one stepping back from the one below,
 * pale stone low down turning to red brick near the top.
 */
function layoutTiers(levels: Level[], height: number, base: number) {
  const groups = levels.filter((l) => !l.truth).map((level, i) => ({ level, i })).sort((a, b) => b.level.pct - a.level.pct);
  const n = groups.length;
  const weights = groups.map((g) => 0.8 + (0.4 * g.level.pct * n) / 100);
  const sum = weights.reduce((a, b) => a + b, 0);
  const body = height * 0.88;
  let y = 0;
  const tiers: Tier[] = groups.map(({ level, i }, k) => {
    const h = (body * weights[k]) / sum;
    const t: Tier = { level, i, y0: y, h, r: base * (1 - 0.6 * (y / height)), tint: LOW_STONE.clone().lerp(HIGH_BRICK, k / Math.max(1, n - 1)) };
    y += h;
    return t;
  });
  return { tiers, top: y, topR: base * (1 - 0.6 * (y / height)) };
}

/** Places instances around a circle: one per column, facing outward. */
function useRing(count: number, place: (d: THREE.Object3D, ang: number, k: number) => void, deps: unknown[]) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const d = new THREE.Object3D();
    for (let k = 0; k < count; k++) {
      const ang = (k / count) * Math.PI * 2;
      d.position.set(0, 0, 0);
      d.rotation.set(0, ang, 0);
      d.scale.set(1, 1, 1);
      place(d, ang, k);
      d.updateMatrix();
      m.setMatrixAt(k, d.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return ref;
}

/**
 * One tier: a dark core behind an arcade of pillars and round arches, a plain
 * wall above, and a cornice whose top is the terrace. Some arches glow: the
 * answers in this group that mention the hard truth.
 */
function TierMesh({ tier, stone, hovered }: { tier: Tier; stone: THREE.Texture; hovered: boolean }) {
  const { y0, h, r, tint, level, i } = tier;
  const cols = Math.max(14, Math.round((Math.PI * 2 * r) / 0.24));
  const gap = (Math.PI * 2 * r) / cols;
  const archR = gap * 0.36;
  const pillarH = h * 0.5;
  const springY = h * 0.12 + pillarH;

  const map = useMemo(() => {
    const t = stone.clone();
    t.repeat.set(Math.max(2, Math.round(r * 4)), Math.max(1, h * 3));
    t.needsUpdate = true;
    return t;
  }, [stone, r, h]);
  // A new material on hover is cheap (same shader); it warms the stone in the group's colour.
  const mat = useMemo(
    () => new THREE.MeshStandardMaterial({ map, color: tint, roughness: 0.92, metalness: 0, emissive: new THREE.Color(level.color), emissiveIntensity: hovered ? 0.16 : 0 }),
    [map, tint, level.color, hovered],
  );
  const darkMat = useMemo(() => new THREE.MeshStandardMaterial({ map, color: new THREE.Color("#4a382a"), roughness: 1 }), [map]);
  useEffect(() => () => mat.dispose(), [mat]);
  useEffect(
    () => () => {
      map.dispose();
      darkMat.dispose();
    },
    [map, darkMat],
  );

  const pillars = useRing(cols, (d, ang) => d.position.set(Math.sin(ang) * r, h * 0.12 + pillarH / 2, Math.cos(ang) * r), [cols, r, h]);
  const arches = useRing(
    cols,
    (d, ang) => {
      const a = ang + Math.PI / cols;
      d.position.set(Math.sin(a) * (r + 0.005), springY, Math.cos(a) * (r + 0.005));
      d.rotation.set(0, a, 0);
    },
    [cols, r, h],
  );
  // Lit arches: a warm pane inside some openings.
  const litCount = Math.round(cols * Math.min(1, level.lit) * 0.4);
  const lit = useMemo(() => {
    const rand = seededRandom(31 + i * 7);
    const picks = new Set<number>();
    while (picks.size < litCount) picks.add(Math.floor(rand() * cols));
    return [...picks];
  }, [litCount, cols, i]);
  const panes = useRing(
    lit.length,
    (d, _ang, k) => {
      const a = ((lit[k] + 0.5) / cols) * Math.PI * 2;
      d.position.set(Math.sin(a) * r * 0.86, h * 0.12 + pillarH * 0.45, Math.cos(a) * r * 0.86);
      d.rotation.set(0, a, 0);
    },
    [lit, cols, r, h],
  );

  return (
    <group position={[0, y0, 0]}>
      {/* Plinth */}
      <mesh position={[0, h * 0.06, 0]} material={mat} castShadow receiveShadow>
        <cylinderGeometry args={[r + 0.02, r + 0.03, h * 0.12, 64]} />
      </mesh>
      {/* Dark core seen through the arches */}
      <mesh position={[0, h / 2, 0]} material={darkMat} receiveShadow>
        <cylinderGeometry args={[r * 0.85, r * 0.85, h, 48]} />
      </mesh>
      {/* Pillars */}
      <instancedMesh ref={pillars} args={[undefined, undefined, cols]} material={mat} castShadow receiveShadow>
        <boxGeometry args={[gap * 0.22, pillarH, 0.12]} />
      </instancedMesh>
      {/* Round arches between the pillars */}
      <instancedMesh ref={arches} args={[undefined, undefined, cols]} material={mat} castShadow>
        <torusGeometry args={[archR, gap * 0.08, 5, 12, Math.PI]} />
      </instancedMesh>
      {/* Wall above the arches */}
      <mesh position={[0, (springY + archR * 0.9 + h) / 2, 0]} material={mat} castShadow receiveShadow>
        <cylinderGeometry args={[r * 0.995, r, h - springY - archR * 0.9, 64, 1, true]} />
      </mesh>
      {/* Cornice: its top is the terrace */}
      <mesh position={[0, h - 0.025, 0]} material={mat} castShadow receiveShadow>
        <cylinderGeometry args={[r + 0.07, r + 0.05, 0.05, 64]} />
      </mesh>
      <instancedMesh ref={panes} args={[undefined, undefined, Math.max(1, lit.length)]} visible={lit.length > 0}>
        <planeGeometry args={[gap * 0.32, pillarH * 0.42]} />
        <meshBasicMaterial color={LIT} toneMapped={false} />
      </instancedMesh>
    </group>
  );
}

/** Rocky ground the tower is cut into. */
function Rock({ radius, stone }: { radius: number; stone: THREE.Texture }) {
  const geometry = useMemo(() => {
    const g = new THREE.CylinderGeometry(radius * 1.08, radius * 1.5, 0.6, 72, 4);
    const pos = g.getAttribute("position") as THREE.BufferAttribute;
    const rand = seededRandom(3);
    for (let k = 0; k < pos.count; k++) {
      const y = pos.getY(k);
      if (y > 0.29) continue;
      const f = 1 + (rand() - 0.5) * 0.12;
      pos.setX(k, pos.getX(k) * f);
      pos.setZ(k, pos.getZ(k) * f);
      pos.setY(k, y + (rand() - 0.5) * 0.08);
    }
    g.computeVertexNormals();
    return g;
  }, [radius]);
  const map = useMemo(() => {
    const t = stone.clone();
    t.repeat.set(6, 1);
    t.needsUpdate = true;
    return t;
  }, [stone]);
  return (
    <mesh geometry={geometry} position={[0, -0.3, 0]} receiveShadow>
      <meshStandardMaterial map={map} color="#6b5440" roughness={1} />
    </mesh>
  );
}

/** The unfinished top: a broken wall and wooden scaffolding. */
function Summit({ y, r, stone }: { y: number; r: number; stone: THREE.Texture }) {
  const poles = useMemo(() => {
    const list: { x: number; z: number; h: number }[] = [];
    for (let k = 0; k < 7; k++) {
      const a = Math.PI * 1.35 + (k / 6) * Math.PI * 0.6;
      list.push({ x: Math.sin(a) * r * 0.92, z: Math.cos(a) * r * 0.92, h: 0.45 + (k % 3) * 0.12 });
    }
    return list;
  }, [r]);
  return (
    <group position={[0, y, 0]}>
      <mesh position={[0, 0.16, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[r * 0.97, r, 0.32, 48, 1, true, 0, Math.PI * 1.3]} />
        <meshStandardMaterial map={stone} color="#d58f72" roughness={0.95} side={THREE.DoubleSide} />
      </mesh>
      {poles.map((p, k) => (
        <mesh key={k} position={[p.x, p.h / 2, p.z]} castShadow>
          <cylinderGeometry args={[0.012, 0.014, p.h, 5]} />
          <meshStandardMaterial color="#6e4b2c" roughness={1} />
        </mesh>
      ))}
      {[0.22, 0.42].map((h) => (
        <mesh key={h} position={[Math.sin(Math.PI * 1.65) * r * 0.92, h, Math.cos(Math.PI * 1.65) * r * 0.92]} rotation={[0, Math.PI * 1.65 + Math.PI / 2, 0]} castShadow>
          <boxGeometry args={[r * 1.15, 0.018, 0.02]} />
          <meshStandardMaterial color="#6e4b2c" roughness={1} />
        </mesh>
      ))}
    </group>
  );
}

/* ----------------------------------------------------------------- scene */

function Scene({ levels, still, hover, onHover, onLabels, onReady }: SceneProps) {
  const router = useRouter();
  const size = useThree((s) => s.size);
  const viewport = useThree((s) => s.viewport);
  const time = useRef(0);
  const pointer = useRef(new THREE.Vector2());
  const spin = useRef<THREE.Group>(null);
  const readyOnce = useRef(false);
  const stone = useMemo(() => makeStoneTexture(), []);
  const lightTarget = useMemo(() => new THREE.Object3D(), []);

  useFrame((state, dt) => {
    const step = still ? 0 : Math.min(dt, 0.05);
    time.current += step;
    pointer.current.lerp(state.pointer, 0.08);
    const g = spin.current;
    if (g) {
      g.rotation.y += step * 0.06;
      g.rotation.x += (pointer.current.y * 0.05 + 0.06 - g.rotation.x) * 0.05;
    }
    if (!readyOnce.current) {
      readyOnce.current = true;
      onReady();
    }
  });

  // Wide screens: the tower stands right of centre with a column of labels; narrow: centred, no labels (a list is shown below).
  const wide = size.width >= 1000;
  const halfW = viewport.width / 2;
  const halfH = viewport.height / 2;
  const height = wide ? halfH * 1.12 : halfH * 1.15;
  const base = wide ? Math.min(1.85, halfW * 0.27) : Math.min(1.5, halfW * 0.42);
  const towerX = wide ? halfW * 0.22 : 0;
  const baseY = -halfH + (wide ? 0.75 : 0.7);
  const { tiers, top, topR } = useMemo(() => layoutTiers(levels, height, base), [levels, height, base]);
  const truth = levels.find((l) => l.truth);
  const truthIndex = levels.length - 1;

  const summit = new THREE.Vector2(towerX, baseY + top + 0.3);
  const sunPos = new THREE.Vector2(wide ? towerX - 1.35 : -halfW + 0.9, wide ? halfH * 0.85 : halfH - 0.75);
  const beamAngle = Math.atan2(summit.y - sunPos.y, summit.x - sunPos.x);
  const beamLength = Math.hypot(summit.x - sunPos.x, summit.y - sunPos.y) + 0.5;

  const go = (href: string) => router.push(href);

  // Labels in a column to the right; each one's line runs to the edge of its tier.
  const labelX = towerX + base + 0.45;
  const callouts = [
    ...tiers.map((t) => ({ level: t.level, i: t.i, anchor: new THREE.Vector3(towerX + t.r + 0.08, baseY + t.y0 + t.h * 0.55, 0.05), y: baseY + t.y0 + t.h * 0.55 })),
    ...(truth ? [{ level: truth, i: truthIndex, anchor: new THREE.Vector3(towerX + topR * 0.6, summit.y, 0.05), y: summit.y + 0.45 }] : []),
  ];
  // Keep labels at least a label's height apart.
  for (let k = 1; k < callouts.length; k++) callouts[k].y = Math.max(callouts[k].y, callouts[k - 1].y + 0.36);

  const hoverOn = (i: number) => {
    onHover(i);
    document.body.style.cursor = "pointer";
  };
  const hoverOff = (i: number) => {
    if (hover === i) onHover(null);
    document.body.style.cursor = "";
  };

  // Labels are ordinary page elements next to the canvas: report where each one goes.
  const spots: LabelSpot[] = wide
    ? callouts.map((c) => ({
        i: c.i,
        x: Math.round((labelX / viewport.width + 0.5) * size.width),
        y: Math.round((0.5 - c.y / viewport.height) * size.height),
      }))
    : [];
  const spotsKey = JSON.stringify(spots);
  useEffect(() => {
    onLabels(JSON.parse(spotsKey) as LabelSpot[]);
  }, [spotsKey, onLabels]);

  return (
    <>
      <ambientLight intensity={0.5} />
      <hemisphereLight args={["#ffe2c2", "#120c08", 0.55]} />
      <primitive object={lightTarget} position={[towerX, baseY + top * 0.45, 0]} />
      <directionalLight
        position={[sunPos.x - 1, sunPos.y + 2, 5]}
        target={lightTarget}
        intensity={3.4}
        color="#ffe2bf"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-left={-4}
        shadow-camera-right={4}
        shadow-camera-top={5}
        shadow-camera-bottom={-5}
        shadow-camera-near={0.5}
        shadow-camera-far={25}
      />
      <directionalLight position={[towerX + 6, baseY + 1, -3]} intensity={0.7} color="#ff8a5f" />
      <Environment resolution={64} frames={1}>
        <Lightformer form="rect" intensity={1} color="#ffe2c4" position={[-4, 4, 3]} scale={[6, 2, 1]} />
      </Environment>

      <Dust count={wide ? 220 : 120} spread={[viewport.width + 2, viewport.height + 2]} still={still} />
      <Feathers count={wide ? 16 : 9} area={[viewport.width, viewport.height]} still={still} />

      <Suspense fallback={null}>
        <Sun position={[sunPos.x, sunPos.y, -1.2]} radius={wide ? 0.46 : 0.4} time={time} />
      </Suspense>

      {/* Sunlight falling on the summit: the hard truth */}
      <Beam from={sunPos} angle={beamAngle} length={beamLength} width={0.6} color="#ffe9cc" opacity={hover === truthIndex ? 1.1 : 0.55} taper={0.55} fadeIn={0.25} time={time} />
      <Glow position={[summit.x, summit.y, 0.6]} size={hover === truthIndex ? 2.6 : 2} color="#ffd2a8" opacity={0.45} />

      <group position={[towerX, baseY, 0]}>
        <group ref={spin} rotation={[0.06, 0.4, 0]}>
          <Rock radius={base} stone={stone} />
          {tiers.map((t) => (
            <group key={t.level.label}>
              <TierMesh tier={t} stone={stone} hovered={hover === t.i} />
              {/* Invisible hit area for the whole tier */}
              <mesh
                position={[0, t.y0 + t.h / 2, 0]}
                onPointerOver={(e) => {
                  e.stopPropagation();
                  hoverOn(t.i);
                }}
                onPointerOut={() => hoverOff(t.i)}
                onClick={(e) => {
                  e.stopPropagation();
                  go(t.level.href);
                }}
              >
                <cylinderGeometry args={[t.r + 0.08, t.r + 0.08, t.h, 24]} />
                <meshBasicMaterial colorWrite={false} depthWrite={false} />
              </mesh>
            </group>
          ))}
          <Summit y={top} r={topR} stone={stone} />
          <mesh
            position={[0, top + 0.25, 0]}
            onPointerOver={(e) => {
              e.stopPropagation();
              hoverOn(truthIndex);
            }}
            onPointerOut={() => hoverOff(truthIndex)}
            onClick={(e) => {
              e.stopPropagation();
              if (truth) go(truth.href);
            }}
          >
            <cylinderGeometry args={[topR + 0.1, topR + 0.1, 0.6, 16]} />
            <meshBasicMaterial colorWrite={false} depthWrite={false} />
          </mesh>
        </group>
      </group>

      {wide &&
        callouts.map(({ level, i, anchor, y }) => {
          const on = hover === i;
          const end = new THREE.Vector3(labelX - 0.06, y, 0.05);
          // Elbow: out from the tower, then across to the label.
          const elbow = new THREE.Vector3(Math.max(anchor.x + 0.15, labelX - 0.35), y, 0.05);
          return (
            <group key={level.label}>
              <Line points={[anchor, elbow, end]} color={level.color} lineWidth={on ? 2 : 1} transparent opacity={on ? 1 : 0.65} depthTest={false} renderOrder={5} />
              <mesh position={anchor} renderOrder={6}>
                <circleGeometry args={[on ? 0.05 : 0.038, 16]} />
                <meshBasicMaterial color={level.color} toneMapped={false} depthTest={false} />
              </mesh>
            </group>
          );
        })}
    </>
  );
}

/**
 * The Tower of Babel, built from answers and rising toward the sun Icarus
 * flew for. Each tier is a viewpoint group (biggest at the bottom, taller =
 * more people), its glowing arches the answers that mention the hard truth;
 * sunlight falls on the unfinished summit, the hard truth every side shares.
 * Wax feathers drift down. Tiers and labels link to that group on the topic page.
 */
export default function TowerScene({ active, ...props }: SceneProps & { active: boolean }) {
  return (
    <Canvas
      shadows
      dpr={[1, 1.75]}
      camera={{ position: [0, 0, 10], fov: 40 }}
      frameloop={active && !props.still ? "always" : "demand"}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      style={{ position: "absolute", inset: 0 }}
    >
      <Scene {...props} />
    </Canvas>
  );
}
