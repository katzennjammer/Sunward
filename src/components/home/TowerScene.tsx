"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { seededRandom } from "@/data/topics/answers";

/** A point in CSS pixels from the top left of the canvas. */
export type Px = { x: number; y: number };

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

/* ----------------------------------------------------------------- scene */

type SkyProps = {
  still: boolean;
  /** Where the sun sits and where its light lands (the top of the tower), in canvas pixels. */
  sun: Px;
  summit: Px;
  /** The hard truth is hovered: brighten the beam. */
  bright: boolean;
  onReady: () => void;
};

function Sky({ still, sun, summit, bright, onReady }: SkyProps) {
  const size = useThree((s) => s.size);
  const viewport = useThree((s) => s.viewport);
  const invalidate = useThree((s) => s.invalidate);
  const time = useRef(0);
  const readyOnce = useRef(false);

  useFrame((_, dt) => {
    time.current += still ? 0 : Math.min(dt, 0.05);
    if (!readyOnce.current) {
      readyOnce.current = true;
      onReady();
    }
  });
  // Redraw once when something changes while the loop is paused (reduced motion / off screen).
  useEffect(() => invalidate(), [bright, sun.x, sun.y, summit.x, summit.y, invalidate]);

  const toWorld = (p: Px) => new THREE.Vector2((p.x / size.width - 0.5) * viewport.width, (0.5 - p.y / size.height) * viewport.height);
  const s = toWorld(sun);
  const t = toWorld(summit);
  const angle = Math.atan2(t.y - s.y, t.x - s.x);
  const length = Math.hypot(t.x - s.x, t.y - s.y) + 0.35;
  const wide = size.width >= 1000;
  const r = wide ? 0.42 : 0.34;

  return (
    <>
      <Dust count={wide ? 220 : 110} spread={[viewport.width + 2, viewport.height + 2]} still={still} />
      <Feathers count={wide ? 14 : 8} area={[viewport.width, viewport.height]} still={still} />
      <Suspense fallback={null}>
        <Sun position={[s.x, s.y, -0.5]} radius={r} time={time} />
      </Suspense>
      <Beam from={s} angle={angle} length={length} width={0.55} color="#ffe9cc" opacity={bright ? 1.1 : 0.6} taper={0.5} fadeIn={0.22} time={time} />
      <Glow position={[t.x, t.y, 0.2]} size={bright ? 2.4 : 1.8} color="#ffd2a8" opacity={0.42} />
    </>
  );
}

/**
 * The living sky over the tower painting: the sun Icarus flew toward, its
 * light falling on the top of the tower (the hard truth), wax feathers and
 * dust drifting through. Transparent, so the painting shows beneath.
 */
export default function TowerScene({ active, ...props }: SkyProps & { active: boolean }) {
  return (
    <Canvas
      dpr={[1, 1.75]}
      camera={{ position: [0, 0, 10], fov: 40 }}
      frameloop={active && !props.still ? "always" : "demand"}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
    >
      <Sky {...props} />
    </Canvas>
  );
}
