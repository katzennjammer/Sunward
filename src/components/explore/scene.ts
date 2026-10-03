/**
 * Imperative three.js scene behind <ShapeViewer>. Kept out of React so that 10,000 paths, the
 * render loop and face labels never go through React renders.
 *
 * Every path is one batch of line segments (a single draw call), every viewpoint is one point
 * in a single Points object, so cost grows with the number of segments, not with React or DOM nodes.
 */
import * as THREE from "three";
import { clusterColor, pathPoints, type Layout } from "@/lib/explore/geometry";
import type { ProcessedTopic } from "@/lib/explore/types";

export type SceneCallbacks = {
  onPickViewpoint: (i: number) => void;
  onPickCluster: (c: number | null) => void;
  onStats: (s: { fps: number }) => void;
};

const BG_FACE = new THREE.Color("#1f2f25");
const CREAM = new THREE.Color("#f3eee2");

const POINT_VERT = /* glsl */ `
  attribute vec4 aColor;
  attribute float aSize;
  varying vec4 vColor;
  uniform float uScale;
  void main() {
    vColor = aColor;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uScale;
    gl_Position = projectionMatrix * mv;
  }`;
const POINT_FRAG = /* glsl */ `
  varying vec4 vColor;
  void main() {
    vec2 d = gl_PointCoord - 0.5;
    float r = length(d);
    if (r > 0.5) discard;
    gl_FragColor = vec4(vColor.rgb, vColor.a * smoothstep(0.5, 0.35, r));
  }`;

export class ExploreScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  private root = new THREE.Group();
  private content = new THREE.Group();
  private highlight = new THREE.Group();
  private faceMeshes: THREE.Mesh[] = [];
  private lines?: THREE.LineSegments;
  private points?: THREE.Points;
  private labels: { el: HTMLDivElement; face: number }[] = [];

  private topic?: ProcessedTopic;
  private layout?: Layout;
  private lineBase?: Float32Array;
  private pointBase?: Float32Array;

  private zoom = 1;
  private dirty = true;
  private raf = 0;
  private autoSpin = true;
  private velocity = { x: 0, y: 0 };
  private anim?: { from: THREE.Quaternion; to: THREE.Quaternion; t0: number; ms: number };
  private pointers = new Map<number, { x: number; y: number; x0: number; y0: number; t0: number }>();
  private pinch0 = 0;
  private zoom0 = 1;
  private frames = 0;
  private fpsT0 = performance.now();
  private lastRender = 0;
  private ro: ResizeObserver;
  private width = 1;
  private height = 1;

  constructor(
    private host: HTMLElement,
    private labelLayer: HTMLElement,
    private cb: SceneCallbacks,
  ) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    const canvas = this.renderer.domElement;
    canvas.style.display = "block";
    canvas.style.touchAction = "none";
    canvas.style.cursor = "grab";
    host.prepend(canvas);

    this.root.add(this.content, this.highlight);
    this.root.rotation.set(0.42, -0.55, 0);
    this.scene.add(this.root);

    canvas.addEventListener("pointerdown", this.onDown);
    canvas.addEventListener("pointermove", this.onMove);
    canvas.addEventListener("pointerup", this.onUp);
    canvas.addEventListener("pointercancel", this.onUp);

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
    this.raf = requestAnimationFrame(this.loop);
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.clear();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  /* ------------------------------------------------------------ Data */

  setData(topic: ProcessedTopic, layout: Layout) {
    this.clear();
    this.topic = topic;
    this.layout = layout;
    const N = topic.viewpoints.length;
    const { shape } = layout;

    // Faces
    shape.faces.forEach((f, fi) => {
      const corners = f.corners.map((c) => new THREE.Vector3(...c));
      const tris: THREE.Vector3[] = [];
      for (let k = 1; k < corners.length - 1; k++) tris.push(corners[0], corners[k], corners[k + 1]);
      const g = new THREE.BufferGeometry().setFromPoints(tris);
      const color = f.cluster === null ? BG_FACE.clone() : BG_FACE.clone().lerp(new THREE.Color(clusterColor(f.cluster)), 0.16);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, side: THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
      m.userData.face = fi;
      this.content.add(m);
      this.faceMeshes.push(m);
      const edge = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(corners.map((c) => c.clone().multiplyScalar(1.002))),
        new THREE.LineBasicMaterial({ color: CREAM, transparent: true, opacity: 0.35 }),
      );
      this.content.add(edge);

      if (f.cluster !== null) {
        const cl = topic.clusters[f.cluster];
        const el = document.createElement("div");
        el.className = "explore-label";
        el.innerHTML = `<span class="explore-label-dot" style="background:${clusterColor(cl.id)}"></span><span><strong></strong><small></small></span>`;
        el.querySelector("strong")!.textContent = cl.name;
        el.querySelector("small")!.textContent = `${cl.size.toLocaleString("en-US")} viewpoints`;
        this.labelLayer.appendChild(el);
        this.labels.push({ el, face: fi });
      }
    });

    // Paths: one LineSegments for everything. Opacity falls as the count grows so density still reads.
    const segs = layout.segments;
    const S = segs.length / 6;
    const colors = new Float32Array(S * 6);
    const tmp = new THREE.Color();
    for (let k = 0; k < S; k++) {
      tmp.set(clusterColor(topic.viewpoints[layout.segmentOwner[k]].c));
      colors.set([tmp.r, tmp.g, tmp.b, tmp.r, tmp.g, tmp.b], k * 6);
    }
    this.lineBase = colors.slice();
    const lg = new THREE.BufferGeometry();
    lg.setAttribute("position", new THREE.BufferAttribute(segs, 3));
    lg.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    this.lines = new THREE.LineSegments(
      lg,
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: Math.min(0.85, Math.max(0.1, 9 / Math.sqrt(N))),
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.content.add(this.lines);

    // Dots
    const pc = new Float32Array(N * 4);
    const ps = new Float32Array(N);
    const base = N > 3000 ? 1.6 : N > 300 ? 2.4 : 3.6;
    topic.viewpoints.forEach((v, i) => {
      tmp.set(clusterColor(v.c));
      pc.set([tmp.r, tmp.g, tmp.b, N > 3000 ? 0.75 : 0.95], i * 4);
      ps[i] = base + Math.log1p(v.a) * (base / 4);
    });
    this.pointBase = pc.slice();
    const pg = new THREE.BufferGeometry();
    pg.setAttribute("position", new THREE.BufferAttribute(layout.dots, 3));
    pg.setAttribute("aColor", new THREE.BufferAttribute(pc, 4));
    pg.setAttribute("aSize", new THREE.BufferAttribute(ps, 1));
    this.points = new THREE.Points(
      pg,
      new THREE.ShaderMaterial({
        vertexShader: POINT_VERT,
        fragmentShader: POINT_FRAG,
        uniforms: { uScale: { value: this.renderer.getPixelRatio() } },
        transparent: true,
        depthWrite: false,
      }),
    );
    this.content.add(this.points);

    this.fit();
    this.dirty = true;
  }

  private clear() {
    const dispose = (o: THREE.Object3D) =>
      o.traverse((x) => {
        const m = x as THREE.Mesh;
        m.geometry?.dispose();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((mm) => mm.dispose());
        else mat?.dispose();
      });
    dispose(this.content);
    dispose(this.highlight);
    this.content.clear();
    this.highlight.clear();
    this.faceMeshes = [];
    this.labels.forEach((l) => l.el.remove());
    this.labels = [];
    this.lines = undefined;
    this.points = undefined;
  }

  /* ------------------------------------------------------- Selection */

  /** Dim everything outside the selected cluster, and draw the highlighted path as a thick tube. */
  setSelection(cluster: number | null, highlight: number | null) {
    const topic = this.topic;
    const layout = this.layout;
    if (!topic || !layout || !this.lines || !this.points || !this.lineBase || !this.pointBase) return;

    const lc = this.lines.geometry.getAttribute("color") as THREE.BufferAttribute;
    const arr = lc.array as Float32Array;
    const owner = layout.segmentOwner;
    const vps = topic.viewpoints;
    for (let k = 0; k < owner.length; k++) {
      const v = vps[owner[k]];
      const f = cluster === null || v.c === cluster ? 1 : v.l.includes(cluster) ? 0.45 : 0.08;
      for (let j = 0; j < 6; j++) arr[k * 6 + j] = this.lineBase[k * 6 + j] * f;
    }
    lc.needsUpdate = true;

    const pc = this.points.geometry.getAttribute("aColor") as THREE.BufferAttribute;
    const parr = pc.array as Float32Array;
    for (let i = 0; i < vps.length; i++) {
      const on = cluster === null || vps[i].c === cluster;
      parr[i * 4 + 3] = this.pointBase[i * 4 + 3] * (on ? 1 : 0.15);
    }
    pc.needsUpdate = true;

    this.highlight.traverse((x) => {
      const m = x as THREE.Mesh;
      m.geometry?.dispose();
      (m.material as THREE.Material | undefined)?.dispose();
    });
    this.highlight.clear();
    if (highlight !== null) {
      const pts = pathPoints(layout, highlight).map((p) => new THREE.Vector3(...p).multiplyScalar(1.006));
      const col = new THREE.Color(clusterColor(vps[highlight].c));
      if (pts.length > 1) {
        const curve = new THREE.CatmullRomCurve3(pts);
        const segs = Math.min(400, pts.length * 3);
        this.highlight.add(
          new THREE.Mesh(new THREE.TubeGeometry(curve, segs, 0.04, 8), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.28, depthWrite: false })),
          new THREE.Mesh(new THREE.TubeGeometry(curve, segs, 0.014, 8), new THREE.MeshBasicMaterial({ color: 0xfffaf0 })),
        );
        const end = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfffaf0 }));
        end.position.copy(pts[pts.length - 1]);
        this.highlight.add(end);
      }
      const start = new THREE.Mesh(new THREE.SphereGeometry(0.06, 20, 14), new THREE.MeshBasicMaterial({ color: col }));
      start.position.set(layout.dots[highlight * 3], layout.dots[highlight * 3 + 1], layout.dots[highlight * 3 + 2]).multiplyScalar(1.006);
      const ring = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 14), new THREE.MeshBasicMaterial({ color: 0xfffaf0, transparent: true, opacity: 0.5 }));
      ring.position.copy(start.position);
      this.highlight.add(ring, start);
    }
    this.dirty = true;
  }

  /** Rotate so the cluster's face looks at the viewer, upright. */
  turnToCluster(c: number) {
    const layout = this.layout;
    if (!layout) return;
    const f = layout.shape.faces[layout.shape.faceOfCluster[c]];
    const n = new THREE.Vector3(...f.n);
    const q1 = new THREE.Quaternion().setFromUnitVectors(n, new THREE.Vector3(0, 0, 1));
    const up = new THREE.Vector3(...f.v).applyQuaternion(q1);
    const q2 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.atan2(up.x, up.y));
    // Tilt slightly so the edges show and it still reads as a solid.
    const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.18, -0.22, 0));
    this.animateTo(tilt.multiply(q2.multiply(q1)));
  }

  rotateBy(dx: number, dy: number) {
    this.autoSpin = false;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(dy, dx, 0));
    this.animateTo(q.multiply(this.root.quaternion.clone()), 350);
  }

  zoomBy(f: number) {
    this.zoom = Math.min(2.2, Math.max(0.6, this.zoom * f));
    this.fit();
  }

  private animateTo(to: THREE.Quaternion, ms = 650) {
    this.autoSpin = false;
    this.velocity = { x: 0, y: 0 };
    this.anim = { from: this.root.quaternion.clone(), to, t0: performance.now(), ms };
  }

  /* ----------------------------------------------------------- Input */

  private onDown = (e: PointerEvent) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now() });
    this.autoSpin = false;
    this.anim = undefined;
    this.velocity = { x: 0, y: 0 };
    this.renderer.domElement.style.cursor = "grabbing";
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      this.pinch0 = Math.hypot(a.x - b.x, a.y - b.y);
      this.zoom0 = this.zoom;
    }
  };

  private onMove = (e: PointerEvent) => {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (this.pinch0 > 0) {
        this.zoom = Math.min(2.2, Math.max(0.6, this.zoom0 * (d / this.pinch0)));
        this.fit();
      }
      return;
    }
    const k = 0.008;
    this.spin(dx * k, dy * k);
    this.velocity = { x: dx * k, y: dy * k };
  };

  private onUp = (e: PointerEvent) => {
    const p = this.pointers.get(e.pointerId);
    this.pointers.delete(e.pointerId);
    this.renderer.domElement.style.cursor = "grab";
    if (!p) return;
    const moved = Math.hypot(e.clientX - p.x0, e.clientY - p.y0);
    if (e.type === "pointerup" && moved < 6 && performance.now() - p.t0 < 600 && this.pointers.size === 0) {
      this.velocity = { x: 0, y: 0 };
      this.pick(e.clientX, e.clientY, e.pointerType === "mouse" ? 14 : 24);
    }
  };

  private spin(dx: number, dy: number) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(dy, dx, 0));
    this.root.quaternion.premultiply(q);
    this.dirty = true;
  }

  /** Tap: nearest visible viewpoint dot within `radius` px, otherwise the face under the pointer. */
  private pick(cx: number, cy: number, radius: number) {
    const layout = this.layout;
    if (!layout) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const x = cx - rect.left;
    const y = cy - rect.top;
    this.root.updateMatrixWorld();
    const m = this.root.matrixWorld;
    const camPos = this.camera.position;
    const faceVisible = layout.shape.faces.map((f) => {
      const n = new THREE.Vector3(...f.n).applyQuaternion(this.root.quaternion);
      const c = new THREE.Vector3(...f.c).applyMatrix4(m);
      return n.dot(camPos.clone().sub(c)) > 0;
    });

    const v = new THREE.Vector3();
    const pv = new THREE.Matrix4().multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse).multiply(m);
    let best = -1;
    let bestD = radius * radius;
    const d = layout.dots;
    for (let i = 0; i < layout.dotFace.length; i++) {
      if (!faceVisible[layout.dotFace[i]]) continue;
      v.set(d[i * 3], d[i * 3 + 1], d[i * 3 + 2]).applyMatrix4(pv);
      const sx = (v.x * 0.5 + 0.5) * this.width;
      const sy = (-v.y * 0.5 + 0.5) * this.height;
      const dd = (sx - x) ** 2 + (sy - y) ** 2;
      if (dd < bestD) [bestD, best] = [dd, i];
    }
    if (best >= 0) return this.cb.onPickViewpoint(best);

    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((x / this.width) * 2 - 1, -(y / this.height) * 2 + 1), this.camera);
    const hit = ray.intersectObjects(this.faceMeshes, false)[0];
    const cl = hit ? layout.shape.faces[hit.object.userData.face as number].cluster : null;
    this.cb.onPickCluster(cl);
  }

  /* ---------------------------------------------------------- Render */

  private resize() {
    this.width = Math.max(1, this.host.clientWidth);
    this.height = Math.max(1, this.host.clientHeight);
    this.renderer.setSize(this.width, this.height);
    this.camera.aspect = this.width / this.height;
    this.fit();
  }

  /** Move the camera back far enough that the whole shape fits, in portrait or landscape. */
  private fit() {
    const r = (this.layout?.shape.radius ?? 1.8) * 1.04;
    const vfov = (this.camera.fov * Math.PI) / 180;
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * this.camera.aspect);
    const dist = r / Math.sin(Math.min(vfov, hfov) / 2);
    this.camera.position.set(0, 0, dist / this.zoom);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateProjectionMatrix();
    this.dirty = true;
  }

  private loop = (now: number) => {
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(50, now - (this.lastRender || now));

    if (this.anim) {
      const t = Math.min(1, (now - this.anim.t0) / this.anim.ms);
      const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
      this.root.quaternion.slerpQuaternions(this.anim.from, this.anim.to, e);
      if (t >= 1) this.anim = undefined;
      this.dirty = true;
    } else if (this.pointers.size === 0 && (Math.abs(this.velocity.x) > 1e-4 || Math.abs(this.velocity.y) > 1e-4)) {
      this.spin(this.velocity.x, this.velocity.y);
      this.velocity.x *= 0.92;
      this.velocity.y *= 0.92;
    } else if (this.autoSpin && this.pointers.size === 0) {
      this.root.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), dt * 0.00012);
      this.dirty = true;
    }
    this.lastRender = now;
    if (!this.dirty) return;
    this.dirty = false;
    this.renderer.render(this.scene, this.camera);
    this.placeLabels();

    this.frames++;
    if (now - this.fpsT0 > 1000) {
      this.cb.onStats({ fps: Math.round((this.frames * 1000) / (now - this.fpsT0)) });
      this.frames = 0;
      this.fpsT0 = now;
    }
  };

  private placeLabels() {
    const layout = this.layout;
    if (!layout) return;
    const camPos = this.camera.position;
    for (const { el, face } of this.labels) {
      const f = layout.shape.faces[face];
      const c = new THREE.Vector3(...f.c).applyMatrix4(this.root.matrixWorld);
      const n = new THREE.Vector3(...f.n).applyQuaternion(this.root.quaternion);
      const facing = n.dot(camPos.clone().sub(c).normalize());
      const p = c.clone().project(this.camera);
      el.style.transform = `translate(${((p.x * 0.5 + 0.5) * this.width).toFixed(1)}px, ${((-p.y * 0.5 + 0.5) * this.height).toFixed(1)}px) translate(-50%, -50%)`;
      el.style.opacity = String(Math.max(0, Math.min(1, (facing - 0.25) * 2.2)));
    }
  }
}
