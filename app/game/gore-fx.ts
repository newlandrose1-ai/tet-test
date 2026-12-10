// ============================================================
// GORE JUICE PASS + WEAPON FX PASS — pooled layers drawn ON TOP of juice-fx.ts.
// Nothing here replaces the L1 juice; it only adds: kill flashes, extra sparks /
// chips / blood, tank parts, ground stains, blood spurts, shockwave rings,
// smoke columns, projectile tracers and a directional screen kick.
// Every pool is fixed-size (GORE_FX.caps) and recycles the oldest slot first.
// ============================================================

import { GORE_FX, type RGB } from './juice-config';
import type { JuiceView } from './juice-fx';

const P_BLOOD = 0, P_SPARK = 1, P_CHIP = 2, P_SMOKE = 3, P_EMBER = 4;
const K_PLATE = 0, K_TRACK = 1, K_TURRET = 2;
const S_BLOOD = 0, S_SCORCH = 1, S_SMEAR = 2;
const GRAVITY = 900;

interface Part { active: boolean; mode: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; size: number; life: number; maxLife: number; css: string }
interface Chunk { active: boolean; kind: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; rot: number; spin: number; len: number; wid: number; css: string; life: number; maxLife: number; trail: number; trailT: number; emitT: number }
interface Stain { active: boolean; kind: number; x: number; y: number; rot: number; size: number; stretch: number; life: number; maxLife: number; seed: number }
interface Spurt { active: boolean; x: number; y: number; r: number; angle: number; dir: number; t: number; dur: number; acc: number; stainsLeft: number; tint: RGB; heavy: boolean; type: string }
interface Ring { active: boolean; x: number; y: number; radius: number; width: number; life: number; maxLife: number; css: string }
interface Flash { active: boolean; x: number; y: number; radius: number; life: number; maxLife: number; css: string }

/** Narrow projectile view for tracer trails (structurally matches Bullet). */
export interface TracerBullet {
  alive: boolean; x: number; y: number; vx: number; vy: number; fromPlayer: boolean;
  isPellet?: boolean; isIgniPellet?: boolean; mgInvisible?: boolean; isRail?: boolean;
  isHydraHeavy?: boolean; isVortexRound?: boolean; isMonsoon?: boolean; isJackalVolley?: boolean; isRailspike?: boolean;
}

export interface SpurtPop { x: number; y: number; r: number; angle: number; tint: RGB; heavy: boolean; type: string }

function pool<T>(n: number, mk: () => T): T[] { const a: T[] = new Array(n); for (let i = 0; i < n; i++) a[i] = mk(); return a; }
function claim<T extends { active: boolean }>(arr: T[], cur: { i: number }): T {
  const n = arr.length;
  for (let k = 0; k < n; k++) {
    const idx = (cur.i + k) % n;
    if (!arr[idx].active) { cur.i = (idx + 1) % n; return arr[idx]; }
  }
  const s = arr[cur.i]; cur.i = (cur.i + 1) % n; return s; // full → recycle oldest
}
const rgb = (c: RGB, k = 1) => `rgb(${Math.min(255, c[0] * k) | 0},${Math.min(255, c[1] * k) | 0},${Math.min(255, c[2] * k) | 0})`;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export class GoreFX {
  private parts: Part[];
  private chunks: Chunk[];
  private stains: Stain[];
  private spurts: Spurt[];
  private rings: Ring[];
  private flashes: Flash[];
  private cur = { p: { i: 0 }, c: { i: 0 }, s: { i: 0 }, sp: { i: 0 }, r: { i: 0 }, f: { i: 0 } };
  private bloodCss = rgb(GORE_FX.kill.sparkRgb);
  /** Directional screen kick (screen px), springs back to 0. */
  kickX = 0;
  kickY = 0;
  /** Called when a bleeding hulk finally explodes — engine runs the normal death visuals. */
  onPop: ((s: SpurtPop) => void) | null = null;
  private popScratch: SpurtPop = { x: 0, y: 0, r: 0, angle: 0, tint: [0, 0, 0], heavy: false, type: '' };

  constructor() {
    const C = GORE_FX.caps;
    this.parts = pool(C.particles, () => ({ active: false, mode: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 1, life: 0, maxLife: 1, css: '' }));
    this.chunks = pool(C.chunks, () => ({ active: false, kind: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rot: 0, spin: 0, len: 0, wid: 0, css: '', life: 0, maxLife: 1, trail: 0, trailT: 0, emitT: 0 }));
    this.stains = pool(C.patches, () => ({ active: false, kind: 0, x: 0, y: 0, rot: 0, size: 0, stretch: 1, life: 0, maxLife: 1, seed: 0 }));
    this.spurts = pool(C.spurts, () => ({ active: false, x: 0, y: 0, r: 0, angle: 0, dir: 0, t: 0, dur: 1, acc: 0, stainsLeft: 0, tint: [0, 0, 0] as RGB, heavy: false, type: '' }));
    this.rings = pool(C.rings, () => ({ active: false, x: 0, y: 0, radius: 0, width: 2, life: 0, maxLife: 1, css: '' }));
    this.flashes = pool(C.flashes, () => ({ active: false, x: 0, y: 0, radius: 0, life: 0, maxLife: 1, css: '' }));
    this.bloodCss = rgb(GORE_FX.stains.bloodRgb, 1.35);
  }

  /** Permanent visual-content lock: blood, chips, chunks and spurts never emit or draw. */
  readonly goreEnabled: boolean = false;

  reset() {
    for (const a of [this.parts, this.chunks, this.stains, this.spurts, this.rings, this.flashes] as { active: boolean }[][]) for (const o of a) o.active = false;
    this.kickX = this.kickY = 0;
    this.trauma = this.traumaX = this.traumaY = 0;
  }

  sizeScale(radius: number) {
    const S = GORE_FX.size;
    return Math.max(S.min, Math.min(S.max, radius / S.ref));
  }

  // ---------------- PRIMITIVE SPAWNERS ----------------

  part(mode: number, x: number, y: number, dir: number, cone: number, speed: number, life: number, size: number, css = '') {
    if (mode === P_BLOOD && !this.goreEnabled) return;
    const a = dir + (Math.random() - 0.5) * cone;
    const s = speed * rnd(0.4, 1.2);
    const p = claim(this.parts, this.cur.p);
    p.active = true; p.mode = mode; p.x = x; p.y = y;
    p.vx = Math.cos(a) * s; p.vy = Math.sin(a) * s;
    p.z = mode === P_BLOOD || mode === P_CHIP ? 4 : 0;
    p.vz = mode === P_BLOOD || mode === P_CHIP ? rnd(80, 260) : 0;
    p.size = size * rnd(0.6, 1.3);
    p.maxLife = p.life = life * rnd(0.7, 1.3);
    p.css = css;
  }

  sparks(x: number, y: number, n: number, dir: number, cone: number, speed: number, life: number, c: RGB) {
    const css = rgb(c);
    for (let i = 0; i < n; i++) this.part(P_SPARK, x, y, dir, cone, speed, life, 1, css);
  }
  blood(x: number, y: number, n: number, dir: number, cone: number, speed: number, life: number, size = 2.4) {
    for (let i = 0; i < n; i++) this.part(P_BLOOD, x, y, dir, cone, speed, life, size);
  }
  chips(x: number, y: number, n: number, dir: number, cone: number, speed: number, life: number, size = 2.2) {
    if (!this.goreEnabled) return;
    for (let i = 0; i < n; i++) this.part(P_CHIP, x, y, dir, cone, speed, life, size);
  }
  smoke(x: number, y: number, n: number, dir: number, cone: number, speed: number, life: number, size: number, rise = 20) {
    for (let i = 0; i < n; i++) {
      this.part(P_SMOKE, x, y, dir, cone, speed, life, size);
      const p = this.parts[(this.cur.p.i + this.parts.length - 1) % this.parts.length];
      p.vz = rise; // smoke uses vz as upward drift (screen-space y)
    }
  }

  flash(x: number, y: number, radius: number, life: number, c: RGB) {
    const f = claim(this.flashes, this.cur.f);
    f.active = true; f.x = x; f.y = y; f.radius = radius; f.maxLife = f.life = life; f.css = rgb(c);
  }

  ring(x: number, y: number, radius: number, life: number, c: RGB, width = 3) {
    const r = claim(this.rings, this.cur.r);
    r.active = true; r.x = x; r.y = y; r.radius = radius; r.width = width; r.maxLife = r.life = life; r.css = rgb(c);
  }

  stain(kind: number, x: number, y: number, size: number, rot = Math.random() * Math.PI * 2, stretch = 1) {
    if (kind !== S_SCORCH && !this.goreEnabled) return;
    const S = GORE_FX.stains;
    const s = claim(this.stains, this.cur.s);
    s.active = true; s.kind = kind; s.x = x; s.y = y; s.rot = rot; s.size = size; s.stretch = stretch;
    s.maxLife = s.life = S.life * rnd(0.85, 1.15);
    s.seed = (Math.random() * 1e9) >>> 0;
  }

  /** Session 79 — squared-trauma shake (GORE_FX.feel.trauma). Offsets fold into kickX/Y at read time. */
  trauma = 0;
  traumaX = 0;
  traumaY = 0;
  addTrauma(a: number) { this.trauma = Math.min(1, this.trauma + a); }

  addKick(dx: number, dy: number, mag: number) {
    const d = Math.hypot(dx, dy) || 1;
    const M = GORE_FX.kickMax;
    this.kickX = Math.max(-M, Math.min(M, this.kickX + (dx / d) * mag));
    this.kickY = Math.max(-M, Math.min(M, this.kickY + (dy / d) * mag));
  }

  // ---------------- COMPOSITE EFFECTS ----------------

  /** Task 1 + 4 + 5 — kill flash, extra sparks/chips/blood, tank parts, stains. */
  killLayers(x: number, y: number, radius: number, facing: number, tint: RGB, heavy: boolean) {
    const K = GORE_FX.kill, C = GORE_FX.chunks, S = GORE_FX.stains;
    const k = this.sizeScale(radius) * (heavy ? 1.25 : 1);
    const sr = radius * K.scale; // visual size (Session 74 shrink knob)
    this.flash(x, y, sr * K.flashMult * (heavy ? 1.3 : 1), K.flashLife, K.flashRgb);
    this.sparks(x, y, Math.round(K.sparks * k), 0, Math.PI * 2, K.sparkSpeed * K.scale, K.sparkLife, K.sparkRgb);
    if (!this.goreEnabled) {
      this.smoke(x, y, heavy ? 5 : 3, -Math.PI / 2, Math.PI * 2, 36, 0.7, sr * 0.24, 22);
      this.ring(x, y, sr * 1.5, 0.24, [255, 195, 125], 3);
      this.stain(S_SCORCH, x, y, sr * S.sizeMult * 1.2);
      return;
    }
    this.chips(x, y, Math.round(K.chips * k), 0, Math.PI * 2, K.chipSpeed * K.scale, K.chipLife, 2.4 * K.scale);
    this.blood(x, y, Math.round(K.blood * k), 0, Math.PI * 2, K.bloodSpeed * K.scale, K.bloodLife, 2.4 * K.scale);
    // Tank parts: hull plates, two tracks, turret.
    const hullCss = rgb([C.hullRgb[0] * 0.8 + tint[0] * 0.2, C.hullRgb[1] * 0.8 + tint[1] * 0.2, C.hullRgb[2] * 0.8 + tint[2] * 0.2]);
    const plates = heavy ? C.platesHeavy : C.platesSmall;
    for (let i = 0; i < plates; i++) this.chunk(K_PLATE, x, y, Math.random() * Math.PI * 2, sr * rnd(0.45, 0.8), sr * rnd(0.3, 0.55), hullCss, k);
    for (let i = 0; i < C.tracks; i++) {
      const side = facing + (i === 0 ? Math.PI / 2 : -Math.PI / 2);
      this.chunk(K_TRACK, x + Math.cos(side) * radius * 0.6, y + Math.sin(side) * radius * 0.6, side, sr * 1.3, sr * 0.32, rgb(C.trackRgb), k, facing);
    }
    if (radius >= C.turretMinRadius) this.chunk(K_TURRET, x, y, Math.random() * Math.PI * 2, sr * 0.95, sr * 0.5, hullCss, k * 1.15);
    // Ground: blood pool + blast scorch (drawn under units).
    this.stain(S_SCORCH, x, y, sr * S.sizeMult * 1.2);
    this.stain(S_BLOOD, x, y, sr * S.sizeMult * rnd(0.8, 1.15));
  }

  private chunk(kind: number, x: number, y: number, dir: number, len: number, wid: number, css: string, k: number, rot = Math.random() * Math.PI * 2) {
    const C = GORE_FX.chunks;
    const c = claim(this.chunks, this.cur.c);
    const s = C.speed * GORE_FX.kill.scale * rnd(0.45, 1.1) * (kind === K_TURRET ? 0.75 : 1) / Math.sqrt(k);
    c.active = true; c.kind = kind; c.x = x; c.y = y; c.z = 6;
    c.vx = Math.cos(dir) * s; c.vy = Math.sin(dir) * s;
    c.vz = rnd(C.liftMin, C.liftMax) * GORE_FX.kill.scale * (kind === K_TURRET ? 1.25 : 1);
    c.rot = rot; c.spin = (Math.random() - 0.5) * C.spin * (kind === K_TRACK ? 0.5 : 1);
    c.len = Math.max(3, len); c.wid = Math.max(2, wid); c.css = css;
    c.maxLife = c.life = C.life * rnd(0.8, 1.2);
    c.trail = Math.random() < C.trailChance ? (Math.random() < C.fireShare ? 2 : 1) : 0;
    c.trailT = C.trailSec * rnd(0.6, 1.2); c.emitT = 0;
  }

  /** Task 2 — rare bleeding hulk; the explosion is deferred to onPop. */
  canSpurt() { if (!this.goreEnabled) return false; for (const s of this.spurts) if (!s.active) return true; return false; }
  spurt(x: number, y: number, r: number, angle: number, dir: number, tint: RGB, heavy: boolean, type: string) {
    if (!this.goreEnabled) return;
    const B = GORE_FX.spurt;
    const s = claim(this.spurts, this.cur.sp);
    s.active = true; s.x = x; s.y = y; s.r = r; s.angle = angle; s.dir = dir;
    s.t = 0; s.dur = B.duration * rnd(0.85, 1.15); s.acc = 0; s.stainsLeft = B.stains;
    s.tint = tint; s.heavy = heavy; s.type = type;
    // Exit-wound splash on the floor, stretched along the shot.
    this.stain(S_SMEAR, x + Math.cos(dir) * r, y + Math.sin(dir) * r, r * 1.3 * GORE_FX.kill.scale, dir, 2.2);
  }

  /** Task 3 — dash kill: smear trail behind, gore cone ahead, bigger burst. */
  dashLayers(x: number, y: number, radius: number, angle: number, light: boolean) {
    const D = GORE_FX.dash, S = GORE_FX.stains;
    const sc = GORE_FX.kill.scale;
    const sr = radius * sc;
    const back = angle + Math.PI;
    if (this.goreEnabled) {
      const n = light ? 2 : D.trailStains;
      for (let i = 0; i < n; i++) {
        const d = (i / Math.max(1, n - 1)) * D.trailLen * (light ? 0.4 : 1);
        this.stain(S_SMEAR, x + Math.cos(back) * d, y + Math.sin(back) * d, sr * S.sizeMult * (1 - i * 0.12), angle, 2.6);
      }
    }
    if (light) return; // D27 aphid/stinger dash-through stays a minimal puff
    const k = this.sizeScale(radius);
    if (this.goreEnabled) {
      this.blood(x, y, Math.round(D.blood * k), angle, D.cone, D.speed * sc, 0.75, 2.8 * sc);
      this.chips(x, y, Math.round(D.chips * k), angle, D.cone * 1.4, D.speed * 0.8 * sc, 1.0, 2.6 * sc);
      this.stain(S_BLOOD, x, y, sr * S.sizeMult * 1.3);
    }
    this.sparks(x, y, Math.round(6 * k), angle, D.cone * 2, D.speed * 1.2 * sc, 0.25, GORE_FX.kill.sparkRgb);
    this.flash(x, y, sr * D.flashMult, 0.11, GORE_FX.kill.flashRgb);
    this.ring(x, y, sr * D.ringMult, 0.22, this.goreEnabled ? [255, 90, 60] : [255, 195, 125], 3);
    if (!this.goreEnabled) this.smoke(x, y, 3, -Math.PI / 2, Math.PI * 2, 28, 0.55, sr * 0.18, 20);
  }

  /** Stage 2 — explosive shell: shockwave ring + short smoke column. */
  explosive(x: number, y: number, radius: number) {
    const E = GORE_FX.weapons.explosive;
    this.ring(x, y, radius * E.ringMult, E.ringLife, [255, 200, 140], 5);
    for (let i = 0; i < E.columnPuffs; i++) {
      this.smoke(x + rnd(-radius, radius) * 0.25, y + rnd(-radius, radius) * 0.25, 1, -Math.PI / 2, 0.8, 30, E.columnLife, radius * rnd(0.25, 0.45), E.columnRise * rnd(0.6, 1.3));
    }
    this.stain(S_SCORCH, x, y, radius * 0.7);
  }

  // ---------------- UPDATE ----------------

  update(dt: number) {
    if (!this.goreEnabled) {
      for (const p of this.parts) if (p.mode === P_BLOOD || p.mode === P_CHIP) p.active = false;
      for (const c of this.chunks) c.active = false;
      for (const s of this.stains) if (s.kind !== S_SCORCH) s.active = false;
      for (const s of this.spurts) s.active = false;
    }
    const decay = Math.min(1, dt * GORE_FX.kickDecay);
    this.kickX -= this.kickX * decay; this.kickY -= this.kickY * decay;
    if (Math.abs(this.kickX) < 0.05) this.kickX = 0;
    if (Math.abs(this.kickY) < 0.05) this.kickY = 0;
    const TR = GORE_FX.feel.trauma;
    this.trauma = Math.max(0, this.trauma - TR.decay * dt);
    const sh = TR.maxPx * this.trauma * this.trauma;
    this.traumaX = (Math.random() * 2 - 1) * sh;
    this.traumaY = (Math.random() * 2 - 1) * sh;

    for (const p of this.parts) {
      if (!p.active) continue;
      if ((p.life -= dt) <= 0) { p.active = false; continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.mode === P_SMOKE) {
        p.y -= p.vz * dt;
        const d = Math.pow(0.3, dt); p.vx *= d; p.vy *= d;
      } else if (p.mode === P_BLOOD || p.mode === P_CHIP) {
        p.vz -= GRAVITY * dt; p.z += p.vz * dt;
        if (p.z <= 0) { p.z = 0; p.vz = p.mode === P_CHIP ? -p.vz * 0.3 : 0; const f = p.mode === P_CHIP ? 0.5 : 0.1; p.vx *= f; p.vy *= f; }
      } else {
        const d = Math.pow(0.03, dt); p.vx *= d; p.vy *= d;
      }
    }

    for (const c of this.chunks) {
      if (!c.active) continue;
      if ((c.life -= dt) <= 0) { c.active = false; continue; }
      c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.spin * dt;
      if (c.z > 0 || c.vz > 0) {
        c.vz -= GRAVITY * dt; c.z += c.vz * dt;
        if (c.z <= 0) {
          c.z = 0;
          if (c.vz < -80) { c.vz = -c.vz * 0.3; c.vx *= 0.5; c.vy *= 0.5; c.spin *= 0.45; }
          else c.vz = 0;
        }
      } else {
        const f = Math.pow(0.02, dt); c.vx *= f; c.vy *= f; c.spin *= f;
      }
      if (c.trail && c.trailT > 0) {
        c.trailT -= dt; c.emitT -= dt;
        if (c.emitT <= 0) {
          c.emitT = 0.07;
          this.smoke(c.x, c.y - c.z, 1, 0, Math.PI * 2, 12, 0.7, c.len * 0.35, 26);
          if (c.trail === 2) this.part(P_EMBER, c.x, c.y - c.z, 0, Math.PI * 2, 40, 0.3, 1.6, 'rgb(255,150,50)');
        }
      }
    }

    for (const s of this.stains) if (s.active && (s.life -= dt) <= 0) s.active = false;
    for (const r of this.rings) if (r.active && (r.life -= dt) <= 0) r.active = false;
    for (const f of this.flashes) if (f.active && (f.life -= dt) <= 0) f.active = false;

    const B = GORE_FX.spurt;
    for (const s of this.spurts) {
      if (!s.active) continue;
      s.t += dt;
      // Pulsing arterial jets along the shot direction.
      const pulse = 0.55 + 0.45 * Math.max(0, Math.sin(s.t * 14));
      s.acc += B.rate * pulse * dt * (1 - 0.5 * s.t / s.dur);
      while (s.acc >= 1) {
        s.acc -= 1;
        const ox = s.x + Math.cos(s.dir) * s.r * 0.7, oy = s.y + Math.sin(s.dir) * s.r * 0.7;
        this.part(P_BLOOD, ox, oy, s.dir, B.spread, B.speed, B.dropLife, 2.6);
      }
      if (s.stainsLeft > 0 && s.t > (B.stains - s.stainsLeft + 1) * s.dur / (B.stains + 1)) {
        s.stainsLeft--;
        const d = s.r * (1.5 + (B.stains - s.stainsLeft) * 0.9);
        this.stain(S_SMEAR, s.x + Math.cos(s.dir) * d, s.y + Math.sin(s.dir) * d, s.r * 0.9, s.dir, 1.8);
      }
      if (s.t >= s.dur) {
        s.active = false;
        if (this.onPop) {
          const p = this.popScratch;
          p.x = s.x; p.y = s.y; p.r = s.r; p.angle = s.angle; p.tint = s.tint; p.heavy = s.heavy; p.type = s.type;
          this.onPop(p);
        }
      }
    }
  }

  // ---------------- DRAW ----------------

  /** Floor layer (under units): stains, settled chunks, bleeding hulks. */
  drawGround(v: JuiceView) {
    const c = v.juiceCtx(), z = v.juiceZoom();
    const S = GORE_FX.stains;
    c.save();
    for (const s of this.stains) {
      if (!s.active || !v.isOnScreen(s.x, s.y, s.size * 2.5)) continue;
      if (!this.goreEnabled && s.kind !== S_SCORCH) continue;
      const fade = Math.min(1, s.life / S.fadeSec);
      const [sx, sy] = v.juiceToScreen(s.x, s.y);
      const R = s.size * z;
      if (s.kind === S_SCORCH) {
        c.globalAlpha = S.scorchAlpha * fade;
        c.fillStyle = rgb(S.scorchRgb);
        c.beginPath(); c.arc(sx, sy, R, 0, Math.PI * 2); c.fill();
        continue;
      }
      c.globalAlpha = S.alpha * fade;
      c.fillStyle = s.kind === S_SMEAR ? rgb(S.bloodRgb, 0.9) : rgb(S.bloodRgb);
      c.beginPath();
      c.ellipse(sx, sy, R * s.stretch * 0.6, R * 0.6, s.rot, 0, Math.PI * 2);
      let seed = s.seed;
      for (let i = 0; i < S.drops; i++) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const a = s.kind === S_SMEAR ? s.rot + ((seed & 0xff) / 255 - 0.5) * 0.9 : (seed & 0xffff) / 0xffff * Math.PI * 2;
        const d = R * (0.7 + ((seed >> 16) & 0xff) / 255 * (s.kind === S_SMEAR ? 1.4 * s.stretch : 0.9));
        const rr = R * (0.08 + ((seed >> 8) & 0xff) / 255 * 0.2);
        const px = sx + Math.cos(a) * d, py = sy + Math.sin(a) * d;
        c.moveTo(px + rr, py); c.arc(px, py, rr, 0, Math.PI * 2);
      }
      c.fill();
    }
    // Bleeding hulks — dark wreck silhouette, shaking as it fails.
    const H = GORE_FX.spurt;
    for (const s of this.spurts) {
      if (!this.goreEnabled) break;
      if (!s.active || !v.isOnScreen(s.x, s.y, s.r * 2)) continue;
      const [sx, sy] = v.juiceToScreen(s.x, s.y);
      const R = s.r * z;
      const jit = (s.t / s.dur) * 2 * z;
      c.save();
      c.translate(sx + (Math.random() - 0.5) * jit, sy + (Math.random() - 0.5) * jit);
      c.rotate(s.angle);
      c.globalAlpha = 1;
      c.fillStyle = rgb(H.hullRgb);
      c.fillRect(-R, -R * 0.75, R * 2, R * 1.5);
      c.fillStyle = rgb(H.hullRgb, 0.6);
      c.fillRect(-R, -R * 0.95, R * 2, R * 0.28);
      c.fillRect(-R, R * 0.67, R * 2, R * 0.28);
      c.globalAlpha = 0.35 + 0.35 * Math.abs(Math.sin(s.t * 9));
      c.strokeStyle = rgb(s.tint);
      c.lineWidth = Math.max(1, 1.5 * z);
      c.strokeRect(-R, -R * 0.75, R * 2, R * 1.5);
      c.restore();
    }
    if (this.goreEnabled) this.drawChunks(c, v, z, false);
    c.globalAlpha = 1;
    c.restore();
  }

  private drawChunks(c: CanvasRenderingContext2D, v: JuiceView, z: number, airborne: boolean) {
    if (!this.goreEnabled) return;
    const C = GORE_FX.chunks;
    for (const k of this.chunks) {
      if (!k.active || (k.z > 0.5) !== airborne || !v.isOnScreen(k.x, k.y, k.len * 2)) continue;
      const alpha = Math.min(1, k.life / C.fadeSec);
      const [sx, sy] = v.juiceToScreen(k.x, k.y);
      const L = k.len * z, W = k.wid * z, lift = k.z * z;
      if (airborne) {
        c.globalAlpha = alpha * 0.3; c.fillStyle = '#000';
        c.beginPath(); c.arc(sx + lift * 0.2, sy + lift * 0.2, L * 0.4, 0, Math.PI * 2); c.fill();
      }
      c.save();
      c.translate(sx, sy - lift);
      c.rotate(k.rot);
      c.globalAlpha = alpha;
      c.fillStyle = k.css;
      if (k.kind === K_TURRET) {
        c.fillRect(0, -W * 0.18, L, W * 0.36);           // barrel stub
        c.beginPath(); c.arc(0, 0, W, 0, Math.PI * 2); c.fill();
        c.fillStyle = 'rgba(0,0,0,0.35)';
        c.beginPath(); c.arc(0, 0, W * 0.45, 0, Math.PI * 2); c.fill();
      } else if (k.kind === K_TRACK) {
        c.fillRect(-L / 2, -W / 2, L, W);
        c.fillStyle = 'rgba(120,112,100,0.55)';
        const step = Math.max(3, 5 * z);
        for (let x = -L / 2 + 1; x < L / 2 - 1; x += step) c.fillRect(x, -W / 2, Math.max(1, z), W);
      } else {
        c.beginPath();
        c.moveTo(-L / 2, -W / 2); c.lineTo(L / 2, -W * 0.3); c.lineTo(L * 0.4, W / 2); c.lineTo(-L * 0.45, W * 0.35);
        c.closePath(); c.fill();
        c.fillStyle = 'rgba(255,255,255,0.12)';
        c.fillRect(-L / 2, -W / 2, L * 0.8, Math.max(1, W * 0.2));
      }
      c.restore();
    }
  }

  /** Stage 2 — projectile tracer trails, batched into a few strokes. */
  drawTracers(v: JuiceView, bullets: readonly TracerBullet[]) {
    const T = GORE_FX.weapons.tracers;
    const c = v.juiceCtx(), z = v.juiceZoom();
    const cols = [T.pellet, T.energy, T.heavy, T.player, T.enemy];
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.lineCap = 'round';
    c.lineWidth = Math.max(1, T.width * z);
    c.globalAlpha = T.alpha;
    for (let bucket = 0; bucket < 5; bucket++) {
      let any = false;
      c.beginPath();
      for (let i = 0; i < bullets.length; i++) {
        const b = bullets[i];
        if (!b.alive || b.mgInvisible || b.isRail) continue;
        const bk = !b.fromPlayer ? 4
          : (b.isPellet || b.isIgniPellet) ? 0
          : (b.isVortexRound || b.isMonsoon || b.isHydraHeavy) ? 1
          : (b.isJackalVolley || b.isRailspike) ? 2 : 3;
        if (bk !== bucket || !v.isOnScreen(b.x, b.y, T.maxLen)) continue;
        const sp = Math.hypot(b.vx, b.vy);
        if (sp < 1) continue;
        const len = Math.max(T.minLen, Math.min(T.maxLen, sp * T.trailSec));
        const [sx, sy] = v.juiceToScreen(b.x, b.y);
        c.moveTo(sx, sy);
        c.lineTo(sx - (b.vx / sp) * len * z, sy - (b.vy / sp) * len * z);
        any = true;
      }
      if (any) { c.strokeStyle = rgb(cols[bucket]); c.stroke(); }
    }
    c.restore();
  }

  /** Top layer: airborne chunks, particles, then additive flashes / rings / sparks. */
  drawTop(v: JuiceView) {
    const c = v.juiceCtx(), z = v.juiceZoom();
    c.save();
    this.drawChunks(c, v, z, true);
    // Solid particles: smoke, blood, chips.
    for (const p of this.parts) {
      if (!p.active || p.mode === P_SPARK || p.mode === P_EMBER || !v.isOnScreen(p.x, p.y, 20)) continue;
      if (!this.goreEnabled && (p.mode === P_BLOOD || p.mode === P_CHIP)) continue;
      const t = p.life / p.maxLife;
      const [sx, sy] = v.juiceToScreen(p.x, p.y);
      if (p.mode === P_SMOKE) {
        const u = 1 - t;
        c.globalAlpha = Math.min(1, u * 5) * t * 0.38;
        c.fillStyle = 'rgb(48,44,42)';
        c.beginPath(); c.arc(sx, sy, p.size * z * (0.6 + u), 0, Math.PI * 2); c.fill();
        continue;
      }
      const s = Math.max(1, p.size * z);
      c.globalAlpha = Math.min(1, t * 2.5);
      c.fillStyle = p.mode === P_BLOOD ? this.bloodCss : 'rgb(78,72,66)';
      c.fillRect(sx - s / 2, sy - p.z * z - s / 2, s, s);
    }
    c.globalCompositeOperation = 'lighter';
    for (const f of this.flashes) {
      if (!f.active || !v.isOnScreen(f.x, f.y, f.radius)) continue;
      const t = f.life / f.maxLife;
      const [sx, sy] = v.juiceToScreen(f.x, f.y);
      const R = f.radius * z * (1.15 - t * 0.35);
      c.fillStyle = f.css;
      c.globalAlpha = t * 0.35;
      c.beginPath(); c.arc(sx, sy, R, 0, Math.PI * 2); c.fill();
      c.globalAlpha = t * 0.8;
      c.beginPath(); c.arc(sx, sy, R * 0.45, 0, Math.PI * 2); c.fill();
    }
    for (const r of this.rings) {
      if (!r.active || !v.isOnScreen(r.x, r.y, r.radius * 1.6)) continue;
      const t = 1 - r.life / r.maxLife;
      const [sx, sy] = v.juiceToScreen(r.x, r.y);
      c.globalAlpha = (1 - t) * 0.85;
      c.strokeStyle = r.css;
      c.lineWidth = Math.max(1, r.width * z * (1 - t * 0.7));
      c.beginPath(); c.arc(sx, sy, r.radius * z * (0.3 + t * 1.2), 0, Math.PI * 2); c.stroke();
    }
    c.lineCap = 'round';
    for (const p of this.parts) {
      if (!p.active || (p.mode !== P_SPARK && p.mode !== P_EMBER) || !v.isOnScreen(p.x, p.y, 20)) continue;
      const t = p.life / p.maxLife;
      const [sx, sy] = v.juiceToScreen(p.x, p.y);
      c.globalAlpha = t;
      if (p.mode === P_EMBER) {
        c.fillStyle = p.css;
        c.fillRect(sx - 1.5 * z, sy - 1.5 * z, 3 * z, 3 * z);
        continue;
      }
      c.strokeStyle = p.css;
      c.lineWidth = Math.max(1, 1.6 * z);
      c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx - p.vx * 0.025 * z, sy - p.vy * 0.025 * z); c.stroke();
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    c.lineCap = 'butt';
    c.restore();
  }
}
