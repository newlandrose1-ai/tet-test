// ============================================================
// THE PIT: ONSLAUGHT — SLICE 5: boss arena (session 75 rework)
// The Mouth dies → the run drops into this OPEN arena. Three power zones sit
// in a triangle; one is lit at a time and the lit zone cycles every
// zones.cycleSec. While the player stands in the lit zone, main-cannon and
// shotgun rounds deal ×powerMult damage, ignore the shield and shred armor.
// Boss: HP + regenerating armor + shield, stalk → telegraph → dash → recover.
// The engine owns player damage, input, notifications and the victory hand-off.
// No per-frame allocation. All numbers PROPOSED.
// ============================================================

import type { JuiceView } from './juice-fx';

export interface Rect { x: number; y: number; w: number; h: number }

export const PIT_BOSS = {
  hpBastionMult: 2.5,      // boss HP = BASTION_HP × this (was 6)
  armorBastionMult: 0.6,   // max armor = BASTION_HP × this (was 1.5)
  radius: 70,
  shieldMult: 0.4,         // unpowered damage taken while the shield is up
  armorRegenDelay: 4,      // s without an armor hit before regen (was 3)
  armorRegenFrac: 0.03,    // of max armor per second (was 0.06)
  exposedHold: 8,          // s armor stays broken before it can regen (was 5)
  stalkSpeed: 180,         // was 240
  stalkMin: 2.4, stalkMax: 3.6,
  windup: 1.1, windupP2: 0.85,
  dashSpeed: 1200, dashTime: 0.8, p2DashMult: 1.15,
  recover: 3.0, slamStun: 1.2, // extra recover when it dashes into the arena edge
  contactDps: 60, dashHit: 110, // was 140 / 280
  phase2Frac: 0.5,         // below this HP fraction it chains two dashes
  zones: {
    points: [{ x: 1800, y: 420 }, { x: 700, y: 1980 }, { x: 2900, y: 1980 }],
    r: 260,
    cycleSec: 15,          // user number
    warnSec: 3,
    powerMult: 4,          // user number: ×4 cannon + shotgun damage
    armorShred: 3,         // powered rounds hit armor this many times harder again
  },
  zoneColor: '#FFD65A',
  pad: { x: 1800, y: 1200 },
  playerSpawn: { x: 1800, y: 2000 },
  accent: '#B45CFF',
};

export const ZONE_LABELS = ['A', 'B', 'C'];

export interface BossPlayer { x: number; y: number; vx: number; vy: number; radius: number; isDashing: boolean; alive: boolean }
export interface BossHost {
  damagePlayer(n: number): void;
  shake(mag: number, dur: number): void;
  sfx(kind: 'windup' | 'dash' | 'slam' | 'strike' | 'teleport' | 'expose'): void;
  note(text: string, color: string): void;
  /** Legacy tele-dash hook (unused since the open-arena rework). */
  teleported(): void;
}
export type BossHit = 0 | 1 | 2 | 3 | 4; // 0 immune · 1 armor · 2 hp · 3 kill · 4 miss
type Phase = 'STALK' | 'WINDUP' | 'DASH' | 'RECOVER' | 'DEAD';

export class PitBossSystem {
  active = false;
  phase: Phase = 'STALK';
  x = 0; y = 0; angle = Math.PI / 2;
  hp = 1; maxHp = 1;
  armor = 0; maxArmor = 1;
  shieldOffT = 0;
  regenDelayT = 0;
  exposedT = 0;
  strikes = 0;              // powered armor breaks (telemetry)
  zoneIdx = 0;
  zoneT = PIT_BOSS.zones.cycleSec;
  playerPowered = false;
  px = 0; py = 0;
  private t = 0;
  private dirX = 0; private dirY = 1;
  private dashesLeft = 0;
  private dashHitDone = false;
  private hitFlash = 0;
  private worldW = 3600; private worldH = 2400;

  get shieldUp() { return this.phase !== 'RECOVER' && this.shieldOffT <= 0; }
  get exposed() { return this.armor <= 0; }
  get invulnerable() { return this.phase === 'DASH'; }
  private get p2() { return this.hp / this.maxHp < PIT_BOSS.phase2Frac; }

  reset(bastionHp: number, worldW = 3600, worldH = 2400) {
    const B = PIT_BOSS;
    this.active = false;
    this.worldW = worldW; this.worldH = worldH;
    this.maxHp = Math.max(1, bastionHp * B.hpBastionMult); this.hp = this.maxHp;
    this.maxArmor = Math.max(1, bastionHp * B.armorBastionMult); this.armor = this.maxArmor;
    this.x = B.pad.x; this.y = B.pad.y; this.angle = Math.PI / 2;
    this.phase = 'STALK'; this.t = B.stalkMax;
    this.shieldOffT = 0; this.regenDelayT = 0; this.exposedT = 0;
    this.strikes = 0; this.dashesLeft = 0; this.dashHitDone = false;
    this.hitFlash = 0;
    this.zoneIdx = 0; this.zoneT = B.zones.cycleSec; this.playerPowered = false;
    this.px = B.playerSpawn.x; this.py = B.playerSpawn.y;
  }

  /** Damage from a player round. Unpowered: armor first (overflow lost), HP only
   *  while armor is broken, shield scales it down. Powered (player in the lit
   *  zone, cannon/shotgun): ×powerMult, ignores the shield, armor takes a further
   *  ×armorShred and the overflow carries into HP. */
  hit(dmg: number, powered = false): BossHit {
    if (!this.active || this.phase === 'DEAD') return 4;
    if (this.invulnerable) return 0;
    const Z = PIT_BOSS.zones;
    const eff = powered ? dmg * Z.powerMult : dmg * (this.shieldUp ? PIT_BOSS.shieldMult : 1);
    this.hitFlash = 0.08;
    let res: BossHit = 2;
    let rest = eff;
    if (this.armor > 0) {
      const armorDmg = powered ? eff * Z.armorShred : eff;
      this.regenDelayT = PIT_BOSS.armorRegenDelay;
      if (armorDmg < this.armor) { this.armor -= armorDmg; return 1; }
      rest = powered ? (armorDmg - this.armor) / Z.armorShred : 0;
      this.armor = 0;
      this.exposedT = PIT_BOSS.exposedHold;
      if (powered) this.strikes++;
      res = 1;
      if (rest <= 0) return res;
    } else if (powered) {
      // keep the armor down while the player keeps landing powered rounds
      this.exposedT = Math.max(this.exposedT, PIT_BOSS.exposedHold * 0.5);
    }
    this.hp -= rest;
    if (this.hp <= 0) { this.hp = 0; this.phase = 'DEAD'; return 3; }
    return res === 1 ? 1 : 2;
  }

  /** True when a point sits inside the boss hull (for bullet tests). */
  touches(x: number, y: number, r: number) {
    const R = PIT_BOSS.radius + r;
    const dx = x - this.x, dy = y - this.y;
    return dx * dx + dy * dy <= R * R;
  }

  /** Open arena: nothing blocks rounds. Kept for the engine call sites. */
  blocks(_x: number, _y: number): boolean { return false; }

  /** Open arena: line of sight is never blocked. */
  losBlocked(_x0: number, _y0: number, _x1: number, _y1: number): boolean { return false; }

  /** Open arena: no walls to push out of. */
  collide(_b: { x: number; y: number }, _r: number): boolean { return false; }

  /** Returns 1 on the frame the boss dies (engine fires victory), else 0. */
  update(dt: number, p: BossPlayer, host: BossHost): number {
    if (!this.active) return 0;
    const B = PIT_BOSS, Z = B.zones;
    if (this.hitFlash > 0) this.hitFlash -= dt;
    if (this.phase === 'DEAD') { this.active = false; this.playerPowered = false; return 1; }

    // ---- armor / shield clocks ----
    if (this.shieldOffT > 0) this.shieldOffT -= dt;
    if (this.regenDelayT > 0) this.regenDelayT -= dt;
    if (this.exposedT > 0) this.exposedT -= dt;
    if (this.armor < this.maxArmor && this.regenDelayT <= 0 && this.exposedT <= 0) {
      this.armor = Math.min(this.maxArmor, this.armor + this.maxArmor * B.armorRegenFrac * dt);
    }

    // ---- power zones: one lit at a time, cycles every Z.cycleSec ----
    this.zoneT -= dt;
    if (this.zoneT <= 0) {
      this.zoneIdx = (this.zoneIdx + 1) % Z.points.length;
      this.zoneT = Z.cycleSec;
      host.note(`◆ POWER ZONE ${ZONE_LABELS[this.zoneIdx]} ACTIVE`, B.zoneColor);
      host.sfx('teleport');
    }
    this.px = p.x; this.py = p.y;
    const zp = Z.points[this.zoneIdx];
    const zdx = p.x - zp.x, zdy = p.y - zp.y;
    this.playerPowered = p.alive && zdx * zdx + zdy * zdy <= Z.r * Z.r;

    // ---- boss brain ----
    const tx = p.x - this.x, ty = p.y - this.y;
    const td = Math.hypot(tx, ty) || 1;
    this.t -= dt;
    switch (this.phase) {
      case 'STALK': {
        this.angle = Math.atan2(ty, tx);
        this.x += (tx / td) * B.stalkSpeed * dt;
        this.y += (ty / td) * B.stalkSpeed * dt;
        if (this.t <= 0 && p.alive) {
          this.phase = 'WINDUP';
          this.t = this.p2 ? B.windupP2 : B.windup;
          this.dashesLeft = this.p2 ? 2 : 1;
          host.sfx('windup');
        }
        break;
      }
      case 'WINDUP': {
        this.angle = Math.atan2(ty, tx);
        this.dirX = tx / td; this.dirY = ty / td;
        if (this.t <= 0) { this.phase = 'DASH'; this.t = B.dashTime; this.dashHitDone = false; host.sfx('dash'); }
        break;
      }
      case 'DASH': {
        const sp = B.dashSpeed * (this.p2 ? B.p2DashMult : 1);
        this.x += this.dirX * sp * dt;
        this.y += this.dirY * sp * dt;
        if (this.clampWorld()) {
          this.phase = 'RECOVER'; this.t = B.recover + B.slamStun; this.dashesLeft = 0;
          host.sfx('slam'); host.shake(9, 0.35);
          break;
        }
        if (this.t <= 0) {
          if (--this.dashesLeft > 0) { this.phase = 'WINDUP'; this.t = B.windupP2 * 0.8; host.sfx('windup'); }
          else { this.phase = 'RECOVER'; this.t = B.recover; }
        }
        break;
      }
      case 'RECOVER': {
        if (this.t <= 0) { this.phase = 'STALK'; this.t = B.stalkMin + Math.random() * (B.stalkMax - B.stalkMin); }
        break;
      }
    }
    if (this.phase !== 'DASH') this.clampWorld();

    // ---- contact with the player ----
    if (p.alive) {
      const dx = p.x - this.x, dy = p.y - this.y;
      const R = B.radius + p.radius;
      const d2 = dx * dx + dy * dy;
      if (d2 < R * R) {
        const d = Math.sqrt(d2) || 1;
        const nx = dx / d, ny = dy / d;
        if (this.phase === 'DASH') {
          if (!this.dashHitDone) { this.dashHitDone = true; host.damagePlayer(B.dashHit); host.shake(10, 0.3); }
          p.vx = nx * 700; p.vy = ny * 700;
        } else {
          host.damagePlayer(B.contactDps * dt);
        }
        p.x = this.x + nx * R; p.y = this.y + ny * R;
      }
    }
    return 0;
  }

  private clampWorld(): boolean {
    const r = PIT_BOSS.radius;
    let hit = false;
    if (this.x < r) { this.x = r; hit = true; } else if (this.x > this.worldW - r) { this.x = this.worldW - r; hit = true; }
    if (this.y < r) { this.y = r; hit = true; } else if (this.y > this.worldH - r) { this.y = this.worldH - r; hit = true; }
    return hit;
  }

  // ---------------- DRAW ----------------

  /** Arena dressing: deck plates, perimeter hazard band, bio creep around the boss spawn, zone triangle. */
  private drawArenaDressing(c: CanvasRenderingContext2D, v: JuiceView, z: number, time: number) {
    const W = this.worldW, H = this.worldH, P = PIT_BOSS.pad;
    // Deck plate seams (every 240 world px, only the visible ones)
    c.strokeStyle = 'rgba(180,170,200,0.06)'; c.lineWidth = Math.max(1, 2 * z);
    const [ox, oy] = v.juiceToScreen(0, 0), [ex, ey] = v.juiceToScreen(W, H);
    c.beginPath();
    for (let gx = 240; gx < W; gx += 240) { const sx = ox + gx * z; if (sx < -2 || sx > c.canvas.width + 2) continue; c.moveTo(sx, Math.max(0, oy)); c.lineTo(sx, Math.min(c.canvas.height, ey)); }
    for (let gy = 240; gy < H; gy += 240) { const sy = oy + gy * z; if (sy < -2 || sy > c.canvas.height + 2) continue; c.moveTo(Math.max(0, ox), sy); c.lineTo(Math.min(c.canvas.width, ex), sy); }
    c.stroke();
    // Perimeter hazard band (yellow/black chevrons just inside the arena edge)
    const band = 26 * z, step = 48 * z;
    c.save();
    c.beginPath(); c.rect(ox, oy, (W) * z, band); c.rect(ox, ey - band, W * z, band); c.rect(ox, oy, band, H * z); c.rect(ex - band, oy, band, H * z);
    c.clip();
    c.fillStyle = 'rgba(20,18,22,0.9)'; c.fillRect(ox, oy, W * z, H * z);
    c.strokeStyle = 'rgba(255,196,64,0.55)'; c.lineWidth = step * 0.4;
    c.beginPath();
    const span = (W + H) * z, hh = ey - oy;
    for (let k = 0; k < span; k += step) { c.moveTo(ox + k, oy); c.lineTo(ox + k - hh, ey); }
    c.stroke();
    c.restore();
    // Bio creep: lobes radiating from the boss spawn (the thing has rooted here)
    c.fillStyle = 'rgba(90,22,56,0.35)';
    for (let k = 0; k < 9; k++) {
      const a = k * 0.698 + 0.3, len = 300 + 140 * Math.sin(k * 2.1);
      const bx = P.x + Math.cos(a) * len, by = P.y + Math.sin(a) * len;
      if (!v.isOnScreen(bx, by, 160)) continue;
      const [sx, sy] = v.juiceToScreen(bx, by);
      const r = (70 + 20 * Math.sin(time * 0.8 + k)) * z;
      c.beginPath(); c.ellipse(sx, sy, r * 1.4, r, a, 0, Math.PI * 2); c.fill();
    }
    if (v.isOnScreen(P.x, P.y, 420)) {
      const [sx, sy] = v.juiceToScreen(P.x, P.y);
      const g = c.createRadialGradient(sx, sy, 40 * z, sx, sy, 380 * z);
      g.addColorStop(0, 'rgba(120,30,70,0.42)'); g.addColorStop(1, 'rgba(120,30,70,0)');
      c.fillStyle = g; c.beginPath(); c.arc(sx, sy, 380 * z, 0, Math.PI * 2); c.fill();
    }
    // Faint triangle linking the three power zones (the circuit to run)
    const Zp = PIT_BOSS.zones.points;
    c.strokeStyle = 'rgba(255,214,90,0.10)'; c.lineWidth = Math.max(1, 6 * z);
    c.setLineDash([22 * z, 26 * z]); c.lineDashOffset = -time * 30 * z;
    c.beginPath();
    for (let i = 0; i <= 3; i++) {
      const q = Zp[i % 3];
      const [qx, qy] = v.juiceToScreen(q.x, q.y);
      if (i === 0) c.moveTo(qx, qy); else c.lineTo(qx, qy);
    }
    c.stroke();
    c.setLineDash([]);
  }

  /** Floor layer: open arena dressing, the three power zones, dash telegraph. */
  drawFloor(v: JuiceView, time: number) {
    if (!this.active) return;
    const c = v.juiceCtx();
    const z = v.juiceZoom();
    const Z = PIT_BOSS.zones;
    c.save();
    this.drawArenaDressing(c, v, z, time);
    for (let i = 0; i < 3; i++) {
      const q = Z.points[i];
      if (!v.isOnScreen(q.x, q.y, Z.r + 40)) continue;
      const [sx, sy] = v.juiceToScreen(q.x, q.y);
      const R = Z.r * z;
      const on = i === this.zoneIdx;
      const next = !on && i === (this.zoneIdx + 1) % 3 && this.zoneT <= Z.warnSec;
      c.beginPath(); c.arc(sx, sy, R, 0, Math.PI * 2);
      c.fillStyle = on ? `rgba(255,200,60,${(0.16 + 0.08 * Math.sin(time * 6)).toFixed(3)})` : 'rgba(120,110,130,0.08)';
      c.fill();
      c.setLineDash([14 * z, 10 * z]); c.lineDashOffset = on ? -time * 60 * z : 0;
      c.strokeStyle = on ? PIT_BOSS.zoneColor
        : next ? `rgba(255,154,61,${(0.4 + 0.4 * Math.abs(Math.sin(time * 8))).toFixed(3)})`
        : 'rgba(160,150,170,0.35)';
      c.lineWidth = Math.max(2, (on ? 6 : 3) * z); c.stroke();
      c.setLineDash([]);
      if (on) {
        // remaining-time arc
        c.beginPath(); c.arc(sx, sy, R + 12 * z, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, this.zoneT / Z.cycleSec));
        c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = Math.max(2, 5 * z); c.stroke();
      }
      c.font = `600 ${Math.max(14, Math.round(90 * z))}px "Teko", "Impact", sans-serif`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = on ? 'rgba(255,214,90,0.9)' : 'rgba(200,190,210,0.22)';
      c.fillText(ZONE_LABELS[i], sx, sy);
    }
    // Dash telegraph lane
    if (this.phase === 'WINDUP') {
      const len = PIT_BOSS.dashSpeed * (this.p2 ? PIT_BOSS.p2DashMult : 1) * PIT_BOSS.dashTime;
      const [ax, ay] = v.juiceToScreen(this.x, this.y);
      const [bx, by] = v.juiceToScreen(this.x + this.dirX * len, this.y + this.dirY * len);
      c.strokeStyle = `rgba(255,40,40,${(0.25 + 0.35 * Math.abs(Math.sin(time * 20))).toFixed(3)})`;
      c.lineWidth = PIT_BOSS.radius * 2 * z; c.lineCap = 'round';
      c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
      c.lineCap = 'butt';
    }
    c.restore();
  }

  /** World layer (screen space, drawn in the HUD pass like the pup): boss body + strike beam. */
  drawWorld(v: JuiceView, time: number) {
    if (!this.active && this.phase !== 'DEAD') return;
    const c = v.juiceCtx();
    const z = v.juiceZoom();
    const B = PIT_BOSS;
    // Power-zone ring around the player while standing in the live zone
    if (this.playerPowered && this.active) {
      const [px, py] = v.juiceToScreen(this.px, this.py);
      c.save();
      c.strokeStyle = `rgba(255,214,90,${(0.55 + 0.3 * Math.sin(time * 14)).toFixed(3)})`;
      c.lineWidth = Math.max(2, 4 * z);
      c.beginPath(); c.arc(px, py, 46 * z, 0, Math.PI * 2); c.stroke();
      c.restore();
    }
    if (!v.isOnScreen(this.x, this.y, B.radius + 60)) return;
    const [sx, sy] = v.juiceToScreen(this.x, this.y);
    const R = B.radius * z;
    c.save();
    c.translate(sx, sy);
    c.rotate(this.angle);
    if (this.phase === 'DASH') { c.globalAlpha = 0.35; c.fillStyle = '#ff3b3b'; c.beginPath(); c.arc(-R * 0.8, 0, R, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1; }
    // Tracks (half swallowed)
    const trackRoll = (time * (this.phase === 'DASH' ? 40 : 10)) % 1;
    for (const side of [-1, 1]) {
      c.fillStyle = '#1b1b1f';
      c.fillRect(-R * 1.05, side * R * 0.78 - R * 0.17, R * 2.1, R * 0.34);
      c.strokeStyle = '#4a4a52'; c.lineWidth = Math.max(1, 2 * z);
      for (let k = 0; k < 9; k++) {
        const tx = -R * 1.05 + ((k + trackRoll) / 9) * R * 2.1;
        c.beginPath(); c.moveTo(tx, side * R * 0.78 - R * 0.17); c.lineTo(tx, side * R * 0.78 + R * 0.17); c.stroke();
      }
    }
    // Metal chassis: armoured hull with a chamfered glacis, plate seams and rivets
    c.beginPath();
    c.moveTo(-R * 0.95, -R * 0.62); c.lineTo(R * 0.7, -R * 0.62); c.lineTo(R * 0.98, -R * 0.38);
    c.lineTo(R * 0.98, R * 0.38); c.lineTo(R * 0.7, R * 0.62); c.lineTo(-R * 0.95, R * 0.62); c.closePath();
    c.fillStyle = '#3c3a40'; c.fill();
    c.strokeStyle = '#6a6670'; c.lineWidth = Math.max(1, 2.5 * z); c.stroke();
    c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = Math.max(1, 1.5 * z);
    c.beginPath(); c.moveTo(-R * 0.95, -R * 0.4); c.lineTo(R * 0.8, -R * 0.4); c.moveTo(-R * 0.95, R * 0.4); c.lineTo(R * 0.8, R * 0.4); c.stroke();
    c.fillStyle = '#8a8590';
    for (let k = 0; k < 6; k++) {
      const rx = -R * 0.85 + k * R * 0.3;
      c.fillRect(rx, -R * 0.55, R * 0.05, R * 0.05); c.fillRect(rx, R * 0.5, R * 0.05, R * 0.05);
    }
    // Rear exhaust stacks (still venting)
    c.fillStyle = '#26242a';
    c.fillRect(-R * 1.02, -R * 0.36, R * 0.14, R * 0.2); c.fillRect(-R * 1.02, R * 0.16, R * 0.14, R * 0.2);
    c.fillStyle = `rgba(255,120,60,${(0.35 + 0.25 * Math.sin(time * 9)).toFixed(3)})`;
    c.fillRect(-R * 1.02, -R * 0.32, R * 0.05, R * 0.12); c.fillRect(-R * 1.02, R * 0.2, R * 0.05, R * 0.12);
    // Bio mass (irregular, breathing, spilling over the tracks)
    const flash = this.hitFlash > 0;
    c.beginPath();
    const N = 18;
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2;
      const wob = 1 + 0.09 * Math.sin(a * 3 + time * 2.2) + 0.06 * Math.sin(a * 5 - time * 3.1);
      const rx = R * 0.86 * wob, ry = R * 0.92 * wob;
      const x = Math.cos(a) * rx - R * 0.12, y = Math.sin(a) * ry;
      if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.closePath();
    const g = c.createRadialGradient(-R * 0.2, 0, R * 0.1, -R * 0.1, 0, R);
    g.addColorStop(0, flash ? '#ffffff' : '#c46a8a');
    g.addColorStop(0.6, flash ? '#ffd0e0' : '#7a2c52');
    g.addColorStop(1, '#3a1028');
    c.fillStyle = g; c.fill();
    c.strokeStyle = 'rgba(30,6,18,0.7)'; c.lineWidth = Math.max(1, 2 * z); c.stroke();
    // Growth swallowing the tracks: fleshy lobes draped over the middle of each track run
    for (const side of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const lx = (-0.45 + k * 0.42) * R, ly = side * R * (0.74 + 0.04 * Math.sin(time * 2 + k));
        c.beginPath(); c.ellipse(lx, ly, R * (0.2 - k * 0.03), R * 0.17, 0, 0, Math.PI * 2);
        c.fillStyle = flash ? '#ffd0e0' : (k === 1 ? '#6a2448' : '#7a2c52'); c.fill();
      }
    }
    // Veins
    c.strokeStyle = 'rgba(255,120,200,0.35)'; c.lineWidth = Math.max(1, 2 * z);
    for (let k = 0; k < 4; k++) {
      const a = k * 1.6 + 0.4;
      c.beginPath(); c.moveTo(-R * 0.2, 0);
      c.quadraticCurveTo(Math.cos(a) * R * 0.4, Math.sin(a + time) * R * 0.3, Math.cos(a) * R * 0.75, Math.sin(a) * R * 0.75);
      c.stroke();
    }
    // Pustules (swell on a slow beat; bright when exposed)
    for (let k = 0; k < 5; k++) {
      const px = (-0.55 + (k % 3) * 0.3) * R, py = (k < 3 ? -0.3 : 0.32) * R + (k % 2) * R * 0.08;
      const pr = R * (0.07 + 0.025 * Math.sin(time * 2.6 + k * 1.7));
      c.beginPath(); c.arc(px, py, pr, 0, Math.PI * 2);
      c.fillStyle = this.exposed ? '#ffe36b' : '#d9829f'; c.fill();
      c.beginPath(); c.arc(px - pr * 0.3, py - pr * 0.3, pr * 0.35, 0, Math.PI * 2);
      c.fillStyle = 'rgba(255,255,255,0.45)'; c.fill();
    }
    // Swallowed turret: a barrel stub poking out of the mass, bent off-axis
    c.save(); c.rotate(-0.35);
    c.fillStyle = '#4a474f'; c.fillRect(-R * 0.15, -R * 0.06, R * 0.5, R * 0.12);
    c.fillStyle = '#1a1a1e'; c.fillRect(R * 0.33, -R * 0.04, R * 0.04, R * 0.08);
    c.restore();
    // Front maw (glowing throat = damage window when exposed)
    const open = this.phase === 'WINDUP' || this.phase === 'DASH' ? 1 : 0.55 + 0.15 * Math.sin(time * 3);
    // Lips: thick fleshy rim across the whole glacis
    c.beginPath(); c.ellipse(R * 0.66, 0, R * 0.36, R * 0.5 * open + R * 0.06, 0, 0, Math.PI * 2);
    c.fillStyle = flash ? '#ffd0e0' : '#5a1a3a'; c.fill();
    c.beginPath(); c.ellipse(R * 0.62, 0, R * 0.28, R * 0.42 * open, 0, 0, Math.PI * 2);
    c.fillStyle = '#120408'; c.fill();
    c.beginPath(); c.ellipse(R * 0.6, 0, R * 0.14, R * 0.24 * open, 0, 0, Math.PI * 2);
    c.fillStyle = this.exposed ? `rgba(255,230,120,${(0.7 + 0.3 * Math.sin(time * 14)).toFixed(3)})` : 'rgba(255,60,90,0.55)';
    c.fill();
    c.fillStyle = '#e6dcc8';
    for (let k = 0; k < 7; k++) {
      const yy = (-0.36 + k * 0.12) * R * open;
      c.beginPath(); c.moveTo(R * 0.82, yy - R * 0.04); c.lineTo(R * 0.68, yy); c.lineTo(R * 0.82, yy + R * 0.04); c.closePath(); c.fill();
    }
    // Inner tooth ring (second row, back of the throat)
    for (let k = 0; k < 5; k++) {
      const yy = (-0.24 + k * 0.12) * R * open;
      c.beginPath(); c.moveTo(R * 0.44, yy - R * 0.03); c.lineTo(R * 0.54, yy); c.lineTo(R * 0.44, yy + R * 0.03); c.closePath(); c.fill();
    }
    // Drool strands when the maw is wide
    if (open > 0.9) {
      c.strokeStyle = 'rgba(220,200,210,0.5)'; c.lineWidth = Math.max(1, 1.5 * z);
      c.beginPath(); c.moveTo(R * 0.86, -R * 0.2); c.lineTo(R * (0.95 + 0.04 * Math.sin(time * 7)), -R * 0.14);
      c.moveTo(R * 0.86, R * 0.22); c.lineTo(R * (0.97 + 0.04 * Math.sin(time * 6)), R * 0.3); c.stroke();
    }
    // Eye stalks
    for (const side of [-1, 1]) {
      const ex = R * 0.2, ey = side * R * 0.5;
      c.strokeStyle = '#7a2c52'; c.lineWidth = Math.max(1, 4 * z);
      c.beginPath(); c.moveTo(0, side * R * 0.25); c.lineTo(ex, ey); c.stroke();
      c.beginPath(); c.arc(ex, ey, R * 0.1, 0, Math.PI * 2); c.fillStyle = '#ffe36b'; c.fill();
      c.beginPath(); c.arc(ex + R * 0.03, ey, R * 0.045, 0, Math.PI * 2); c.fillStyle = '#000'; c.fill();
    }
    c.restore();
    // Armor ring + shield
    c.save();
    if (this.armor > 0) {
      c.beginPath(); c.arc(sx, sy, R * 1.18, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (this.armor / this.maxArmor));
      c.strokeStyle = '#FF9A3D'; c.lineWidth = Math.max(2, 6 * z); c.stroke();
    }
    if (this.shieldUp) {
      c.beginPath(); c.arc(sx, sy, R * 1.34, 0, Math.PI * 2);
      c.strokeStyle = `rgba(120,200,255,${(0.35 + 0.15 * Math.sin(time * 4)).toFixed(3)})`;
      c.lineWidth = Math.max(2, 5 * z); c.stroke();
    }
    c.restore();
  }

  drawHud(v: JuiceView, time: number) {
    if (!this.active) return;
    const c = v.juiceCtx();
    const cw = c.canvas.width;
    const W = Math.min(620, cw * 0.6);
    const x = (cw - W) / 2;
    let y = 34;
    c.save();
    c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    c.shadowColor = 'rgba(0,0,0,0.85)'; c.shadowBlur = 6;
    c.font = '600 22px "Teko", "Impact", sans-serif';
    c.fillStyle = '#FFFFFF';
    c.fillText('THE PIT · FINAL BOSS', cw / 2, y);
    y += 10;
    c.shadowBlur = 0;
    c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(x - 2, y - 2, W + 4, 22);
    c.fillStyle = '#FF3B3B'; c.fillRect(x, y + 8, W * (this.hp / this.maxHp), 10);
    c.fillStyle = '#FF9A3D'; c.fillRect(x, y, W * (this.armor / this.maxArmor), 6);
    y += 40;
    c.shadowBlur = 6;
    c.font = '600 18px "Teko", "Impact", sans-serif';
    let status: string; let col: string;
    if (this.phase === 'DASH') { status = 'CHARGING · INVULNERABLE'; col = '#FF3B3B'; }
    else if (this.exposed) { status = `EXPOSED · ${Math.max(0, this.exposedT).toFixed(1)}s · HIT THE HEART`; col = '#FFE36B'; }
    else if (!this.shieldUp) { status = 'SHIELD DOWN · BREAK THE ARMOR'; col = '#7CFF8A'; }
    else { status = 'SHIELDED · FIGHT FROM THE POWER ZONE'; col = 'rgba(160,210,255,0.95)'; }
    c.fillStyle = col; c.fillText(status, cw / 2, y);
    y += 22;
    const Z = PIT_BOSS.zones;
    const left = Math.max(0, Math.ceil(this.zoneT));
    c.fillStyle = this.playerPowered ? `rgba(255,214,90,${(0.8 + 0.2 * Math.sin(time * 12)).toFixed(3)})` : 'rgba(255,214,90,0.75)';
    c.fillText(this.playerPowered
      ? `POWERED · ×${Z.powerMult} DAMAGE · ARMOR SHRED · ${left}s`
      : `POWER ZONE ${ZONE_LABELS[this.zoneIdx]} ACTIVE · ${left}s`, cw / 2, y);
    c.restore();
  }
}
