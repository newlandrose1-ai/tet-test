/**
 * Session 78 — ONE shared circle-collision system for every mode (deploy, The Pit, Skirmish).
 *
 * Patterns taken from the reference kit (re-implemented here, no dependencies):
 *  - collision-2d: allocation-free routines that write into caller-owned result objects.
 *  - sat-js: circle-vs-circle and circle-vs-box closest-point / minimum-translation tests.
 *  - collide-and-slide-2d: resolve the deepest contact first and re-test, so motion keeps
 *    its tangential component and the body slides along cover instead of stopping.
 *  - check2d / Box2D chain shapes: "ghost corner" rejection — a box corner that sits inside
 *    a neighbouring box is an internal seam, never a contact (this is the corner-snag fix).
 *  - broad-phase-collision-spatial-hash / spatial-hash-grid: uniform-grid broad phase with
 *    reusable buckets and a stamp array for duplicate-free queries.
 *
 * Pure module: no engine imports, so the headless sim can drive it directly.
 */

export interface RectCollider {
  x: number;
  y: number;
  width: number;
  height: number;
  alive: boolean;
}

export interface CircleBody {
  x: number;
  y: number;
  radius: number;
}

/** Minimal clutter shape the collider-radius helper needs. */
export interface PropShape {
  x: number;
  y: number;
  width: number;
  height: number;
  clutterType: string;
}

/** PROPOSED — prop collider radius as a fraction of the mean half-size ((w + h) / 4).
 *  The renderer draws every prop inside exactly this circle, so art and collider match. */
export const PROP_RADIUS_FACTOR: Record<string, number> = {
  BARREL: 0.92,
  TIRE_STACK: 0.96,
  PILLAR: 0.94,
  PIPE: 0.9,
  CRATE: 0.96,
  CONTAINER: 1.0,
  DEBRIS: 0.82,
};

/** Visible-silhouette radius of a clutter prop (world units). */
export function propRadius(cl: PropShape): number {
  const f = PROP_RADIUS_FACTOR[cl.clutterType] ?? 0.9;
  return (cl.width + cl.height) * 0.25 * f;
}

/** Shared contact result — callers pass their own instance (no allocation per test). */
export interface Contact {
  nx: number;
  ny: number;
  depth: number;
}

export function makeContact(): Contact {
  return { nx: 0, ny: 0, depth: 0 };
}

const SEAM_EPS = 0.75;
/** PROPOSED — cover seams that step out by up to this many world px are smoothed into one
 *  face (a corner that close to a neighbouring box is treated as the face it belongs to). */
export const SEAM_STEP_TOL = 8;

function pointInsideRect(px: number, py: number, r: RectCollider, eps: number): boolean {
  return px >= r.x - eps && px <= r.x + r.width + eps && py >= r.y - eps && py <= r.y + r.height + eps;
}

/**
 * Circle vs axis-aligned rect. Writes the push-out normal + depth into `out`.
 * Returns 0 = no contact, 1 = face contact, 2 = corner contact (closest point is a vertex).
 */
export function circleRectContact(
  cx: number, cy: number, r: number,
  rx: number, ry: number, rw: number, rh: number,
  out: Contact,
): number {
  const qx = cx < rx ? rx : cx > rx + rw ? rx + rw : cx;
  const qy = cy < ry ? ry : cy > ry + rh ? ry + rh : cy;
  const dx = cx - qx;
  const dy = cy - qy;
  const d2 = dx * dx + dy * dy;
  if (d2 >= r * r) return 0;
  if (d2 > 1e-9) {
    const d = Math.sqrt(d2);
    out.nx = dx / d;
    out.ny = dy / d;
    out.depth = r - d;
    return dx !== 0 && dy !== 0 ? 2 : 1;
  }
  // Centre inside the rect — leave along the shortest axis.
  const hw = rw * 0.5, hh = rh * 0.5;
  const ox = cx - (rx + hw), oy = cy - (ry + hh);
  const px = hw + r - Math.abs(ox);
  const py = hh + r - Math.abs(oy);
  if (px < py) { out.nx = ox >= 0 ? 1 : -1; out.ny = 0; out.depth = px; }
  else { out.nx = 0; out.ny = oy >= 0 ? 1 : -1; out.depth = py; }
  return 1;
}

/** Circle vs circle. Returns true and writes the normal (pointing from B to A) + depth. */
export function circleCircleContact(
  ax: number, ay: number, ar: number,
  bx: number, by: number, br: number,
  out: Contact,
): boolean {
  const dx = ax - bx, dy = ay - by;
  const rr = ar + br;
  const d2 = dx * dx + dy * dy;
  if (d2 >= rr * rr) return false;
  if (d2 > 1e-9) {
    const d = Math.sqrt(d2);
    out.nx = dx / d; out.ny = dy / d; out.depth = rr - d;
  } else {
    out.nx = 1; out.ny = 0; out.depth = rr;
  }
  return true;
}

/** Overlap test only (no push) — dash-breach detection. */
export function circleOverlapsRect(cx: number, cy: number, r: number, w: RectCollider): boolean {
  const qx = cx < w.x ? w.x : cx > w.x + w.width ? w.x + w.width : cx;
  const qy = cy < w.y ? w.y : cy > w.y + w.height ? w.y + w.height : cy;
  const dx = cx - qx, dy = cy - qy;
  return dx * dx + dy * dy < r * r;
}

/**
 * Segment (x0,y0)→(x1,y1) vs rect, slab method. Returns entry t in [0,1] or -1 if missed.
 * A segment that starts inside the rect returns 0. Swept test for fast projectiles.
 */
export function segmentRectT(
  x0: number, y0: number, x1: number, y1: number,
  rx: number, ry: number, rw: number, rh: number,
): number {
  const dx = x1 - x0, dy = y1 - y0;
  let tmin = 0, tmax = 1;
  if (Math.abs(dx) < 1e-9) {
    if (x0 < rx || x0 > rx + rw) return -1;
  } else {
    const inv = 1 / dx;
    let t1 = (rx - x0) * inv, t2 = (rx + rw - x0) * inv;
    if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return -1;
  }
  if (Math.abs(dy) < 1e-9) {
    if (y0 < ry || y0 > ry + rh) return -1;
  } else {
    const inv = 1 / dy;
    let t1 = (ry - y0) * inv, t2 = (ry + rh - y0) * inv;
    if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return -1;
  }
  return tmin;
}

/** Segment vs circle — entry t in [0,1] or -1. Starting inside returns 0. */
export function segmentCircleT(
  x0: number, y0: number, x1: number, y1: number,
  cx: number, cy: number, r: number,
): number {
  const fx = x0 - cx, fy = y0 - cy;
  const c = fx * fx + fy * fy - r * r;
  if (c <= 0) return 0;
  const dx = x1 - x0, dy = y1 - y0;
  const a = dx * dx + dy * dy;
  if (a < 1e-9) return -1;
  const b = 2 * (fx * dx + fy * dy);
  const disc = b * b - 4 * a * c;
  if (disc < 0) return -1;
  const t = (-b - Math.sqrt(disc)) / (2 * a);
  return t >= 0 && t <= 1 ? t : -1;
}

/**
 * Uniform-grid broad phase over integer ids. Buckets are reused between rebuilds and
 * queries de-duplicate through a stamp array, so steady-state use allocates nothing.
 */
export class SpatialHash {
  private readonly inv: number;
  private readonly buckets = new Map<number, number[]>();
  private readonly used: number[][] = [];
  private stamps = new Int32Array(256);
  private stamp = 0;

  constructor(readonly cellSize = 128) {
    this.inv = 1 / cellSize;
  }

  clear(): void {
    for (let i = 0; i < this.used.length; i++) this.used[i].length = 0;
    this.used.length = 0;
  }

  insert(id: number, x: number, y: number, w: number, h: number): void {
    if (id >= this.stamps.length) {
      const grown = new Int32Array(Math.max(id + 1, this.stamps.length * 2));
      grown.set(this.stamps);
      this.stamps = grown;
    }
    const inv = this.inv;
    const x0 = Math.floor(x * inv), x1 = Math.floor((x + w) * inv);
    const y0 = Math.floor(y * inv), y1 = Math.floor((y + h) * inv);
    for (let gx = x0; gx <= x1; gx++) {
      for (let gy = y0; gy <= y1; gy++) {
        const key = (gx + 2048) * 4096 + (gy + 2048);
        let b = this.buckets.get(key);
        if (!b) { b = []; this.buckets.set(key, b); }
        if (b.length === 0) this.used.push(b);
        b.push(id);
      }
    }
  }

  /** Writes unique ids overlapping the box into `out`; returns the count. */
  query(x: number, y: number, w: number, h: number, out: number[]): number {
    out.length = 0;
    this.stamp++;
    if (this.stamp > 0x7ffffff0) { this.stamps.fill(0); this.stamp = 1; }
    const st = this.stamp;
    const inv = this.inv;
    const x0 = Math.floor(x * inv), x1 = Math.floor((x + w) * inv);
    const y0 = Math.floor(y * inv), y1 = Math.floor((y + h) * inv);
    for (let gx = x0; gx <= x1; gx++) {
      for (let gy = y0; gy <= y1; gy++) {
        const b = this.buckets.get((gx + 2048) * 4096 + (gy + 2048));
        if (!b) continue;
        for (let i = 0; i < b.length; i++) {
          const id = b[i];
          if (this.stamps[id] !== st) { this.stamps[id] = st; out.push(id); }
        }
      }
    }
    return out.length;
  }
}

/**
 * Collide-and-slide resolver. Fill it with the candidate solids for one body
 * (addRect / addCircle), then call resolve(). Iterates deepest-contact-first so a
 * body pressed into a flush run of boxes slides along the face with no corner snag.
 */
export class CircleResolver {
  private rects: RectCollider[] = [];
  private nRects = 0;
  private circ = new Float64Array(3 * 64);
  private nCirc = 0;
  private readonly c = makeContact();
  /** Normal of the last contact pushed (0,0 when nothing touched). */
  lastNx = 0;
  lastNy = 0;

  reset(): void { this.nRects = 0; this.nCirc = 0; }

  addRect(r: RectCollider): void { this.rects[this.nRects++] = r; }

  addCircle(x: number, y: number, r: number): void {
    if ((this.nCirc + 1) * 3 > this.circ.length) {
      const g = new Float64Array(this.circ.length * 2);
      g.set(this.circ);
      this.circ = g;
    }
    const o = this.nCirc * 3;
    this.circ[o] = x; this.circ[o + 1] = y; this.circ[o + 2] = r;
    this.nCirc++;
  }

  get count(): number { return this.nRects + this.nCirc; }

  /** Corner of rect `self` at (px,py): 1 = buried in a neighbour (internal seam, ignore),
   *  2 / 3 = within SEAM_STEP_TOL of a neighbour (micro-step seam): use self's y-face (2)
   *  or x-face (3) — the axis along which the step is offset. 0 = real corner. */
  private cornerSeam(px: number, py: number, self: number): number {
    let near = 0;
    for (let j = 0; j < this.nRects; j++) {
      if (j === self) continue;
      const o = this.rects[j];
      if (!o.alive) continue;
      if (pointInsideRect(px, py, o, SEAM_EPS)) return 1;
      if (near === 0 && pointInsideRect(px, py, o, SEAM_STEP_TOL)) {
        const ox = Math.max(o.x - px, 0, px - (o.x + o.width));
        const oy = Math.max(o.y - py, 0, py - (o.y + o.height));
        near = oy >= ox ? 2 : 3;
      }
    }
    return near;
  }

  resolve(body: CircleBody, iterations = 4): number {
    const c = this.c;
    const r = body.radius;
    let total = 0;
    this.lastNx = 0; this.lastNy = 0;
    for (let it = 0; it < iterations; it++) {
      let best = 0, bnx = 0, bny = 0;
      for (let i = 0; i < this.nRects; i++) {
        const w = this.rects[i];
        if (!w.alive) continue;
        const kind = circleRectContact(body.x, body.y, r, w.x, w.y, w.width, w.height, c);
        if (kind === 0 || c.depth <= best) continue;
        if (kind === 2) {
          const dist = r - c.depth;
          const dx = c.nx * dist, dy = c.ny * dist;
          const seam = this.cornerSeam(body.x - dx, body.y - dy, i);
          if (seam === 1) continue;
          if (seam >= 2) {
            // Treat as the face the body is riding along (the seam's offset axis).
            if (seam === 2) { c.nx = 0; c.ny = dy >= 0 ? 1 : -1; c.depth = r - Math.abs(dy); }
            else { c.nx = dx >= 0 ? 1 : -1; c.ny = 0; c.depth = r - Math.abs(dx); }
            if (c.depth <= best) continue;
          }
        }
        best = c.depth; bnx = c.nx; bny = c.ny;
      }
      for (let i = 0; i < this.nCirc; i++) {
        const o = i * 3;
        if (!circleCircleContact(body.x, body.y, r, this.circ[o], this.circ[o + 1], this.circ[o + 2], c)) continue;
        if (c.depth > best) { best = c.depth; bnx = c.nx; bny = c.ny; }
      }
      if (best <= 1e-4) break;
      body.x += bnx * best;
      body.y += bny * best;
      total += best;
      this.lastNx = bnx; this.lastNy = bny;
    }
    return total;
  }
}
