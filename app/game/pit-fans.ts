// ============================================================
// THE PIT: ONSLAUGHT — SLICE 6: MOUTH WALL FANS (environmental hazard)
// Two industrial fans flank the Mouth (west + east). On a cycle one fan spins up
// (telegraph), then gusts down its lane toward the Mouth, shoving the player AND
// enemies at the rim. Non-boss enemies pinned on the rim mid-gust are swallowed;
// the player pinned on the rim takes Mouth bites. Pup + projectiles are untouched.
// All numbers PROPOSED. No per-frame allocation.
// ============================================================

import { ONSLAUGHT } from './onslaught';
import type { JuiceView } from './juice-fx';

export const PIT_FANS = {
  /** Fan housings, each aimed at the Mouth centre. */
  units: [
    { id: 'W', x: 900, y: 1200 },   // pushed back from 1120 (user: fans further back)
    { id: 'E', x: 2700, y: 1200 },  // pushed back from 2480
  ],
  housingR: 44,
  /** Lane half-width at the fan mouth → at the Mouth rim (widens as it travels). */
  laneHalfNear: 110,
  laneHalfFar: 190,
  firstDelay: 25,     // seconds after run start before the first cycle
  idleMin: 14,        // more deadly pass: was 20–32 s idle, 4 s gust, 260/150 push, 8%/s bite
  idleMax: 24,
  spinUp: 2.5,        // telegraph window (blades accelerate, lane flashes amber)
  gust: 5,            // push window
  pushEnemy: 340,     // px/s shove on enemies in the lane (session 66: was 320)
  pushPlayer: 220,    // px/s shove on the player (session 66: was 195; PLAYER_SPEED 250 → barely escapable)
  rimSlack: 8,        // px past blockR+radius that counts as pinned on the rim
  playerBiteFrac: 0.3, // of max HP per second while pinned on the rim mid-gust (session 66: was 0.2)
  /** RED ALERT (after Mouth phase 2): both fans gust together, harder and more often. PROPOSED. */
  frenzy: { idleMin: 6, idleMax: 10, gust: 7, pushEnemy: 420, pushPlayer: 265, playerBiteFrac: 0.4 },
  biteTick: 0.25,
  clutterClear: 60,   // extra clearance around lanes at run start
};

type FanPhase = 'IDLE' | 'SPIN' | 'GUST';
interface Body { x: number; y: number; radius: number }

export class PitFanSystem {
  phase: FanPhase = 'IDLE';
  timer = 0;
  /** Index into PIT_FANS.units of the fan currently cycling. */
  active = 0;
  /** RED ALERT: both lanes live on every cycle. */
  frenzy = false;
  /** Extra floor-layer draw hook (side portals + red alert ride the fan pass; skipped in boss phase). */
  extraDraw: ((v: JuiceView, t: number) => void) | null = null;
  private spin = [0, 0];      // blade angle per fan
  private spinV = [0.6, 0.6]; // blade speed per fan (rad/s)
  private biteBank = 0;
  private dirX = [0, 0];
  private dirY = [0, 0];
  private len = [0, 0];

  constructor() {
    const m = ONSLAUGHT.mouth;
    for (let i = 0; i < PIT_FANS.units.length; i++) {
      const u = PIT_FANS.units[i];
      const dx = m.x - u.x, dy = m.y - u.y;
      const d = Math.hypot(dx, dy) || 1;
      this.dirX[i] = dx / d; this.dirY[i] = dy / d;
      this.len[i] = d; // lane runs from the housing to the Mouth centre (rim stops bodies)
    }
  }

  reset() {
    this.phase = 'IDLE';
    this.timer = PIT_FANS.firstDelay;
    this.active = Math.random() < 0.5 ? 0 : 1;
    this.biteBank = 0;
    this.frenzy = false;
    for (let i = 0; i < this.spinV.length; i++) this.spinV[i] = 0.6;
  }

  /** Is fan i part of the current cycle? */
  isLive(i: number): boolean { return this.phase !== 'IDLE' && (this.frenzy || i === this.active); }

  get gusting() { return this.phase === 'GUST'; }
  get unitId() { return this.frenzy ? 'W+E' : PIT_FANS.units[this.active].id; }

  /** 0 nothing · 1 spin-up began · 2 gust began · 3 gust ended. */
  update(dt: number): 0 | 1 | 2 | 3 {
    const F = PIT_FANS;
    for (let i = 0; i < this.spin.length; i++) {
      const target = !this.isLive(i) ? 0.6 : this.phase === 'SPIN' ? 4 + 18 * (1 - this.timer / F.spinUp) : 26;
      this.spinV[i] += (target - this.spinV[i]) * Math.min(1, dt * 3);
      this.spin[i] = (this.spin[i] + this.spinV[i] * dt) % (Math.PI * 2);
    }
    this.timer -= dt;
    if (this.timer > 0) return 0;
    switch (this.phase) {
      case 'IDLE':
        this.phase = 'SPIN'; this.timer = F.spinUp;
        return 1;
      case 'SPIN':
        this.phase = 'GUST'; this.timer = this.frenzy ? F.frenzy.gust : F.gust; this.biteBank = 0;
        return 2;
      default:
        this.phase = 'IDLE';
        this.timer = this.frenzy
          ? F.frenzy.idleMin + Math.random() * (F.frenzy.idleMax - F.frenzy.idleMin)
          : F.idleMin + Math.random() * (F.idleMax - F.idleMin);
        this.active = 1 - this.active; // alternate sides
        return 3;
    }
  }

  /** Is (x,y) inside fan i's lane? */
  inLane(i: number, x: number, y: number, pad = 0): boolean {
    const u = PIT_FANS.units[i];
    const rx = x - u.x, ry = y - u.y;
    const t = rx * this.dirX[i] + ry * this.dirY[i];
    if (t < 0 || t > this.len[i]) return false;
    const perp = Math.abs(rx * this.dirY[i] - ry * this.dirX[i]);
    const half = PIT_FANS.laneHalfNear + (PIT_FANS.laneHalfFar - PIT_FANS.laneHalfNear) * (t / this.len[i]);
    return perp <= half + pad;
  }

  /** Mid-gust shove. Returns true if the body is in the live lane. */
  push(b: Body, dt: number, isPlayer: boolean): boolean {
    if (this.phase !== 'GUST') return false;
    const F = PIT_FANS;
    const s = (this.frenzy ? (isPlayer ? F.frenzy.pushPlayer : F.frenzy.pushEnemy) : (isPlayer ? F.pushPlayer : F.pushEnemy)) * dt;
    let hit = false;
    for (let i = 0; i < F.units.length; i++) {
      if (!this.isLive(i) || !this.inLane(i, b.x, b.y, b.radius)) continue;
      b.x += this.dirX[i] * s;
      b.y += this.dirY[i] * s;
      hit = true;
    }
    return hit;
  }

  /** Body pinned on the Mouth rim (call after push). */
  onRim(b: Body): boolean {
    const m = ONSLAUGHT.mouth;
    const lim = m.blockR + b.radius + PIT_FANS.rimSlack;
    const dx = b.x - m.x, dy = b.y - m.y;
    return dx * dx + dy * dy <= lim * lim;
  }

  /** Accumulate player rim bites; returns damage to deal this frame (0 most frames). */
  bite(dt: number, maxHp: number): number {
    this.biteBank += dt;
    if (this.biteBank < PIT_FANS.biteTick) return 0;
    this.biteBank -= PIT_FANS.biteTick;
    const frac = this.frenzy ? PIT_FANS.frenzy.playerBiteFrac : PIT_FANS.playerBiteFrac;
    return Math.max(1, Math.round(maxHp * frac * PIT_FANS.biteTick));
  }

  /** Solid housings. */
  collide(b: Body & { vx: number; vy: number }) {
    const R = PIT_FANS.housingR;
    for (let i = 0; i < PIT_FANS.units.length; i++) {
      const u = PIT_FANS.units[i];
      const dx = b.x - u.x, dy = b.y - u.y;
      const min = R + (b.radius || 0);
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min) continue;
      const d = Math.sqrt(d2) || 0.001;
      const nx = d2 > 0 ? dx / d : 0, ny = d2 > 0 ? dy / d : 1;
      b.x = u.x + nx * min; b.y = u.y + ny * min;
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) { b.vx -= vn * nx; b.vy -= vn * ny; }
    }
  }

  /** Clutter test: keep housings + lanes clear at run start. */
  clearOf(x: number, y: number): boolean {
    const F = PIT_FANS;
    for (let i = 0; i < F.units.length; i++) {
      const u = F.units[i];
      if (Math.hypot(x - u.x, y - u.y) < F.housingR + F.clutterClear) return false;
      if (this.inLane(i, x, y, F.clutterClear)) return false;
    }
    return true;
  }

  // ---------------- DRAW (floor layer) ----------------

  draw(v: JuiceView, time: number) {
    const c = v.juiceCtx();
    const z = v.juiceZoom();
    const F = PIT_FANS;
    for (let i = 0; i < F.units.length; i++) {
      const u = F.units[i];
      const live = this.isLive(i);
      const gust = live && this.phase === 'GUST';
      const dx = this.dirX[i], dy = this.dirY[i];
      const ang = Math.atan2(dy, dx);
      const midX = u.x + dx * this.len[i] * 0.5, midY = u.y + dy * this.len[i] * 0.5;
      // Lane: painted chevrons always; amber flash on spin-up; white streaks on gust.
      if (v.isOnScreen(midX, midY, this.len[i] * 0.6 + F.laneHalfFar)) {
        const [sx, sy] = v.juiceToScreen(u.x, u.y);
        c.save();
        c.translate(sx, sy);
        c.rotate(ang);
        const L = (this.len[i] - ONSLAUGHT.mouth.blockR) * z;
        const hn = F.laneHalfNear * z, hf = F.laneHalfFar * z;
        const x0 = F.housingR * z;
        c.beginPath();
        c.moveTo(x0, -hn); c.lineTo(L, -hf); c.lineTo(L, hf); c.lineTo(x0, hn); c.closePath();
        if (live && !gust) {
          const k = 0.5 + 0.5 * Math.sin(time * 18);
          c.fillStyle = `rgba(255,170,40,${(0.06 + 0.1 * k).toFixed(3)})`;
        } else c.fillStyle = gust ? 'rgba(210,235,255,0.08)' : 'rgba(255,196,64,0.025)';
        c.fill();
        c.strokeStyle = live ? (gust ? 'rgba(220,240,255,0.5)' : 'rgba(255,170,40,0.7)') : 'rgba(255,196,64,0.14)';
        c.lineWidth = Math.max(1, 2 * z);
        c.setLineDash([10 * z, 10 * z]);
        c.stroke();
        c.setLineDash([]);
        // Chevrons marching toward the Mouth
        const flow = live ? (gust ? time * 3.2 : time * 1.2) : time * 0.15;
        const n = 5;
        c.lineWidth = Math.max(1.5, 5 * z);
        c.lineCap = 'round';
        for (let k = 0; k < n; k++) {
          const f = ((k / n) + flow) % 1;
          const cx = x0 + (L - x0) * f;
          const h = (hn + (hf - hn) * f) * 0.45;
          const a = live ? (gust ? 0.55 : 0.75) * Math.sin(f * Math.PI) : 0.12;
          c.strokeStyle = gust ? `rgba(230,245,255,${a.toFixed(3)})` : `rgba(255,${live ? 170 : 196},${live ? 40 : 64},${a.toFixed(3)})`;
          c.beginPath(); c.moveTo(cx - 18 * z, -h); c.lineTo(cx + 6 * z, 0); c.lineTo(cx - 18 * z, h); c.stroke();
        }
        // Gust streaks
        if (gust) {
          c.strokeStyle = 'rgba(235,248,255,0.35)';
          c.lineWidth = Math.max(1, 2 * z);
          for (let k = 0; k < 9; k++) {
            const f = ((k * 0.137) + time * 2.4 + k * 0.31) % 1;
            const off = Math.sin(k * 12.9898) * 0.8;
            const cx = x0 + (L - x0) * f;
            const yy = off * (hn + (hf - hn) * f);
            c.beginPath(); c.moveTo(cx, yy); c.lineTo(cx + 46 * z, yy); c.stroke();
          }
        }
        c.restore();
      }
      // Housing: square steel shroud, ring, spinning blades, hazard rim.
      if (!v.isOnScreen(u.x, u.y, F.housingR + 20)) continue;
      const [hx, hy] = v.juiceToScreen(u.x, u.y);
      const R = F.housingR * z;
      c.save();
      c.translate(hx, hy);
      c.fillStyle = 'rgba(0,0,0,0.4)';
      c.fillRect(-R - 4 * z, -R + 6 * z, R * 2 + 8 * z, R * 2 + 4 * z);
      c.rotate(ang);
      c.fillStyle = '#2b3036';
      c.fillRect(-R, -R, R * 2, R * 2);
      c.strokeStyle = '#4a525b'; c.lineWidth = Math.max(1, 3 * z);
      c.strokeRect(-R, -R, R * 2, R * 2);
      // Hazard stripe on the back edge
      c.save();
      c.beginPath(); c.rect(-R, -R, 10 * z, R * 2); c.clip();
      for (let s = -R * 2; s < R * 2; s += 12 * z) {
        c.fillStyle = (Math.round(s / (12 * z)) & 1) ? '#16181b' : '#e8b62c';
        c.beginPath(); c.moveTo(-R, s); c.lineTo(-R + 10 * z, s + 10 * z); c.lineTo(-R + 10 * z, s + 16 * z); c.lineTo(-R, s + 6 * z); c.fill();
      }
      c.restore();
      // Rivets
      c.fillStyle = '#6b747e';
      const rv = R - 6 * z;
      c.beginPath(); c.arc(-rv, -rv, 2.2 * z, 0, 7); c.arc(rv, -rv, 2.2 * z, 0, 7); c.fill();
      c.beginPath(); c.arc(-rv, rv, 2.2 * z, 0, 7); c.arc(rv, rv, 2.2 * z, 0, 7); c.fill();
      // Shroud ring + blades
      const rr = R * 0.82;
      c.fillStyle = '#111417';
      c.beginPath(); c.arc(0, 0, rr, 0, Math.PI * 2); c.fill();
      c.save();
      c.rotate(this.spin[i]);
      const fast = this.spinV[i] > 12;
      c.fillStyle = fast ? 'rgba(150,160,170,0.35)' : '#7d8791';
      for (let b = 0; b < 5; b++) {
        c.rotate((Math.PI * 2) / 5);
        c.beginPath();
        c.moveTo(0, 0);
        c.quadraticCurveTo(rr * 0.5, -rr * 0.32, rr * 0.92, -rr * 0.12);
        c.lineTo(rr * 0.9, rr * 0.16);
        c.quadraticCurveTo(rr * 0.45, rr * 0.08, 0, 0);
        c.fill();
      }
      if (fast) {
        c.strokeStyle = 'rgba(200,215,230,0.25)';
        c.lineWidth = rr * 0.5;
        c.beginPath(); c.arc(0, 0, rr * 0.62, 0, Math.PI * 2); c.stroke();
      }
      c.restore();
      c.fillStyle = '#3a4148';
      c.beginPath(); c.arc(0, 0, rr * 0.22, 0, Math.PI * 2); c.fill();
      // Grille bars over the face
      c.strokeStyle = 'rgba(160,170,180,0.55)';
      c.lineWidth = Math.max(1, 1.5 * z);
      for (let g = -2; g <= 2; g++) {
        c.beginPath(); c.moveTo(g * rr * 0.35, -rr * 0.95); c.lineTo(g * rr * 0.35, rr * 0.95); c.stroke();
      }
      // Status lamp: amber blink on spin-up, white on gust, dim green idle
      const lampCol = live ? (gust ? '#E8F4FF' : ((time * 8) % 1 < 0.5 ? '#FFAA28' : '#5a3a10')) : '#2f6b3a';
      c.fillStyle = lampCol;
      c.beginPath(); c.arc(R - 7 * z, 0, 4 * z, 0, Math.PI * 2); c.fill();
      if (live) {
        c.fillStyle = gust ? 'rgba(232,244,255,0.25)' : 'rgba(255,170,40,0.25)';
        c.beginPath(); c.arc(R - 7 * z, 0, 11 * z, 0, Math.PI * 2); c.fill();
      }
      c.restore();
    }
    this.extraDraw?.(v, time);
  }
}
