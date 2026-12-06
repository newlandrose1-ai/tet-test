// ============================================================
// THE PIT: ONSLAUGHT — SESSION 66: SIDE PORTALS + RED ALERT
// Two pac-man style side portals (west + east edge of the main Pit map, never the
// boss arena). Gated shut until the Mouth's first damage phase seals. A DASHING
// player who enters one comes out of the other still dashing, wrapped in a purple
// blaze that hits every enemy it touches (heavy hit + AOE, once per enemy).
// After phase 2 seals the map goes RED ALERT (beacons + red wash); the engine makes
// the Mouth lethal on contact and puts the fans into frenzy.
// All numbers PROPOSED. No per-frame allocation.
// ============================================================

import type { JuiceView } from './juice-fx';

export const PIT_PORTALS = {
  sites: [
    { id: 'W', x: 90, y: 1240, exitDir: 1 },   // exits east
    { id: 'E', x: 3510, y: 1170, exitDir: -1 }, // exits west
  ],
  radius: 50,          // entry radius (player centre)
  exitOffset: 95,      // px inward from the destination portal
  cooldown: 0.6,       // anti ping-pong
  blazeSec: 0.9,       // purple blaze window after a teleport
  blazeDashExtend: 0.22, // s added to the dash timer on exit
  blazeHitDamage: 260, // per enemy touched (weaponDamage scaled)
  blazeHitRadius: 34,  // contact pad beyond the player radius
  blazeAoeRadius: 140,
  blazeAoeDamage: 120,
  /** Red-alert beacon posts (world). */
  beacons: [
    { x: 300, y: 300 }, { x: 1800, y: 140 }, { x: 3300, y: 300 },
    { x: 140, y: 1200 }, { x: 3460, y: 1200 },
    { x: 300, y: 2100 }, { x: 1800, y: 2260 }, { x: 3300, y: 2100 },
    { x: 1450, y: 1200 }, { x: 2150, y: 1200 },
  ],
};

interface Dasher { x: number; y: number; radius: number }

export class PitPortalSystem {
  open = false;
  redAlert = false;
  cd = 0;
  blaze = 0;
  /** Enemy ids already hit during the current blaze. */
  readonly blazeHit = new Set<number>();
  private flash = [0, 0];

  reset() {
    this.open = false;
    this.redAlert = false;
    this.cd = 0;
    this.blaze = 0;
    this.blazeHit.clear();
    this.flash[0] = this.flash[1] = 0;
  }

  update(dt: number) {
    this.cd = Math.max(0, this.cd - dt);
    if (this.blaze > 0) { this.blaze = Math.max(0, this.blaze - dt); if (this.blaze === 0) this.blazeHit.clear(); }
    for (let i = 0; i < 2; i++) this.flash[i] = Math.max(0, this.flash[i] - dt);
  }

  /** Dashing body inside an open portal → moved to the other one. Returns exit dir (±1) or 0. */
  tryTeleport(p: Dasher): number {
    if (!this.open || this.cd > 0) return 0;
    const P = PIT_PORTALS;
    for (let i = 0; i < P.sites.length; i++) {
      const s = P.sites[i];
      const dx = p.x - s.x, dy = p.y - s.y;
      if (dx * dx + dy * dy > P.radius * P.radius) continue;
      const j = 1 - i;
      const d = P.sites[j];
      p.x = d.x + d.exitDir * P.exitOffset;
      p.y = d.y;
      this.cd = P.cooldown;
      this.blaze = P.blazeSec;
      this.blazeHit.clear();
      this.flash[i] = this.flash[j] = 0.5;
      return d.exitDir;
    }
    return 0;
  }

  /** Locked gates are solid. */
  collide(b: Dasher & { vx: number; vy: number }) {
    if (this.open) return;
    const P = PIT_PORTALS;
    for (let i = 0; i < P.sites.length; i++) {
      const s = P.sites[i];
      const dx = b.x - s.x, dy = b.y - s.y;
      const min = P.radius + b.radius;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min) continue;
      const d = Math.sqrt(d2) || 0.001;
      const nx = dx / d, ny = dy / d;
      b.x = s.x + nx * min; b.y = s.y + ny * min;
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) { b.vx -= vn * nx; b.vy -= vn * ny; }
    }
  }

  // ---------------- DRAW (floor layer) ----------------

  draw(v: JuiceView, time: number) {
    const c = v.juiceCtx();
    const z = v.juiceZoom();
    const P = PIT_PORTALS;
    for (let i = 0; i < P.sites.length; i++) {
      const s = P.sites[i];
      if (!v.isOnScreen(s.x, s.y, P.radius + 60)) continue;
      const [sx, sy] = v.juiceToScreen(s.x, s.y);
      const R = P.radius * z;
      c.save();
      c.translate(sx, sy);
      // Frame
      c.fillStyle = 'rgba(0,0,0,0.45)';
      c.beginPath(); c.arc(0, 4 * z, R + 12 * z, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#3d3446'; c.lineWidth = 10 * z;
      c.beginPath(); c.arc(0, 0, R + 4 * z, 0, Math.PI * 2); c.stroke();
      if (this.open) {
        const f = this.flash[i];
        const g = c.createRadialGradient(0, 0, 0, 0, 0, R);
        g.addColorStop(0, `rgba(255,220,255,${(0.85 + f * 0.3).toFixed(3)})`);
        g.addColorStop(0.35, 'rgba(190,70,255,0.8)');
        g.addColorStop(1, 'rgba(70,0,140,0.15)');
        c.fillStyle = g;
        c.beginPath(); c.arc(0, 0, R, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(230,160,255,0.75)';
        c.lineWidth = Math.max(1.5, 3 * z);
        for (let k = 0; k < 4; k++) {
          const a0 = time * (2.6 + k * 0.4) * (k & 1 ? -1 : 1) + k * 1.57;
          c.beginPath(); c.arc(0, 0, R * (0.35 + k * 0.17), a0, a0 + 2.2); c.stroke();
        }
        c.shadowColor = '#C050FF'; c.shadowBlur = 24 * z;
        c.strokeStyle = '#D98CFF'; c.lineWidth = 3 * z;
        c.beginPath(); c.arc(0, 0, R + 4 * z, 0, Math.PI * 2); c.stroke();
        c.shadowBlur = 0;
        if (f > 0) {
          c.strokeStyle = `rgba(255,230,255,${(f * 2).toFixed(3)})`;
          c.lineWidth = 4 * z;
          c.beginPath(); c.arc(0, 0, R * (1.2 + (0.5 - f) * 2), 0, Math.PI * 2); c.stroke();
        }
      } else {
        // Locked gate: dark void + steel bars + red lock lamp
        c.fillStyle = '#121016';
        c.beginPath(); c.arc(0, 0, R, 0, Math.PI * 2); c.fill();
        c.save();
        c.beginPath(); c.arc(0, 0, R, 0, Math.PI * 2); c.clip();
        c.fillStyle = '#5d6670';
        for (let b = -3; b <= 3; b++) c.fillRect(b * R * 0.28 - 3 * z, -R, 6 * z, R * 2);
        c.fillRect(-R, -4 * z, R * 2, 8 * z);
        c.restore();
        const blink = (time * 1.5) % 1 < 0.5;
        c.fillStyle = blink ? '#FF3040' : '#5a1016';
        c.beginPath(); c.arc(0, -R - 14 * z, 5 * z, 0, Math.PI * 2); c.fill();
      }
      c.restore();
    }
  }

  /** Red alert: pulsing beacons + a red wash over the whole floor. */
  drawAlert(v: JuiceView, time: number) {
    if (!this.redAlert) return;
    const c = v.juiceCtx();
    const z = v.juiceZoom();
    const pulse = 0.5 + 0.5 * Math.sin(time * 5);
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = `rgba(255,20,30,${(0.05 + 0.06 * pulse).toFixed(3)})`;
    c.fillRect(0, 0, c.canvas.width, c.canvas.height);
    c.restore();
    const B = PIT_PORTALS.beacons;
    for (let i = 0; i < B.length; i++) {
      const b = B[i];
      if (!v.isOnScreen(b.x, b.y, 240)) continue;
      const [sx, sy] = v.juiceToScreen(b.x, b.y);
      const rot = time * 3.2 + i;
      c.save();
      c.translate(sx, sy);
      // Rotating beam cone
      c.rotate(rot);
      const L = 220 * z;
      const g = c.createLinearGradient(0, 0, L, 0);
      g.addColorStop(0, 'rgba(255,40,40,0.35)');
      g.addColorStop(1, 'rgba(255,40,40,0)');
      c.fillStyle = g;
      c.beginPath(); c.moveTo(0, 0); c.lineTo(L, -60 * z); c.lineTo(L, 60 * z); c.closePath(); c.fill();
      c.rotate(Math.PI);
      c.beginPath(); c.moveTo(0, 0); c.lineTo(L, -60 * z); c.lineTo(L, 60 * z); c.closePath(); c.fill();
      c.restore();
      c.fillStyle = '#2a1416';
      c.beginPath(); c.arc(sx, sy, 12 * z, 0, Math.PI * 2); c.fill();
      c.fillStyle = `rgba(255,${Math.round(40 + 60 * pulse)},50,1)`;
      c.shadowColor = '#FF2030'; c.shadowBlur = 20 * z;
      c.beginPath(); c.arc(sx, sy, 7 * z, 0, Math.PI * 2); c.fill();
      c.shadowBlur = 0;
    }
  }
}
