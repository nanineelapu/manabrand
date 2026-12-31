"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { FallbackImage as Image } from "@/components/brand/fallback-image";
import { ChevronLeft, ChevronRight, Minus, Plus, X } from "lucide-react";
import { isOptimisable } from "@/components/brand/product-image";
import { cn } from "@/lib/utils";

/**
 * Full-screen photo viewer. No library: pointer events drive everything, and gestures write straight to the
 * DOM (no React re-render per frame), so it stays smooth on cheap phones.
 *  - swipe / arrows / thumbnails move between photos (only the current one and its two neighbours are mounted)
 *  - pinch, double-tap, wheel, +/− buttons zoom; drag pans while zoomed
 *  - swipe down (or Esc / ✕) closes
 */
const MAX_ZOOM = 5;
const DOUBLE_TAP_ZOOM = 2.5;

export function ImageViewer({ images, start, title, onClose }: { images: string[]; start: number; title: string; onClose: (lastIndex: number) => void }) {
  const [index, setIndex] = useState(start);
  const [zoomed, setZoomed] = useState(false);          // only drives the UI (hint + reset button), never the gesture maths
  const indexRef = useRef(start);
  const stage = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const cur = useRef<HTMLDivElement | null>(null);       // the zoomable wrapper of the current slide
  const thumbs = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const tf = useRef({ s: 1, x: 0, y: 0 });
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const g = useRef({ mode: "none" as "none" | "pending" | "swipe" | "close" | "pan" | "pinch", sx: 0, sy: 0, lx: 0, ly: 0, t0: 0, dist: 0, mx: 0, my: 0, w: 1, h: 1, lastTap: 0, tapX: 0, tapY: 0, busy: false });
  const n = images.length;
  useEffect(() => { indexRef.current = index; }, [index]);

  const apply = useCallback((animate = false) => {
    const el = cur.current; if (!el) return;
    const { s, x, y } = tf.current;
    el.style.transition = animate ? "transform 220ms cubic-bezier(0.22,1,0.36,1)" : "none";
    el.style.transform = s === 1 && x === 0 && y === 0 ? "" : `translate3d(${x}px,${y}px,0) scale(${s})`;
    setZoomed((z) => (z === s > 1.01 ? z : s > 1.01));
  }, []);
  const clamp = () => {
    const t = tf.current, { w, h } = g.current;
    const mx = Math.max(0, (t.s - 1) * w / 2), my = Math.max(0, (t.s - 1) * h / 2);
    t.x = Math.min(mx, Math.max(-mx, t.x)); t.y = Math.min(my, Math.max(-my, t.y));
  };
  const measure = () => { const r = stage.current?.getBoundingClientRect(); if (r) { g.current.w = r.width; g.current.h = r.height; } return r; };
  /** zoom to `ns`, keeping the point (cx, cy) — measured from the stage centre — fixed on screen */
  const zoomAt = (cx: number, cy: number, ns: number) => {
    const t = tf.current; ns = Math.min(MAX_ZOOM, Math.max(1, ns));
    t.x = cx - (cx - t.x) * (ns / t.s); t.y = cy - (cy - t.y) * (ns / t.s); t.s = ns;
    if (ns === 1) { t.x = 0; t.y = 0; } else clamp();
  };
  const resetZoom = (animate = false) => { tf.current = { s: 1, x: 0, y: 0 }; apply(animate); };

  const go = useCallback((to: number) => {
    if (to < 0 || to >= n || to === indexRef.current) return;
    tf.current = { s: 1, x: 0, y: 0 }; apply();
    indexRef.current = to; setIndex(to);
  }, [n, apply]);

  /** swipe finished past the threshold: slide the track over, then swap the index in the same frame (no flash) */
  const commit = (dir: 1 | -1) => {
    const tr = track.current; if (!tr) return;
    g.current.busy = true;
    tr.style.transition = "transform 180ms ease-out"; tr.style.transform = `translate3d(${-dir * g.current.w}px,0,0)`;
    setTimeout(() => {
      indexRef.current += dir; flushSync(() => setIndex(indexRef.current));
      tr.style.transition = "none"; tr.style.transform = ""; g.current.busy = false;
    }, 180);
  };
  const springBack = () => {
    const tr = track.current, bd = backdrop.current; if (!tr) return;
    tr.style.transition = "transform 200ms cubic-bezier(0.22,1,0.36,1)"; tr.style.transform = "";
    if (bd) { bd.style.transition = "opacity 200ms"; bd.style.opacity = ""; }
  };

  const onDown = (e: React.PointerEvent) => {
    if (g.current.busy) return;
    if ((e.target as HTMLElement).closest("[data-ui]")) return;
    stage.current?.setPointerCapture(e.pointerId); measure();
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const k = g.current;
    if (pts.current.size === 2) {
      const [a, b] = [...pts.current.values()];
      k.mode = "pinch"; k.dist = Math.hypot(a.x - b.x, a.y - b.y) || 1; k.mx = (a.x + b.x) / 2; k.my = (a.y + b.y) / 2;
    } else if (pts.current.size === 1) {
      k.sx = k.lx = e.clientX; k.sy = k.ly = e.clientY; k.t0 = e.timeStamp;
      k.mode = tf.current.s > 1.01 ? "pan" : "pending";
    }
  };

  const onMove = (e: React.PointerEvent) => {
    const p = pts.current.get(e.pointerId); if (!p) return;
    p.x = e.clientX; p.y = e.clientY;
    const k = g.current, r = stage.current?.getBoundingClientRect(); if (!r) return;
    const cx0 = r.left + r.width / 2, cy0 = r.top + r.height / 2;
    if (k.mode === "pinch" && pts.current.size >= 2) {
      const [a, b] = [...pts.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y) || 1, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      zoomAt(mx - cx0, my - cy0, tf.current.s * (dist / k.dist));
      tf.current.x += mx - k.mx; tf.current.y += my - k.my; clamp();
      k.dist = dist; k.mx = mx; k.my = my; apply();
    } else if (k.mode === "pan") {
      tf.current.x += e.clientX - k.lx; tf.current.y += e.clientY - k.ly; clamp();
      k.lx = e.clientX; k.ly = e.clientY; apply();
    } else if (k.mode === "pending") {
      const dx = e.clientX - k.sx, dy = e.clientY - k.sy;
      if (Math.hypot(dx, dy) > 8) { k.mode = Math.abs(dx) > Math.abs(dy) ? "swipe" : "close"; if (track.current) track.current.style.transition = "none"; }
    }
    if (k.mode === "swipe") {
      let dx = e.clientX - k.sx;
      if ((dx > 0 && indexRef.current === 0) || (dx < 0 && indexRef.current === n - 1)) dx *= 0.3;   // rubber band at the ends
      if (track.current) track.current.style.transform = `translate3d(${dx}px,0,0)`;
    } else if (k.mode === "close") {
      const dy = e.clientY - k.sy;
      if (track.current) track.current.style.transform = `translate3d(0,${dy}px,0) scale(${1 - Math.min(Math.abs(dy) / 1200, 0.15)})`;
      if (backdrop.current) { backdrop.current.style.transition = "none"; backdrop.current.style.opacity = String(1 - Math.min(Math.abs(dy) / 350, 0.7)); }
    }
  };

  const onUp = (e: React.PointerEvent) => {
    if (!pts.current.has(e.pointerId)) return;
    pts.current.delete(e.pointerId);
    const k = g.current;
    if (k.mode === "pinch") {
      if (pts.current.size === 1) { const [rest] = [...pts.current.values()]; k.lx = rest.x; k.ly = rest.y; k.mode = "pan"; }
      if (pts.current.size === 0 || tf.current.s < 1.05) { if (tf.current.s < 1.05) resetZoom(true); }
      if (pts.current.size === 0) k.mode = "none";
      return;
    }
    if (pts.current.size > 0) return;
    const dx = e.clientX - k.sx, dy = e.clientY - k.sy, dt = Math.max(1, e.timeStamp - k.t0);
    const mode = k.mode; k.mode = "none";
    if (mode === "swipe") {
      const dir = dx < 0 ? 1 : -1, can = dir === 1 ? indexRef.current < n - 1 : indexRef.current > 0;
      if (can && (Math.abs(dx) > k.w * 0.18 || Math.abs(dx) / dt > 0.5)) commit(dir as 1 | -1); else springBack();
    } else if (mode === "close") {
      if (Math.abs(dy) > 110 || Math.abs(dy) / dt > 0.7) onClose(indexRef.current); else springBack();
    } else if (mode === "pan") {
      if (tf.current.s < 1.05) resetZoom(true);
      else if (Math.hypot(dx, dy) < 6) tapped(e);        // a tap while zoomed in can still be the 2nd tap of a double-tap
    } else if (mode === "pending") tapped(e);
  };

  /** two quick taps: zoom in on the spot, or back out */
  const tapped = (e: React.PointerEvent) => {
    const k = g.current, now = e.timeStamp, r = stage.current?.getBoundingClientRect(); if (!r) return;
    if (now - k.lastTap < 300 && Math.hypot(e.clientX - k.tapX, e.clientY - k.tapY) < 30) {
      k.lastTap = 0;
      if (tf.current.s > 1.01) resetZoom(true); else { zoomAt(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2, DOUBLE_TAP_ZOOM); apply(true); }
    } else { k.lastTap = now; k.tapX = e.clientX; k.tapY = e.clientY; }
  };

  const step = (f: number) => { measure(); zoomAt(0, 0, tf.current.s * f); apply(true); };

  // keyboard + wheel (the wheel listener is native: React's is passive and could not stop the page zooming on trackpad pinch)
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose(indexRef.current);
      else if (e.key === "ArrowRight") go(indexRef.current + 1);
      else if (e.key === "ArrowLeft") go(indexRef.current - 1);
      else if (e.key === "+" || e.key === "=") step(1.5);
      else if (e.key === "-") step(1 / 1.5);
      else if (e.key === "0") resetZoom(true);
    };
    document.addEventListener("keydown", key);
    const el = stage.current;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = measure(); if (!r) return;
      zoomAt(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2, tf.current.s * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0025)));
      apply();
    };
    el?.addEventListener("wheel", wheel, { passive: false });
    return () => { document.removeEventListener("keydown", key); el?.removeEventListener("wheel", wheel); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // lock page scroll while open; hand focus to ✕ and back
  useEffect(() => {
    const prevOverflow = document.body.style.overflow, prevFocus = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden"; closeBtn.current?.focus(); measure();
    return () => { document.body.style.overflow = prevOverflow; prevFocus?.focus?.(); };
  }, []);

  // keep the active thumbnail in view
  useEffect(() => {
    const t = thumbs.current?.children[index] as HTMLElement | undefined;
    t?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [index]);

  const slides = [index - 1, index, index + 1].filter((i) => i >= 0 && i < n);

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`${title} — photos`} className="fixed inset-0 z-[90] select-none text-white">
      <div ref={backdrop} className="absolute inset-0 bg-black" aria-hidden />

      <div ref={stage} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
        className="absolute inset-x-0 top-14 bottom-[5.75rem] touch-none overflow-hidden md:bottom-24">
        <div ref={track} className="absolute inset-0 will-change-transform">
          {slides.map((i) => {
            const isCur = i === index, src = images[i];
            return (
              <div key={i} className="absolute top-0 h-full w-full" style={{ left: `${(i - index) * 100}%` }}>
                <div ref={isCur ? cur : undefined} className={cn("absolute inset-0 will-change-transform", zoomed && isCur ? "cursor-grab active:cursor-grabbing" : "md:cursor-zoom-in")}>
                  <Image src={src} alt={isCur ? `${title} — photo ${i + 1} of ${n}` : ""} fill draggable={false} priority={isCur}
                    sizes="(min-width: 1024px) 1400px, 200vw" unoptimized={!isOptimisable(src)} className="object-contain" />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* top bar */}
      <div data-ui className="absolute inset-x-0 top-0 flex h-14 items-center justify-between px-3 sm:px-5">
        <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tabular-nums">{index + 1} / {n}</span>
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Zoom out" onClick={() => step(1 / 1.5)} className="hidden size-10 place-items-center rounded-full bg-white/10 hover:bg-white/20 md:grid"><Minus className="size-5" /></button>
          <button type="button" aria-label="Zoom in" onClick={() => step(1.5)} className="hidden size-10 place-items-center rounded-full bg-white/10 hover:bg-white/20 md:grid"><Plus className="size-5" /></button>
          {zoomed && <button type="button" onClick={() => resetZoom(true)} className="h-10 rounded-full bg-white/10 px-4 text-xs font-semibold hover:bg-white/20">Reset</button>}
          <button ref={closeBtn} type="button" aria-label="Close photos" onClick={() => onClose(indexRef.current)} className="grid size-10 place-items-center rounded-full bg-white text-black"><X className="size-5" /></button>
        </div>
      </div>

      {/* desktop arrows */}
      {n > 1 && (<>
        <button data-ui type="button" aria-label="Previous photo" disabled={index === 0} onClick={() => go(index - 1)} className="absolute left-4 top-1/2 hidden size-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-30 md:grid"><ChevronLeft className="size-6" /></button>
        <button data-ui type="button" aria-label="Next photo" disabled={index === n - 1} onClick={() => go(index + 1)} className="absolute right-4 top-1/2 hidden size-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-30 md:grid"><ChevronRight className="size-6" /></button>
      </>)}

      {/* thumbnails + hint */}
      <div data-ui className="absolute inset-x-0 bottom-0 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <p className="pb-1.5 text-center text-[11px] font-medium text-white/60">
          <span className="md:hidden">{zoomed ? "Drag to move · pinch to zoom out" : "Pinch or double-tap to zoom · swipe for more photos"}</span>
          <span className="hidden md:inline">Scroll or use + / − to zoom · drag to move · ← → for more photos</span>
        </p>
        {n > 1 && (
          <div ref={thumbs} className="no-scrollbar flex justify-start gap-2 overflow-x-auto px-3 sm:justify-center" role="tablist" aria-label="Photos">
            {images.map((src, i) => (
              <button key={i} type="button" role="tab" aria-selected={i === index} aria-label={`Photo ${i + 1}`} onClick={() => go(i)}
                className={cn("relative aspect-[3/4] h-14 shrink-0 overflow-hidden rounded-md border-2 bg-white/5 transition md:h-16", i === index ? "border-white" : "border-transparent opacity-60 hover:opacity-100")}>
                <Image src={src} alt="" fill sizes="64px" unoptimized={!isOptimisable(src)} className="object-cover" draggable={false} />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
