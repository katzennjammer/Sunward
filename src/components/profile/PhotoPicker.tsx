"use client";

import { useEffect, useId, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { Avatar } from "@/components/explore/panels";
import { useAvatar, setAvatarPath } from "@/lib/avatars";
import { getSupabase } from "@/lib/supabase/client";
import { HEADER_SERIF } from "@/lib/styles";

const OUT = 320; // saved photo size, in pixels
const VIEW = 260; // crop circle on screen

const btn: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 8,
  font: "inherit",
  fontSize: 15,
  fontWeight: 700,
  whiteSpace: "nowrap",
  color: "var(--fg)",
  background: "rgb(var(--fg-rgb) / .09)",
  border: 0,
  borderRadius: 999,
  padding: "9px 16px",
  cursor: "pointer",
};

export function CameraIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" />
      <circle cx="12" cy="13.5" r="3.5" />
    </svg>
  );
}

/** Your photo with a camera button on it, to add, change or remove it. */
export function PhotoButton({ userId, name, size, label = "Change photo", className, style }: { userId: string; name: string; size: number; label?: string; className?: string; style?: CSSProperties }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <span style={{ position: "relative", display: "inline-block", lineHeight: 0 }}>
        <Avatar name={name} id={userId} size={size} />
        <button
          type="button"
          aria-label={label}
          title={label}
          onClick={() => setOpen(true)}
          className={className}
          style={{ ...btn, position: "absolute", right: size > 100 ? 6 : -4, bottom: size > 100 ? 6 : -4, width: 38, height: 38, padding: 0, background: "var(--surface)", border: "1px solid var(--line-strong)", boxShadow: "0 2px 8px rgba(0,0,0,.2)", ...style }}
        >
          <CameraIcon />
        </button>
      </span>
      {open && <PhotoDialog userId={userId} name={name} onClose={() => setOpen(false)} />}
    </>
  );
}

/**
 * Choose a photo, move and zoom it inside the circle, and save. The photo is
 * cropped and shrunk to 320×320 in the browser before it's uploaded, so
 * nothing bigger than that (and no location data from the camera) leaves the phone.
 */
export function PhotoDialog({ userId, name, onClose }: { userId: string; name: string; onClose: () => void }) {
  const id = useId();
  const current = useAvatar(userId);
  const fileInput = useRef<HTMLInputElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, busy]);

  // The image covers the circle at zoom 1; `pos` moves it, kept so the circle stays filled.
  const base = img ? VIEW / Math.min(img.naturalWidth, img.naturalHeight) : 1;
  const w = img ? img.naturalWidth * base * zoom : VIEW;
  const h = img ? img.naturalHeight * base * zoom : VIEW;
  const clamp = (p: { x: number; y: number }, ww = w, hh = h) => ({
    x: Math.min(0, Math.max(VIEW - ww, p.x)),
    y: Math.min(0, Math.max(VIEW - hh, p.y)),
  });

  const pick = (file: File | undefined) => {
    setError("");
    if (!file) return;
    if (!file.type.startsWith("image/")) return setError("Please choose a photo (JPG, PNG, HEIC or WebP).");
    if (file.size > 25 * 1024 * 1024) return setError("That photo is too large. Please choose one under 25 MB.");
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const b = VIEW / Math.min(image.naturalWidth, image.naturalHeight);
      setImg(image);
      setZoom(1);
      setPos({ x: (VIEW - image.naturalWidth * b) / 2, y: (VIEW - image.naturalHeight * b) / 2 });
    };
    image.onerror = () => setError("Couldn't open that photo. Try a JPG or PNG.");
    image.src = url;
  };

  const zoomTo = (z: number) => {
    // Zoom around the middle of the circle.
    const nw = img ? img.naturalWidth * base * z : VIEW;
    const nh = img ? img.naturalHeight * base * z : VIEW;
    const cx = (VIEW / 2 - pos.x) / w;
    const cy = (VIEW / 2 - pos.y) / h;
    setZoom(z);
    setPos(clamp({ x: VIEW / 2 - cx * nw, y: VIEW / 2 - cy * nh }, nw, nh));
  };

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (!img) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y };
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (d) setPos(clamp({ x: d.px + e.clientX - d.x, y: d.py + e.clientY - d.y }));
  };

  const oldPath = async () => {
    const { data } = await getSupabase()!.from("profiles").select("avatar_path").eq("id", userId).maybeSingle();
    return (data as { avatar_path: string | null } | null)?.avatar_path ?? null;
  };

  const save = async () => {
    const supabase = getSupabase();
    if (!supabase || !img) return;
    setBusy(true);
    setError("");
    const canvas = document.createElement("canvas");
    canvas.width = OUT;
    canvas.height = OUT;
    const ctx = canvas.getContext("2d")!;
    const s = OUT / VIEW;
    ctx.drawImage(img, pos.x * s, pos.y * s, w * s, h * s);
    const blob = (type: string) => new Promise<Blob | null>((r) => canvas.toBlob(r, type, 0.86));
    // WebP where the browser can make it (smaller); Safari makes JPEG instead.
    let file = await blob("image/webp");
    if (!file || file.type !== "image/webp") file = await blob("image/jpeg");
    if (!file) {
      setBusy(false);
      return setError("Couldn't prepare the photo. Please try another one.");
    }
    const ext = file.type === "image/webp" ? "webp" : "jpg";
    const path = `${userId}/${Date.now()}.${ext}`;
    const previous = await oldPath();
    const up = await supabase.storage.from("avatars").upload(path, file, { contentType: file.type, cacheControl: "31536000", upsert: false });
    if (up.error) {
      setBusy(false);
      return setError(/bucket|not found/i.test(up.error.message) ? "Photos aren't switched on yet (run the photos SQL file in Supabase)." : "Couldn't upload the photo. Please try again.");
    }
    const { error: err } = await supabase.from("profiles").update({ avatar_path: path }).eq("id", userId);
    if (err) {
      await supabase.storage.from("avatars").remove([path]);
      setBusy(false);
      return setError("Couldn't save the photo. Please try again.");
    }
    if (previous && previous !== path) await supabase.storage.from("avatars").remove([previous]);
    setAvatarPath(userId, path);
    setBusy(false);
    onClose();
  };

  const remove = async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    setBusy(true);
    setError("");
    const previous = await oldPath();
    const { error: err } = await supabase.from("profiles").update({ avatar_path: null }).eq("id", userId);
    if (err) {
      setBusy(false);
      return setError("Couldn't remove the photo. Please try again.");
    }
    if (previous) await supabase.storage.from("avatars").remove([previous]);
    setAvatarPath(userId, null);
    setBusy(false);
    onClose();
  };

  return createPortal(
    <div role="presentation" onPointerDown={(e) => e.target === e.currentTarget && !busy && onClose()} style={{ position: "fixed", inset: 0, zIndex: 80, display: "grid", placeItems: "center", padding: 16, background: "rgba(0,0,0,.45)" }}>
      <div role="dialog" aria-modal="true" aria-labelledby={`${id}-t`} style={{ width: "min(420px, 100%)", maxHeight: "calc(100vh - 32px)", overflowY: "auto", padding: "22px clamp(16px,4vw,26px)", background: "var(--surface)", border: "1px solid rgb(var(--fg-rgb) / .16)", borderRadius: 14, boxShadow: "var(--shadow-pop)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
          <h2 id={`${id}-t`} style={{ margin: 0, flex: 1, fontFamily: HEADER_SERIF, fontWeight: 400, fontSize: 32 }}>
            Profile photo
          </h2>
          <button type="button" aria-label="Close" disabled={busy} onClick={onClose} style={{ ...btn, width: 40, height: 40, padding: 0 }}>
            ×
          </button>
        </div>

        <input ref={fileInput} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => pick(e.target.files?.[0])} />

        <div style={{ display: "grid", justifyItems: "center", gap: 14 }}>
          {img ? (
            <>
              <div
                onPointerDown={down}
                onPointerMove={move}
                onPointerUp={() => (drag.current = null)}
                onPointerCancel={() => (drag.current = null)}
                aria-label="Drag to move the photo"
                style={{ position: "relative", width: VIEW, height: VIEW, borderRadius: "50%", overflow: "hidden", cursor: "grab", touchAction: "none", background: "var(--sunk)", boxShadow: "0 0 0 1px var(--line-strong)" }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- local preview of the chosen file */}
                <img src={img.src} alt="" draggable={false} style={{ position: "absolute", left: pos.x, top: pos.y, width: w, height: h, maxWidth: "none", userSelect: "none", pointerEvents: "none" }} />
              </div>
              <label style={{ display: "flex", alignItems: "center", gap: 10, width: VIEW, fontSize: 14, color: "var(--fg2)" }}>
                Zoom
                <input type="range" min={1} max={3} step={0.01} value={zoom} onChange={(e) => zoomTo(Number(e.target.value))} style={{ flex: 1, accentColor: "var(--accent)" }} />
              </label>
              <p style={{ margin: 0, fontSize: 13, color: "var(--fg3)" }}>Drag the photo to move it.</p>
            </>
          ) : (
            <>
              {current ? (
                // eslint-disable-next-line @next/next/no-img-element -- your current photo
                <img src={current} alt="Your current photo" width={160} height={160} style={{ borderRadius: "50%", objectFit: "cover" }} />
              ) : (
                <Avatar name={name} size={160} />
              )}
              <p style={{ margin: 0, fontSize: 15, color: "var(--fg2)", textAlign: "center" }}>Everyone can see your photo next to your answers and messages.</p>
            </>
          )}
        </div>

        {error && (
          <p role="alert" style={{ margin: "14px 0 0", fontSize: 14, color: "var(--error-text)", textAlign: "center" }}>
            {error}
          </p>
        )}

        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "center", marginTop: 18 }}>
          {img ? (
            <>
              <button type="button" disabled={busy} onClick={() => fileInput.current?.click()} style={btn}>
                Choose another
              </button>
              <button type="button" disabled={busy} onClick={save} className="hv-accent-bg" style={{ ...btn, color: "var(--on-accent)", background: "var(--accent)" }}>
                {busy ? "Saving…" : "Save photo"}
              </button>
            </>
          ) : (
            <>
              {current && (
                <button type="button" disabled={busy} onClick={remove} style={btn}>
                  {busy ? "Removing…" : "Remove photo"}
                </button>
              )}
              <button type="button" disabled={busy} onClick={() => fileInput.current?.click()} className="hv-accent-bg" style={{ ...btn, color: "var(--on-accent)", background: "var(--accent)" }}>
                <CameraIcon />
                {current ? "Choose a new photo" : "Choose a photo"}
              </button>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
