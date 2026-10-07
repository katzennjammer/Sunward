"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Html, Lightformer, useTexture } from "@react-three/drei";
import { useRouter } from "next/navigation";
import { Suspense, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { seededRandom } from "@/data/topics/answers";

/**
 * One level of the tower: a viewpoint group (pct of all answers, lit = share of
 * its answers that mention the hard truth), or the summit (truth: the hard truth).
 */
export type Level = { label: string; pct: number; lit: number; href: string; color: string; truth?: boolean };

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

/* ----------------------------------------------------------------- tower */

const STONE = ["#c8b08b", "#d1bb97", "#c3a983", "#d6c2a0", "#cbb38f", "#d9c7a8"];
const WINDOW_DARK = new THREE.Color("#140e09");
const WINDOW_LIT = new THREE.Color("#ffb066");

type Tier = { level: Level; i: number; y0: number; h: number; r0: number; r1: number };

/** Lay out the tiers: biggest group at the bottom, taller tiers for bigger groups, narrowing towards the top. */
function layoutTiers(levels: Level[], height: number, base: number): { tiers: Tier[]; top: number; topR: number } {
  const groups = levels.filter((l) => !l.truth).map((level, i) => ({ level, i })).sort((a, b) => b.level.pct - a.level.pct);
  const n = groups.length;
  const body = height * 0.84;
  const radiusAt = (y: number) => base * (1 - 0.7 * (y / height));
  let y = 0;
  const tiers = groups.map(({ level, i }) => {
    const h = (body * (0.45 / n + (0.55 * level.pct) / 100));
    const t: Tier = { level, i, y0: y, h, r0: radiusAt(y), r1: radiusAt(y) * 0.95 };
    y += h;
    return t;
  });
  return { tiers, top: y, topR: radiusAt(y) };
}

function TierMesh({ tier, hovered, onHover, onLeave, onClick }: { tier: Tier; hovered: boolean; onHover: () => void; onLeave: () => void; onClick: () => void }) {
  const { y0, h, r0, r1, level, i } = tier;
  const band = useMemo(() => new THREE.Color(level.color), [level.color]);
  // Arched windows around the tier: rows by height, columns by width. Some are lit: the answers that mention the hard truth.
  const windows = useMemo(() => {
    const rows = Math.max(1, Math.floor(h / 0.2));
    const cols = Math.max(12, Math.round(r0 * 22));
    const rand = seededRandom(97 + i * 13);
    const list: { pos: THREE.Vector3; rotY: number; lit: boolean }[] = [];
    for (let row = 0; row < rows; row++) {
      const fy = (row + 0.5) / rows;
      const y = y0 + fy * h;
      const r = r0 + (r1 - r0) * fy + 0.004;
      for (let c = 0; c < cols; c++) {
        const ang = ((c + (row % 2) * 0.5) / cols) * Math.PI * 2;
        list.push({ pos: new THREE.Vector3(Math.sin(ang) * r, y, Math.cos(ang) * r), rotY: ang, lit: rand() < level.lit * 0.85 });
      }
    }
    return list;
  }, [y0, h, r0, r1, i, level.lit]);
  const inst = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = inst.current;
    if (!m) return;
    const d = new THREE.Object3D();
    windows.forEach((w, k) => {
      d.position.copy(w.pos);
      d.rotation.set(0, w.rotY, 0);
      d.updateMatrix();
      m.setMatrixAt(k, d.matrix);
      m.setColorAt(k, w.lit ? WINDOW_LIT : WINDOW_DARK);
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [windows]);
  const winGeo = useMemo(() => {
    // An arch: a rectangle with a round top.
    const s = new THREE.Shape();
    s.moveTo(-0.032, -0.055);
    s.lineTo(0.032, -0.055);
    s.lineTo(0.032, 0.012);
    s.absarc(0, 0.012, 0.032, 0, Math.PI, false);
    s.lineTo(-0.032, -0.055);
    return new THREE.ShapeGeometry(s, 6);
  }, []);

  return (
    <group>
      <mesh
        position={[0, y0 + h / 2, 0]}
        onPointerOver={(e) => {
          e.stopPropagation();
          onHover();
        }}
        onPointerOut={onLeave}
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
      >
        <cylinderGeometry args={[r1, r0, h, 56, 1]} />
        <meshStandardMaterial
          color={STONE[i % STONE.length]}
          roughness={0.88}
          metalness={0}
          emissive={band}
          emissiveIntensity={hovered ? 0.22 : 0}
        />
      </mesh>
      {/* Terrace ledge in the group's colour */}
      <mesh position={[0, y0 + h, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[r1 + 0.02, hovered ? 0.035 : 0.022, 8, 72]} />
        <meshBasicMaterial color={band} toneMapped={false} />
      </mesh>
      <instancedMesh ref={inst} args={[winGeo, undefined, windows.length]}>
        <meshBasicMaterial side={THREE.DoubleSide} toneMapped={false} />
      </instancedMesh>
    </group>
  );
}

/** The spiral ramp winding up the outside, as in Bruegel's painting. */
function Ramp({ tiers, turns }: { tiers: Tier[]; turns: number }) {
  const geometry = useMemo(() => {
    const top = tiers.length ? tiers[tiers.length - 1].y0 + tiers[tiers.length - 1].h : 1;
    const radiusAt = (y: number) => {
      const t = tiers.find((x) => y >= x.y0 && y <= x.y0 + x.h) ?? tiers[tiers.length - 1];
      const f = (y - t.y0) / t.h;
      return t.r0 + (t.r1 - t.r0) * f + 0.03;
    };
    const pts: THREE.Vector3[] = [];
    const steps = 360;
    for (let k = 0; k <= steps; k++) {
      const f = k / steps;
      const y = f * top * 0.98;
      const ang = f * turns * Math.PI * 2;
      const r = radiusAt(y);
      pts.push(new THREE.Vector3(Math.sin(ang) * r, y, Math.cos(ang) * r));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 600, 0.018, 6, false);
  }, [tiers, turns]);
  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial color="#efe0c2" roughness={0.7} />
    </mesh>
  );
}

/* ----------------------------------------------------------------- scene */

function Scene({ levels, still, onReady }: { levels: Level[]; still: boolean; onReady: () => void }) {
  const router = useRouter();
  const size = useThree((s) => s.size);
  const viewport = useThree((s) => s.viewport);
  const [hover, setHover] = useState<number | null>(null);
  const time = useRef(0);
  const pointer = useRef(new THREE.Vector2());
  const spin = useRef<THREE.Group>(null);
  const readyOnce = useRef(false);

  useFrame((state, dt) => {
    const step = still ? 0 : Math.min(dt, 0.05);
    time.current += step;
    pointer.current.lerp(state.pointer, 0.08);
    const g = spin.current;
    if (g) {
      g.rotation.y += step * 0.08;
      g.rotation.x += (pointer.current.y * 0.08 + 0.1 - g.rotation.x) * 0.05;
      g.rotation.z += (-pointer.current.x * 0.05 - g.rotation.z) * 0.05;
    }
    if (!readyOnce.current) {
      readyOnce.current = true;
      onReady();
    }
  });

  // Wide screens: the tower stands right of centre with labels beside each tier; narrow: centred, no labels (a list is shown below).
  const wide = size.width >= 1000;
  const halfW = viewport.width / 2;
  const halfH = viewport.height / 2;
  const height = wide ? halfH * 1.32 : halfH * 1.35;
  const base = wide ? Math.min(1.8, halfW * 0.25) : Math.min(1.6, halfW * 0.42);
  const towerX = wide ? halfW * 0.3 : halfW * 0.08;
  const baseY = -halfH + (wide ? 0.05 : 0.3);
  const { tiers, top, topR } = useMemo(() => layoutTiers(levels, height, base), [levels, height, base]);
  const truth = levels.find((l) => l.truth);
  const truthIndex = levels.length - 1;

  const summit = new THREE.Vector2(towerX, baseY + top + 0.25);
  const sunPos = new THREE.Vector2(wide ? towerX - 1.9 : -halfW + 0.9, wide ? halfH * 0.76 : halfH - 0.75);
  const beamAngle = Math.atan2(summit.y - sunPos.y, summit.x - sunPos.x);
  const beamLength = Math.hypot(summit.x - sunPos.x, summit.y - sunPos.y) + 0.6;

  const go = (href: string) => router.push(href);
  const labelX = towerX + base + 0.35;

  const label = (l: Level, i: number, y: number, x = labelX) => (
    <Html key={l.label} position={[x, y, 0]} style={{ pointerEvents: "auto", transform: "translate(0,-50%)" }} zIndexRange={[20, 10]}>
      <a
        href={l.href}
        onClick={(e) => {
          e.preventDefault();
          go(l.href);
        }}
        onPointerEnter={() => setHover(i)}
        onPointerLeave={() => setHover((h) => (h === i ? null : h))}
        onFocus={() => setHover(i)}
        onBlur={() => setHover((h) => (h === i ? null : h))}
        className="liquid-glass sw-ray-label"
        data-on={hover === i || undefined}
        style={{ ["--ray" as string]: l.color }}
      >
        <span className="sw-ray-dot" aria-hidden="true" />
        <span className="sw-ray-name">{l.label}</span>
        <span className="sw-ray-pct">{l.truth ? `${l.pct}% agree` : `${l.pct}%`}</span>
      </a>
    </Html>
  );

  return (
    <>
      <ambientLight intensity={0.28} />
      <hemisphereLight args={["#ffd9b0", "#0a0705", 0.5]} />
      <directionalLight position={[sunPos.x - towerX, sunPos.y + 2, 4]} intensity={2.6} color="#ffd7a8" />
      <directionalLight position={[6, -1, -4]} intensity={0.6} color="#ff8a5f" />
      <Environment resolution={64} frames={1}>
        <Lightformer form="rect" intensity={1.2} color="#ffe2c4" position={[-4, 4, 3]} scale={[6, 2, 1]} />
      </Environment>

      <Dust count={wide ? 220 : 120} spread={[viewport.width + 2, viewport.height + 2]} still={still} />
      <Feathers count={wide ? 16 : 9} area={[viewport.width, viewport.height]} still={still} />

      <Suspense fallback={null}>
        <Sun position={[sunPos.x, sunPos.y, -1.2]} radius={wide ? 0.46 : 0.4} time={time} />
      </Suspense>

      {/* Sunlight falling on the summit: the hard truth */}
      <Beam
        from={sunPos}
        angle={beamAngle}
        length={beamLength}
        width={0.7}
        color="#ffe9cc"
        opacity={hover === truthIndex ? 1.1 : 0.6}
        taper={0.55}
        fadeIn={0.25}
        time={time}
      />
      <Glow position={[summit.x, summit.y, 0.4]} size={hover === truthIndex ? 3 : 2.4} color="#ffd2a8" opacity={0.5} />

      <group position={[towerX, baseY, 0]}>
        <group ref={spin} rotation={[0.1, 0.5, 0]}>
          {tiers.map((t) => (
            <TierMesh
              key={t.level.label}
              tier={t}
              hovered={hover === t.i}
              onHover={() => {
                setHover(t.i);
                document.body.style.cursor = "pointer";
              }}
              onLeave={() => {
                setHover((h) => (h === t.i ? null : h));
                document.body.style.cursor = "";
              }}
              onClick={() => go(t.level.href)}
            />
          ))}
          <Ramp tiers={tiers} turns={tiers.length + 0.5} />
          {/* Unfinished summit: a broken ring of wall around the light */}
          <mesh
            position={[0, top + 0.12, 0]}
            onPointerOver={(e) => {
              e.stopPropagation();
              setHover(truthIndex);
              document.body.style.cursor = "pointer";
            }}
            onPointerOut={() => {
              setHover((h) => (h === truthIndex ? null : h));
              document.body.style.cursor = "";
            }}
            onClick={(e) => {
              e.stopPropagation();
              if (truth) go(truth.href);
            }}
          >
            <cylinderGeometry args={[topR * 0.92, topR * 0.95, 0.24, 40, 1, true, 0, Math.PI * 1.45]} />
            <meshStandardMaterial color="#d8c4a1" roughness={0.9} side={THREE.DoubleSide} />
          </mesh>
        </group>
      </group>

      {wide && tiers.map((t) => label(t.level, t.i, baseY + t.y0 + t.h * 0.5, towerX + t.r0 + 0.3))}
      {wide && truth && label(truth, truthIndex, summit.y + 0.15, towerX + topR + 0.35)}
    </>
  );
}

/**
 * The Tower of Babel, built from answers and rising toward the sun Icarus
 * flew for. Each tier is a viewpoint group (taller = more people), its lit
 * windows the answers that mention the hard truth; sunlight falls on the
 * unfinished summit, the hard truth every side shares. Wax feathers drift
 * down. Tiers and labels link to that group on the topic page.
 */
export default function TowerScene({ levels, still, active, onReady }: { levels: Level[]; still: boolean; active: boolean; onReady: () => void }) {
  return (
    <Canvas
      dpr={[1, 1.75]}
      camera={{ position: [0, 0, 10], fov: 40 }}
      frameloop={active && !still ? "always" : "demand"}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      style={{ position: "absolute", inset: 0 }}
    >
      <Scene levels={levels} still={still} onReady={onReady} />
    </Canvas>
  );
}
