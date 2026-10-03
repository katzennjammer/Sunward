"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { Layout } from "@/lib/explore/geometry";
import type { ProcessedTopic } from "@/lib/explore/types";
import { ExploreScene } from "./scene";

type Props = {
  topic: ProcessedTopic;
  layout: Layout;
  cluster: number | null;
  highlight: number | null;
  /** Bump `nonce` to turn the shape so `cluster`'s face looks at the viewer. */
  focus: { cluster: number; nonce: number } | null;
  onPickViewpoint: (i: number) => void;
  onPickCluster: (c: number | null) => void;
};

const ctrlBtn: CSSProperties = {
  font: "inherit",
  fontSize: 20,
  fontWeight: 700,
  width: 44,
  height: 44,
  borderRadius: 999,
  border: "1px solid rgba(243,238,226,.35)",
  background: "rgba(23,35,28,.75)",
  color: "#f3eee2",
  cursor: "pointer",
  lineHeight: 1,
};

/** The rotating cube/prism. Drag to turn, pinch or +/− to zoom, tap a dot to open that viewpoint. */
export function ShapeViewer({ topic, layout, cluster, highlight, focus, onPickViewpoint, onPickCluster }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<ExploreScene | null>(null);
  const cbRef = useRef({ onPickViewpoint, onPickCluster });
  const [fps, setFps] = useState<number | null>(null);

  useEffect(() => {
    cbRef.current = { onPickViewpoint, onPickCluster };
  });

  useEffect(() => {
    const scene = new ExploreScene(hostRef.current!, labelRef.current!, {
      onPickViewpoint: (i) => cbRef.current.onPickViewpoint(i),
      onPickCluster: (c) => cbRef.current.onPickCluster(c),
      onStats: (s) => setFps(s.fps),
    });
    sceneRef.current = scene;
    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => sceneRef.current?.setData(topic, layout), [topic, layout]);
  useEffect(() => sceneRef.current?.setSelection(cluster, highlight), [topic, layout, cluster, highlight]);
  useEffect(() => {
    if (focus) sceneRef.current?.turnToCluster(focus.cluster);
  }, [focus]);

  const segments = layout.segments.length / 6;

  return (
    <div>
      <div
        ref={hostRef}
        tabIndex={0}
        role="application"
        aria-roledescription="3D viewpoint map"
        aria-label={`${topic.viewpoints.length} viewpoints on a ${layout.shape.kind}, one face per group. Drag or use arrow keys to turn, plus and minus to zoom. Tap a dot to read that viewpoint. The group list beside it does the same without the map.`}
        onKeyDown={(e) => {
          const s = sceneRef.current;
          if (!s) return;
          const step = 0.35;
          const keys: Record<string, () => void> = {
            ArrowLeft: () => s.rotateBy(-step, 0),
            ArrowRight: () => s.rotateBy(step, 0),
            ArrowUp: () => s.rotateBy(0, -step),
            ArrowDown: () => s.rotateBy(0, step),
            "+": () => s.zoomBy(1.15),
            "=": () => s.zoomBy(1.15),
            "-": () => s.zoomBy(1 / 1.15),
          };
          if (keys[e.key]) {
            e.preventDefault();
            keys[e.key]();
          }
        }}
        style={{
          position: "relative",
          height: "clamp(420px, 62vh, 680px)",
          borderRadius: 28,
          overflow: "hidden",
          background: "radial-gradient(circle at 50% 45%, rgba(255,122,77,.07), rgba(0,0,0,.18) 70%)",
          border: "1px solid rgba(243,238,226,.18)",
          outlineOffset: 4,
        }}
      >
        <div ref={labelRef} aria-hidden="true" style={{ position: "absolute", inset: 0, pointerEvents: "none" }} />
        <div style={{ position: "absolute", right: 14, bottom: 14, display: "flex", gap: 8 }}>
          <button type="button" aria-label="Zoom out" style={ctrlBtn} onClick={() => sceneRef.current?.zoomBy(1 / 1.2)}>
            −
          </button>
          <button type="button" aria-label="Zoom in" style={ctrlBtn} onClick={() => sceneRef.current?.zoomBy(1.2)}>
            +
          </button>
        </div>
      </div>
      <p style={{ margin: "12px 4px 0", fontSize: 15, color: "#b9bdaf", display: "flex", flexWrap: "wrap", gap: "4px 18px" }}>
        <span>Drag to turn · tap a dot to read it · tap a face to open its group</span>
        <span style={{ marginLeft: "auto", fontVariantNumeric: "tabular-nums" }}>
          {topic.viewpoints.length.toLocaleString("en-US")} paths · {segments.toLocaleString("en-US")} line segments
          {fps ? ` · ${fps} fps` : ""}
        </span>
      </p>
    </div>
  );
}
