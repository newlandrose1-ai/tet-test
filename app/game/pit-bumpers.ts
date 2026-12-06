// ============================================================
// THE PIT: ONSLAUGHT — PINBALL BUMPERS (environmental hazard)
// Steel pop-bumpers ring the Mouth and dot the open floor. Any tank that touches
// one (player or non-boss enemy) is kicked out along a pinball trajectory — the
// entry direction reflected off the bumper, biased outward — then rides a short
// decaying launch plus a small speed boost. A launched tank that slams into the
// Mouth rim while still travelling inward is devoured. All numbers PROPOSED.
// Per-body launch state lives on the body (__bmp*) — no per-frame allocation.
// ============================================================

import { ONSLAUGHT } from './onslaught';
import type { JuiceView } from './juice-fx';

export const PIT_BUMPERS = {
  sites: [
    // Mouth ring (south slot left open for the player spawn lane)
    { x: 2129, y: 1476 }, { x: 1520, y: 1450 }, { x: 1471, y: 924 }, { x: 2129, y: 924 }, { x: 1800, y: 770 },
    // Open floor
    { x: 1200, y: 1800 }, { x: 2400, y: 1800 }, { x: 2400, y: 700 }, { x: 600, y: 1500 },
    { x: 3000, y: 1500 }, { x: 1800, y: 2100 }, { x: 2900, y: 900 },
  ],
  radius: 30,
  kickSpeed: 560,      // px/s launch at contact
  kickDecay: 3.2,      // launch speed multiplier e^(-decay·t)
  kickTime: 0.6,       // seconds the launch rides
  outwardBias: 0.35,   // 0 = pure reflection, 1 = straight out from the bumper centre
  boostTime: 2.0,      // small speed boost after the kick
  boostMult: 1.18,
  rearm: 0.25,         // per-body re-hit lockout
  devourMinSpeed: 140, // inward launch speed needed to be eaten on the rim
  rimSlack: 10,
  clutterClear: 70,
};

export interface BumpBody {
  x: number; y: number; radius: number;
  __bmpVx?: number; __bmpVy?: number; __bmpT?: number; __bmpLock?: number;
  __bmpPx?: number; __bmpPy?: number; __bmpBoost?: number;
}

export class PitBumperSystem {
  private flash = new Float32Array(PIT_BUMPERS.sites.length);
  /** Bumper index hit by the last `touch` call (−1 none). */
  lastHit = -1;

  reset() { this.flash.fill(0); this.lastHit = -1; }

  update(dt: number) {
    for (let i = 0; i < this.flash.length; i++) if (this.flash[i] > 0) this.flash[i] = Math.max(0, this.flash[i] - dt);
  }

  clearOf(x: number, y: number): boolean {
    const R = PIT_BUMPERS.radius + PIT_BUMPERS.clutterClear;
    for (const s of PIT_BUMPERS.sites) if ((x - s.x) ** 2 + (y - s.y) ** 2 < R * R) return false;
    return true;
  }

  /** Kick on contact, then ride the launch. Returns true on a fresh kick this frame. */
  touch(b: BumpBody, dt: number): boolean {
    const B = PIT_BUMPERS;
    const px = b.__bmpPx ?? b.x, py = b.__bmpPy ?? b.y;
    let kicked = false;
    this.lastHit = -1;
    if ((b.__bmpLock ?? 0) > 0) b.__bmpLock = (b.__bmpLock ?? 0) - dt;
    else {
      for (let i = 0; i < B.sites.length; i++) {
        const s = B.sites[i];
        const dx = b.x - s.x, dy = b.y - s.y;
        const min = B.radius + (b.radius || 0);
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min) continue;
        const d = Math.sqrt(d2) || 0.001;
        const nx = d2 > 0 ? dx / d : 1, ny = d2 > 0 ? dy / d : 0;
        // Entry direction (frame motion, or straight into the bumper if stationary)
        let ix = b.x - px, iy = b.y - py;
        b.x = s.x + nx * (min + 1); b.y = s.y + ny * (min + 1);
        const il = Math.hypot(ix, iy);
        if (il < 0.01) { ix = -nx; iy = -ny; } else { ix /= il; iy /= il; }
        const dot = ix * nx + iy * ny;
        let rx = ix - 2 * dot * nx, ry = iy - 2 * dot * ny;
        rx = rx * (1 - B.outwardBias) + nx * B.outwardBias;
        ry = ry * (1 - B.outwardBias) + ny * B.outwardBias;
        const rl = Math.hypot(rx, ry) || 1;
        b.__bmpVx = (rx / rl) * B.kickSpeed; b.__bmpVy = (ry / rl) * B.kickSpeed;
        b.__bmpT = B.kickTime; b.__bmpLock = B.rearm; b.__bmpBoost = B.boostTime;
        this.flash[i] = 0.35; this.lastHit = i;
        kicked = true;
        break;
      }
    }
    const t = b.__bmpT ?? 0;
    if (t > 0) {
      const k = Math.exp(-B.kickDecay * dt);
      b.__bmpVx = (b.__bmpVx ?? 0) * k; b.__bmpVy = (b.__bmpVy ?? 0) * k;
      b.x += (b.__bmpVx ?? 0) * dt; b.y += (b.__bmpVy ?? 0) * dt;
      b.__bmpT = t - dt;
    }
    if ((b.__bmpBoost ?? 0) > 0) b.__bmpBoost = (b.__bmpBoost ?? 0) - dt;
    b.__bmpPx = b.x; b.__bmpPy = b.y;
    return kicked;
  }

  /** Speed multiplier for the post-kick boost window. */
  speedMult(b: BumpBody): number { return (b.__bmpBoost ?? 0) > 0 ? PIT_BUMPERS.boostMult : 1; }

  /** Launched body hitting the Mouth rim while still travelling inward fast enough. */
  knockedIn(b: BumpBody): boolean {
    if ((b.__bmpT ?? 0) <= 0) return false;
    const m = ONSLAUGHT.mouth;
    const dx = b.x - m.x, dy = b.y - m.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d > m.blockR + (b.radius || 0) + PIT_BUMPERS.rimSlack) return false;
    const inward = -((b.__bmpVx ?? 0) * dx + (b.__bmpVy ?? 0) * dy) / d;
    return inward >= PIT_BUMPERS.devourMinSpeed;
  }

  clear(b: BumpBody) { b.__bmpT = 0; b.__bmpVx = 0; b.__bmpVy = 0; b.__bmpBoost = 0; b.__bmpPx = undefined; b.__bmpPy = undefined; }

  draw(v: JuiceView, time: number) {
    const c = v.juiceCtx();
    const z = v.juiceZoom();
    const B = PIT_BUMPERS;
    c.save();
    for (let i = 0; i < B.sites.length; i++) {
      const s = B.sites[i];
      if (!v.isOnScreen(s.x, s.y, B.radius + 30)) continue;
      const [sx, sy] = v.juiceToScreen(s.x, s.y);
      const R = B.radius * z;
      const f = this.flash[i] / 0.35;
      // Base plate + hazard ring
      c.fillStyle = 'rgba(0,0,0,0.45)';
      c.beginPath(); c.arc(sx + 3 * z, sy + 4 * z, R * 1.35, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#2a2d33';
      c.beginPath(); c.arc(sx, sy, R * 1.3, 0, Math.PI * 2); c.fill();
      c.lineWidth = Math.max(1.5, 4 * z);
      c.setLineDash([7 * z, 6 * z]);
      c.lineDashOffset = -time * 20 * z;
      c.strokeStyle = 'rgba(255,196,64,0.85)';
      c.beginPath(); c.arc(sx, sy, R * 1.18, 0, Math.PI * 2); c.stroke();
      c.setLineDash([]);
      // Spring skirt (pops out on hit)
      const pop = 1 + f * 0.28;
      c.fillStyle = f > 0 ? `rgba(255,${Math.round(120 + 100 * f)},80,1)` : '#c0392b';
      c.beginPath(); c.arc(sx, sy, R * pop, 0, Math.PI * 2); c.fill();
      // Cap + idle pulse
      const pulse = 0.5 + 0.5 * Math.sin(time * 3 + i);
      c.fillStyle = f > 0 ? '#FFFFFF' : `rgba(255,${Math.round(150 + 60 * pulse)},120,1)`;
      c.beginPath(); c.arc(sx, sy, R * 0.55, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(20,10,10,0.8)';
      c.lineWidth = Math.max(1, 2 * z);
      c.beginPath(); c.arc(sx, sy, R * pop, 0, Math.PI * 2); c.stroke();
      if (f > 0) {
        c.strokeStyle = `rgba(255,220,140,${(0.8 * f).toFixed(3)})`;
        c.lineWidth = Math.max(1, 3 * z);
        c.beginPath(); c.arc(sx, sy, R * (1.4 + (1 - f) * 1.6), 0, Math.PI * 2); c.stroke();
      }
    }
    c.restore();
  }

  /** Motion streak behind a launched body (call per body in world draw pass). */
  drawStreak(v: JuiceView, b: BumpBody) {
    const t = b.__bmpT ?? 0;
    if (t <= 0) return;
    const c = v.juiceCtx();
    const z = v.juiceZoom();
    const [sx, sy] = v.juiceToScreen(b.x, b.y);
    const vx = b.__bmpVx ?? 0, vy = b.__bmpVy ?? 0;
    const a = Math.min(1, t / PIT_BUMPERS.kickTime);
    c.save();
    c.strokeStyle = `rgba(255,200,90,${(0.6 * a).toFixed(3)})`;
    c.lineWidth = Math.max(2, (b.radius || 16) * 0.9 * z);
    c.lineCap = 'round';
    c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx - vx * 0.12 * z, sy - vy * 0.12 * z); c.stroke();
    c.restore();
  }
}
