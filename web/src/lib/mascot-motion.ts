"use client";

/**
 * One requestAnimationFrame loop drives every mascot on the page: eyes ease toward
 * the cursor (frame-rate independent) and blink at random.
 *
 * Smoothness rules:
 * - The loop never reads layout. Positions are measured in a batch only when
 *   something may have moved (resize, any scroll, a new mascot), at the start of a frame.
 * - Only mascots on screen are updated, and only when their eyes visibly moved.
 * - Only transforms change.
 */

type Entry = {
  svg: SVGSVGElement;
  lids: SVGElement[];
  cx: number;
  cy: number;
  w: number;
  visible: boolean;
  x: number;
  y: number;
  shownX: number;
  shownY: number;
  shownS: number;
  nextBlink: number;
  blinkStart: number;
};

const MAX_OFFSET = 7; // in the 100-unit viewBox
const BLINK_MS = 160;

const entries = new Set<Entry>();
let pointer: { x: number; y: number } | null = null;
let raf = 0;
let last = 0;
let dirty = true;
let listening = false;
let observer: IntersectionObserver | null = null;
const bySvg = new WeakMap<Element, Entry>();

function reducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function markDirty() {
  dirty = true;
}

function scheduleBlink(now: number) {
  return now + 2200 + Math.random() * 4200;
}

function measure() {
  for (const e of entries) {
    const r = e.svg.getBoundingClientRect();
    e.cx = r.left + r.width / 2;
    e.cy = r.top + r.height * 0.45;
    e.w = r.width;
  }
  dirty = false;
}

function tick(now: number) {
  // Reads first (only when needed), then writes: no forced layout inside the frame.
  if (dirty) measure();

  const dt = Math.min(0.05, (now - (last || now)) / 1000);
  last = now;
  const k = 1 - Math.pow(0.1, dt / 0.16);

  for (const e of entries) {
    if (!e.visible) continue;
    let tx = 0;
    let ty = 0;
    if (pointer) {
      const dx = pointer.x - e.cx;
      const dy = pointer.y - e.cy;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      const reach = Math.min(1, dist / Math.max(140, e.w * 2));
      tx = (dx / dist) * MAX_OFFSET * reach;
      ty = (dy / dist) * MAX_OFFSET * 0.8 * reach;
    }
    e.x += (tx - e.x) * k;
    e.y += (ty - e.y) * k;

    let s = 1;
    if (now >= e.nextBlink && e.blinkStart === 0) e.blinkStart = now;
    if (e.blinkStart) {
      const t = (now - e.blinkStart) / BLINK_MS;
      s = t >= 1 ? 1 : Math.max(0.08, Math.abs(1 - 2 * t));
      if (t >= 1) {
        e.blinkStart = 0;
        e.nextBlink = Math.random() < 0.2 ? now + 180 : scheduleBlink(now);
      }
    }

    if (Math.abs(e.x - e.shownX) < 0.02 && Math.abs(e.y - e.shownY) < 0.02 && s === e.shownS) continue;
    e.shownX = e.x;
    e.shownY = e.y;
    e.shownS = s;
    const tf = `translate(${e.x.toFixed(2)}px, ${e.y.toFixed(2)}px) scaleY(${s.toFixed(3)})`;
    for (const lid of e.lids) lid.style.transform = tf;
  }
  raf = entries.size ? requestAnimationFrame(tick) : 0;
}

function listen() {
  if (listening) return;
  listening = true;
  window.addEventListener("pointermove", (e) => (pointer = { x: e.clientX, y: e.clientY }), { passive: true });
  document.addEventListener("pointerleave", () => (pointer = null));
  // Capture catches scrolling inside any container (the chat list), not just the window.
  window.addEventListener("scroll", markDirty, { passive: true, capture: true });
  window.addEventListener("resize", markDirty);
  // Layout can shift without a scroll (new messages, fonts loading): re-measure now and then.
  window.setInterval(markDirty, 1500);
  observer = new IntersectionObserver(
    (list) => {
      for (const item of list) {
        const entry = bySvg.get(item.target);
        if (entry) entry.visible = item.isIntersecting;
      }
    },
    { rootMargin: "100px" },
  );
}

export function registerMascot(svg: SVGSVGElement, _eyes: SVGGElement, lids: SVGElement[]) {
  if (reducedMotion()) return () => {};
  listen();
  const entry: Entry = {
    svg,
    lids,
    cx: 0,
    cy: 0,
    w: 0,
    visible: true,
    x: 0,
    y: 0,
    shownX: 99,
    shownY: 99,
    shownS: 99,
    nextBlink: scheduleBlink(performance.now()),
    blinkStart: 0,
  };
  entries.add(entry);
  bySvg.set(svg, entry);
  observer?.observe(svg);
  dirty = true;
  if (!raf) {
    last = 0;
    raf = requestAnimationFrame(tick);
  }
  return () => {
    entries.delete(entry);
    observer?.unobserve(svg);
  };
}
