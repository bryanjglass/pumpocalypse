export interface Vec {
  x: number;
  y: number;
}
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

export const inflate = (r: Rect, d: number): Rect => ({ x: r.x - d, y: r.y - d, w: r.w + d * 2, h: r.h + d * 2 });

export const inRect = (x: number, y: number, r: Rect, pad = 0) =>
  x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;

/** Distance from a point to a rectangle (0 when inside). */
export function distToRect(x: number, y: number, r: Rect) {
  const dx = Math.max(r.x - x, 0, x - (r.x + r.w));
  const dy = Math.max(r.y - y, 0, y - (r.y + r.h));
  return Math.hypot(dx, dy);
}

export function nearestOnRect(x: number, y: number, r: Rect, out: Vec) {
  out.x = clamp(x, r.x, r.x + r.w);
  out.y = clamp(y, r.y, r.y + r.h);
  return out;
}

/** Pushes a circle out of a rectangle. Returns true if they overlapped. */
export function pushOutOfRect(p: Vec, radius: number, r: Rect) {
  const nx = clamp(p.x, r.x, r.x + r.w);
  const ny = clamp(p.y, r.y, r.y + r.h);
  const dx = p.x - nx;
  const dy = p.y - ny;
  const d2 = dx * dx + dy * dy;
  if (d2 >= radius * radius) return false;
  if (d2 > 0.0001) {
    const d = Math.sqrt(d2);
    p.x = nx + (dx / d) * radius;
    p.y = ny + (dy / d) * radius;
    return true;
  }
  // Centre is inside: leave through the nearest edge.
  const left = p.x - r.x;
  const right = r.x + r.w - p.x;
  const top = p.y - r.y;
  const bottom = r.y + r.h - p.y;
  const m = Math.min(left, right, top, bottom);
  if (m === left) p.x = r.x - radius;
  else if (m === right) p.x = r.x + r.w + radius;
  else if (m === top) p.y = r.y - radius;
  else p.y = r.y + r.h + radius;
  return true;
}

export function angleDiff(a: number, b: number) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Small seedable PRNG so waves and map decoration are reproducible in tests. */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** True if the segment (x0,y0)-(x1,y1) passes through the rectangle. */
export function segmentHitsRect(x0: number, y0: number, x1: number, y1: number, r: Rect) {
  let t0 = 0;
  let t1 = 1;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const clip = (p: number, q: number) => {
    if (p === 0) return q >= 0;
    const t = q / p;
    if (p < 0) {
      if (t > t1) return false;
      if (t > t0) t0 = t;
    } else {
      if (t < t0) return false;
      if (t < t1) t1 = t;
    }
    return true;
  };
  return clip(-dx, x0 - r.x) && clip(dx, r.x + r.w - x0) && clip(-dy, y0 - r.y) && clip(dy, r.y + r.h - y0) && t0 <= t1;
}
