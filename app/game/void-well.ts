// ============================================================
// SLICE N — VOID WELL SYSTEM
// Pooled wormhole hazard: field sampling (drag / slow / DoT intensity),
// N5 escalation by active count, throttled tick, placeholder render.
// Engine owns WHO gets pulled; this module owns WHAT the field is.
// Zero per-frame allocation: fixed pool, one reused sample object,
// field sprite pre-rendered once.
// ============================================================

import { VOID_WELL as V } from './void-well-config';
import type { JuiceView } from './juice-fx';

export interface VoidWell {
  active: boolean;
  x: number;
  y: number;
  age: number;
  seed: number;
}

/** Reused result of a field query. */
export interface VoidSample {
  inField: boolean;
  pulled: boolean; // any pull this frame (in a field, or the map-wide pull toward the nearest well)
  ax: number;     // pull acceleration (px/s², already escalated)
  ay: number;
  slow: number;   // 0..slowMax fraction of top speed removed
  dot: number;    // 0..1+ summed falloff intensity (scale to dps by caller)
}

const esc = (arr: readonly number[], n: number) => arr[Math.min(n, arr.length - 1)];

export class VoidWellSystem {
  readonly wells: VoidWell[] = [];
  private count = 0;
  private tickT = 0;
  private time = 0;
  private sprite: HTMLCanvasElement | null = null;
  private ringStyles: string[];
  readonly sample: VoidSample = { inField: false, pulled: false, ax: 0, ay: 0, slow: 0, dot: 0 };

  constructor() {
    for (let i = 0; i < V.maxWells; i++) this.wells.push({ active: false, x: 0, y: 0, age: 0, seed: 0 });
    this.ringStyles = V.ringRgb.map(c => `rgb(${c[0]},${c[1]},${c[2]})`);
  }

  activeCount(): number { return this.count; }
  pullMult(): number { return esc(V.pullEscalation, this.count); }
  slowMult(): number { return esc(V.slowEscalation, this.count); }
  dotMult(): number { return esc(V.dotEscalation, this.count); }

  /** Returns the new active count, or -1 if the pool is full. */
  spawn(x: number, y: number): number {
    for (const w of this.wells) {
      if (w.active) continue;
      w.active = true; w.x = x; w.y = y; w.age = 0; w.seed = Math.random() * Math.PI * 2;
      this.count++;
      return this.count;
    }
    return -1;
  }

  /** CORE KILL — true when (x, y) sits inside the event horizon of any well older than armSec. */
  coreHit(x: number, y: number, hullR: number, armSec: number): boolean {
    if (this.count === 0) return false;
    const rr = V.coreKillRadius + hullR * V.coreKillHullOverlap;
    const r2 = rr * rr;
    for (const w of this.wells) {
      if (!w.active || w.age < armSec) continue;
      const dx = x - w.x, dy = y - w.y;
      if (dx * dx + dy * dy <= r2) return true;
    }
    return false;
  }

  /** N7 — wave-end / mission cleanup. Wells never expire on their own. */
  clear() {
    for (const w of this.wells) w.active = false;
    this.count = 0;
    this.tickT = 0;
  }

  /** Advance timers. Returns true on a throttled DoT tick (every V.tick s). */
  update(dt: number): boolean {
    if (this.count === 0) return false;
    this.time += dt;
    for (const w of this.wells) if (w.active) w.age += dt;
    this.tickT -= dt;
    if (this.tickT > 0) return false;
    this.tickT = V.tick;
    return true;
  }

  /**
   * Sample the combined field at (x, y). Pull from overlapping wells sums;
   * slow takes the strongest well. Escalation applied. Writes into this.sample.
   */
  sampleAt(x: number, y: number, forEnemy: boolean): VoidSample {
    const s = this.sample;
    s.inField = false; s.pulled = false; s.ax = 0; s.ay = 0; s.slow = 0; s.dot = 0;
    if (this.count === 0) return s;
    const R = V.outerRadius, R2 = R * R;
    const pe = forEnemy ? V.pullEnemyEdge : V.pullPlayerEdge;
    const pc = forEnemy ? V.pullEnemyCore : V.pullPlayerCore;
    let slow = 0;
    let nearD2 = Infinity, nearDx = 0, nearDy = 0, nearGrow = 0;
    for (const w of this.wells) {
      if (!w.active) continue;
      const dx = w.x - x, dy = w.y - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < nearD2) { nearD2 = d2; nearDx = dx; nearDy = dy; nearGrow = Math.min(1, w.age / V.spawnGrowSec); }
      if (d2 >= R2) continue;
      const d = Math.sqrt(d2);
      s.inField = true;
      // f: 0 at the outer edge → 1 at the core rim (clamped inside the core)
      const f = Math.min(1, (R - d) / (R - V.coreRadius));
      const grow = Math.min(1, w.age / V.spawnGrowSec);
      let pull = (pe + (pc - pe) * Math.pow(f, V.pullCurve)) * grow;
      // Taper inside the core so bodies settle instead of jittering across the centre.
      if (d < V.coreRadius) pull *= d / V.coreRadius;
      if (d > 0.001) { s.ax += (dx / d) * pull; s.ay += (dy / d) * pull; }
      const sl = (V.slowEdge + (V.slowCore - V.slowEdge) * f) * grow;
      if (sl > slow) slow = sl;
      s.dot += f * grow;
    }
    const pm = this.pullMult();
    if (!s.inField) {
      // MAP-WIDE pull (player only): wherever you are, the nearest black hole is reeling you in.
      if (!forEnemy && V.globalPullPlayer > 0 && nearD2 < Infinity && nearD2 > 1) {
        const d = Math.sqrt(nearD2);
        const g = V.globalPullPlayer * nearGrow * pm;
        s.ax = (nearDx / d) * g; s.ay = (nearDy / d) * g;
        s.pulled = true;
      }
      return s;
    }
    s.pulled = true;
    s.ax *= pm; s.ay *= pm;
    s.slow = Math.min(V.slowMax, slow * this.slowMult());
    return s;
  }

  /** Pre-render the static haze + event-horizon disc once (no per-frame gradients). */
  private getSprite(): HTMLCanvasElement | null {
    if (this.sprite) return this.sprite;
    if (typeof document === 'undefined') return null;
    const size = 256;
    const cv = document.createElement('canvas');
    cv.width = size; cv.height = size;
    const c = cv.getContext('2d');
    if (!c) return null;
    const h = size / 2;
    const coreFrac = V.coreRadius / V.outerRadius;
    const [hr, hg, hb] = V.hazeRgb;
    const [cr, cg, cb] = V.coreRgb;
    const g = c.createRadialGradient(h, h, 0, h, h, h);
    g.addColorStop(0, `rgba(${cr},${cg},${cb},1)`);
    g.addColorStop(coreFrac * 0.85, `rgba(${cr},${cg},${cb},1)`);
    g.addColorStop(coreFrac * 1.15, `rgba(${hr},${hg},${hb},0.55)`);
    g.addColorStop(coreFrac * 2.2, `rgba(${hr},${hg},${hb},0.22)`);
    g.addColorStop(0.75, `rgba(${hr},${hg},${hb},0.08)`);
    g.addColorStop(1, `rgba(${hr},${hg},${hb},0)`);
    c.fillStyle = g;
    c.fillRect(0, 0, size, size);
    this.sprite = cv;
    return cv;
  }

  /** Player-layer gravity streaks: short violet dashes around the hull flowing toward
   *  the nearest well, so the map-wide pull reads even when the hole is off-screen. */
  drawPullHint(v: JuiceView, px: number, py: number, pr: number) {
    if (this.count === 0) return;
    let best = Infinity, bx = 0, by = 0;
    for (const w of this.wells) {
      if (!w.active) continue;
      const d2 = (w.x - px) * (w.x - px) + (w.y - py) * (w.y - py);
      if (d2 < best) { best = d2; bx = w.x; by = w.y; }
    }
    if (best === Infinity || best < V.coreRadius * V.coreRadius) return;
    const c = v.juiceCtx();
    const z = v.juiceZoom();
    const [sx, sy] = v.juiceToScreen(px, py);
    const a = Math.atan2(by - py, bx - px);
    const lvl = Math.min(this.count, V.ringRgb.length - 1);
    const inField = best < V.outerRadius * V.outerRadius;
    c.save();
    c.strokeStyle = this.ringStyles[lvl];
    c.lineCap = 'round';
    c.lineWidth = Math.max(1, 2 * z);
    const n = V.pullHintStreaks;
    for (let i = 0; i < n; i++) {
      const ph = (this.time * (0.9 + lvl * 0.35) + i / n) % 1;
      const lat = (i / (n - 1) - 0.5) * 1.3;           // spread across the hull width
      const r0 = (pr + 26 + ph * 40) * z;              // streaks stream off the hull toward the hole
      const ox = Math.cos(a + lat) * r0, oy = Math.sin(a + lat) * r0;
      const len = (10 + lvl * 4) * z;
      c.globalAlpha = V.pullHintAlpha * Math.sin(ph * Math.PI) * (inField ? 1.4 : 1);
      c.beginPath();
      c.moveTo(sx + ox, sy + oy);
      c.lineTo(sx + ox + Math.cos(a) * len, sy + oy + Math.sin(a) * len);
      c.stroke();
    }
    c.restore();
  }

  /** Floor-layer placeholder render: haze disc, spinning arms, breathing outer ring. */
  draw(v: JuiceView) {
    if (this.count === 0) return;
    const sprite = this.getSprite();
    const c = v.juiceCtx();
    const z = v.juiceZoom();
    const lvl = Math.min(this.count, V.ringRgb.length - 1);
    const ring = this.ringStyles[lvl];
    const spin = esc(V.armSpin, this.count);
    const hz = esc(V.ringPulseHz, this.count);
    const R = V.outerRadius * z;
    const core = V.coreRadius * z;
    for (const w of this.wells) {
      if (!w.active || !v.isOnScreen(w.x, w.y, V.outerRadius)) continue;
      const [sx, sy] = v.juiceToScreen(w.x, w.y);
      const grow = Math.min(1, w.age / V.spawnGrowSec);
      const ease = 1 - (1 - grow) * (1 - grow);
      c.save();
      c.translate(sx, sy);
      // 1. Haze + black core
      if (sprite) {
        const d = R * 2 * (0.6 + 0.4 * ease);
        c.globalAlpha = ease;
        c.drawImage(sprite, -d / 2, -d / 2, d, d);
      }
      // 2. Spiral arms dragging inward
      const rot = w.seed + this.time * spin;
      c.strokeStyle = ring;
      c.lineCap = 'round';
      for (let i = 0; i < V.armCount; i++) {
        const a0 = rot + (i / V.armCount) * Math.PI * 2;
        c.globalAlpha = 0.5 * ease;
        c.lineWidth = Math.max(1, 3 * z);
        c.beginPath();
        for (let k = 0; k <= 10; k++) {
          const t = k / 10;
          const rr = core + (R * 0.82 - core) * (1 - t);
          const a = a0 + t * 2.2;
          const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
          if (k === 0) c.moveTo(px, py); else c.lineTo(px, py);
        }
        c.stroke();
      }
      // 3. Breathing outer boundary (the field edge reads at a glance)
      const pulse = 0.5 + 0.5 * Math.sin(this.time * hz * Math.PI * 2 + w.seed);
      c.globalAlpha = (0.22 + 0.3 * pulse) * ease;
      c.lineWidth = Math.max(1, (1.5 + lvl) * z);
      c.beginPath();
      c.arc(0, 0, R * (0.97 + 0.03 * pulse), 0, Math.PI * 2);
      c.stroke();
      // 4. Event-horizon rim
      c.globalAlpha = 0.85 * ease;
      c.lineWidth = Math.max(1, 2.5 * z);
      c.beginPath();
      c.arc(0, 0, core * ease, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }
  }
}
