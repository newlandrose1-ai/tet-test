// ============================================================
// SLICE L1 — POOLED JUICE LAYER
// Casings, debris/chunks, sparks, muzzle flashes, hull-crack flashes, death
// blasts (fireball + shockwave + smoke), dash puffs and the devour camera-drop. Every system is a fixed-size
// pool allocated once (Web Flow guard: no per-frame allocation churn).
// Placeholder VFX by design — art passes live in the Parking Lot.
// ============================================================

import { JUICE, type RGB, type WeaponJuice } from './juice-config';

/** The slice of the renderer the juice layer needs (kept narrow — no circular import). */
export interface JuiceView {
  juiceCtx(): CanvasRenderingContext2D;
  juiceZoom(): number;
  juiceToScreen(wx: number, wy: number): [number, number];
  isOnScreen(wx: number, wy: number, radius?: number): boolean;
}

interface Body {
  active: boolean;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  rot: number; spin: number;
  len: number; wid: number;
  r: number; g: number; b: number;
  life: number; maxLife: number;
}
interface Spark { active: boolean; x: number; y: number; vx: number; vy: number; life: number; maxLife: number; r: number; g: number; b: number }
interface Flash { active: boolean; x: number; y: number; angle: number; len: number; wid: number; r: number; g: number; b: number; life: number; maxLife: number }
interface Crack { active: boolean; x: number; y: number; radius: number; life: number; maxLife: number; seed: number }
interface Blast { active: boolean; x: number; y: number; radius: number; life: number; maxLife: number; r: number; g: number; b: number; heavy: boolean }
interface Smoke { active: boolean; x: number; y: number; vx: number; vy: number; radius: number; life: number; maxLife: number; rot: number; spin: number }
interface Puff { active: boolean; x: number; y: number; radius: number; life: number; maxLife: number }

/** Soft round smoke sprites, rendered once per shade bucket and reused by
 *  every smoke system. One drawImage of a pre-blurred puff reads far softer
 *  than stacked flat discs and is cheaper than a per-particle gradient.
 *  Empty outside the browser (tests/SSR) — callers fall back to discs. */
const smokeSprites = new Map<number, HTMLCanvasElement | null>();
function getSmokeSprite(shade: number): HTMLCanvasElement | null {
  const bucket = Math.max(0, Math.min(4, Math.round(shade / 40))); // 0,40,80,120,160
  const hit = smokeSprites.get(bucket);
  if (hit !== undefined) return hit;
  let cv: HTMLCanvasElement | null = null;
  if (typeof document !== 'undefined') {
    try {
      const S = 64, base = bucket * 40;
      cv = document.createElement('canvas');
      cv.width = S; cv.height = S;
      const g = cv.getContext('2d');
      if (g) {
        // Layered offset blobs = irregular puff silhouette, not a perfect disc.
        const blob = (x: number, y: number, r: number, a: number) => {
          const grad = g.createRadialGradient(x, y, 0, x, y, r);
          grad.addColorStop(0, `rgba(${base},${Math.max(0, base - 4)},${Math.max(0, base - 8)},${a})`);
          grad.addColorStop(0.55, `rgba(${base},${Math.max(0, base - 4)},${Math.max(0, base - 8)},${a * 0.55})`);
          grad.addColorStop(1, `rgba(${base},${Math.max(0, base - 4)},${Math.max(0, base - 8)},0)`);
          g.fillStyle = grad;
          g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
        };
        blob(S * 0.5, S * 0.52, S * 0.48, 0.9);
        blob(S * 0.36, S * 0.4, S * 0.3, 0.65);
        blob(S * 0.64, S * 0.38, S * 0.28, 0.6);
        blob(S * 0.58, S * 0.66, S * 0.3, 0.55);
      } else cv = null;
    } catch { cv = null; }
  }
  smokeSprites.set(bucket, cv);
  return cv;
}

/** Draw one soft smoke puff centred at (sx, sy) with screen radius rr.
 *  `shade` is a grey 0..255; alpha is the peak opacity. Rotation keeps
 *  recycled puffs from looking stamped. */
function drawSmokePuff(c: CanvasRenderingContext2D, sx: number, sy: number, rr: number, alpha: number, shade: number, rot: number) {
  if (alpha <= 0.003 || rr <= 0.5) return;
  const sprite = getSmokeSprite(shade);
  c.globalAlpha = alpha;
  if (sprite) {
    c.save();
    c.translate(sx, sy);
    c.rotate(rot);
    c.drawImage(sprite, -rr, -rr, rr * 2, rr * 2);
    c.restore();
  } else {
    c.fillStyle = `rgb(${shade},${Math.max(0, shade - 4)},${Math.max(0, shade - 8)})`;
    c.beginPath(); c.arc(sx, sy, rr, 0, Math.PI * 2); c.fill();
    c.globalAlpha = alpha * 0.6;
    c.fillStyle = `rgb(${shade + 32},${shade + 28},${shade + 24})`;
    c.beginPath(); c.arc(sx - rr * 0.2, sy - rr * 0.25, rr * 0.6, 0, Math.PI * 2); c.fill();
  }
}

const GRAVITY = 900; // px/s² on the fake height axis

function makePool<T>(n: number, mk: () => T): T[] {
  const arr: T[] = new Array(n);
  for (let i = 0; i < n; i++) arr[i] = mk();
  return arr;
}

/** Grab a free slot, or recycle the oldest via a ring cursor when full. */
function claim<T extends { active: boolean }>(pool: T[], cursor: { i: number }): T {
  const n = pool.length;
  for (let k = 0; k < n; k++) {
    const idx = (cursor.i + k) % n;
    if (!pool[idx].active) { cursor.i = (idx + 1) % n; return pool[idx]; }
  }
  const slot = pool[cursor.i];
  cursor.i = (cursor.i + 1) % n;
  return slot;
}

export class JuiceFX {
  private casings: Body[];
  private debris: Body[];
  private sparks: Spark[];
  private flashes: Flash[];
  private cracks: Crack[];
  private blasts: Blast[];
  private smokes: Smoke[];
  private puffs: Puff[];
  private cur = { cas: { i: 0 }, deb: { i: 0 }, spk: { i: 0 }, fl: { i: 0 }, cr: { i: 0 }, bl: { i: 0 }, sm: { i: 0 }, pf: { i: 0 } };
  /** Devour camera drop (screen px, positive = scene drops down). */
  camDrop = 0;
  private t = 0;

  constructor() {
    const P = JUICE.pools;
    const body = (): Body => ({ active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rot: 0, spin: 0, len: 0, wid: 0, r: 0, g: 0, b: 0, life: 0, maxLife: 1 });
    this.casings = makePool(P.casings, body);
    this.debris = makePool(P.debris, body);
    this.sparks = makePool(P.sparks, () => ({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, r: 0, g: 0, b: 0 }));
    this.flashes = makePool(P.flashes, () => ({ active: false, x: 0, y: 0, angle: 0, len: 0, wid: 0, r: 0, g: 0, b: 0, life: 0, maxLife: 1 }));
    this.cracks = makePool(P.cracks, () => ({ active: false, x: 0, y: 0, radius: 0, life: 0, maxLife: 1, seed: 0 }));
    this.blasts = makePool(P.blasts, () => ({ active: false, x: 0, y: 0, radius: 0, life: 0, maxLife: 1, r: 0, g: 0, b: 0, heavy: false }));
    this.smokes = makePool(P.smokes, () => ({ active: false, x: 0, y: 0, vx: 0, vy: 0, radius: 0, life: 0, maxLife: 1, rot: 0, spin: 0 }));
    this.puffs = makePool(P.puffs, () => ({ active: false, x: 0, y: 0, radius: 0, life: 0, maxLife: 1 }));
  }

  reset() {
    for (const a of [this.casings, this.debris, this.sparks, this.flashes, this.cracks, this.blasts, this.smokes, this.puffs] as { active: boolean }[][]) {
      for (const o of a) o.active = false;
    }
    this.camDrop = 0;
  }

  // ---------------- SPAWNERS ----------------

  /** L1.2 + L1.4 — muzzle flash + ejected shells for one trigger pull. */
  fire(w: WeaponJuice, mx: number, my: number, hx: number, hy: number, angle: number) {
    const f = claim(this.flashes, this.cur.fl);
    f.active = true; f.x = mx; f.y = my; f.angle = angle;
    f.len = w.flashLen * (0.85 + Math.random() * 0.3); f.wid = w.flashWidth;
    f.r = w.flashRgb[0]; f.g = w.flashRgb[1]; f.b = w.flashRgb[2];
    f.maxLife = f.life = Math.max(1, w.flashFrames) / 60;
    const c = w.casing;
    if (!c || Math.random() > c.chance) return;
    for (let i = 0; i < c.count; i++) {
      const side = i % 2 === 0 ? 1 : -1; // alternate ejection port for multi-shell weapons
      const ej = angle + side * Math.PI / 2 + (Math.random() - 0.5) * 0.6;
      const back = angle + Math.PI;
      const s = c.speed * (0.75 + Math.random() * 0.5);
      const b = claim(this.casings, this.cur.cas);
      b.active = true;
      b.x = hx + Math.cos(ej) * 8; b.y = hy + Math.sin(ej) * 8; b.z = 6;
      b.vx = Math.cos(ej) * s + Math.cos(back) * s * 0.25;
      b.vy = Math.sin(ej) * s + Math.sin(back) * s * 0.25;
      b.vz = 120 + Math.random() * 120;
      b.rot = Math.random() * Math.PI; b.spin = (Math.random() - 0.5) * 30;
      b.len = c.len; b.wid = c.wid;
      b.r = c.rgb[0]; b.g = c.rgb[1]; b.b = c.rgb[2];
      b.maxLife = b.life = c.life * (0.85 + Math.random() * 0.3);
    }
  }

  /** Chunk / debris burst (death weight, bite, flesh impacts). */
  burst(x: number, y: number, n: number, speed: number, life: number, rgb: RGB, size: number, dir = 0, cone = Math.PI * 2) {
    for (let i = 0; i < n; i++) {
      const a = dir + (Math.random() - 0.5) * cone;
      const s = speed * (0.4 + Math.random() * 0.8);
      const b = claim(this.debris, this.cur.deb);
      b.active = true;
      b.x = x; b.y = y; b.z = 4;
      b.vx = Math.cos(a) * s; b.vy = Math.sin(a) * s;
      b.vz = 140 + Math.random() * 200;
      b.rot = Math.random() * Math.PI * 2; b.spin = (Math.random() - 0.5) * 22;
      b.len = size * (0.7 + Math.random() * 0.8); b.wid = size * (0.45 + Math.random() * 0.5);
      const shade = 0.75 + Math.random() * 0.4;
      b.r = Math.min(255, rgb[0] * shade); b.g = Math.min(255, rgb[1] * shade); b.b = Math.min(255, rgb[2] * shade);
      b.maxLife = b.life = life * (0.7 + Math.random() * 0.6);
    }
  }

  /** L1.5 — hot spark streaks (armour / deflect). */
  sparkBurst(x: number, y: number, n: number, dir: number, speed: number, life: number, rgb: RGB) {
    for (let i = 0; i < n; i++) {
      const a = dir + (Math.random() - 0.5) * 1.6;
      const s = speed * (0.5 + Math.random() * 0.8);
      const k = claim(this.sparks, this.cur.spk);
      k.active = true; k.x = x; k.y = y;
      k.vx = Math.cos(a) * s; k.vy = Math.sin(a) * s;
      k.r = rgb[0]; k.g = rgb[1]; k.b = rgb[2];
      k.maxLife = k.life = life * (0.6 + Math.random() * 0.6);
    }
  }

  /** L1.10 — hull-crack flash: white-hot fracture rays at the moment of death. */
  crack(x: number, y: number, radius: number) {
    const c = claim(this.cracks, this.cur.cr);
    c.active = true; c.x = x; c.y = y; c.radius = radius;
    c.maxLife = c.life = JUICE.death.crackLife;
    c.seed = (Math.random() * 1e9) >>> 0;
  }

  /** Death blast: white-hot core, fireball bloom, signature-tinted shockwave ring
   *  and a short rising smoke plume. Leaves nothing behind on the floor. */
  blast(x: number, y: number, radius: number, tint: RGB, heavy: boolean) {
    const D = JUICE.death;
    const b = claim(this.blasts, this.cur.bl);
    b.active = true; b.x = x; b.y = y;
    b.radius = Math.max(D.blastMinRadius, radius);
    b.maxLife = b.life = heavy ? D.blastLifeHeavy : D.blastLife;
    b.r = tint[0]; b.g = tint[1]; b.b = tint[2]; b.heavy = heavy;
    // Ember shower (two opposed cones = full ring) + hull debris: destruction, not just a flash.
    this.sparkBurst(x, y, heavy ? D.emberHeavy : D.emberSmall, 0, D.emberSpeed, D.emberLife, D.emberRgb);
    this.sparkBurst(x, y, heavy ? D.emberHeavy : D.emberSmall, Math.PI, D.emberSpeed, D.emberLife, D.emberRgb);
    this.burst(x, y, heavy ? D.debrisHeavy + 6 : D.debrisSmall + 4, D.debrisSpeed, D.debrisLife, D.debrisRgb, heavy ? 7 : 5);
    const n = heavy ? D.smokeHeavy : D.smokeSmall;
    for (let i = 0; i < n; i++) {
      const s = claim(this.smokes, this.cur.sm);
      const a = Math.random() * Math.PI * 2;
      const d = b.radius * (0.2 + Math.random() * 0.5);
      s.active = true;
      s.x = x + Math.cos(a) * d; s.y = y + Math.sin(a) * d;
      s.vx = Math.cos(a) * D.smokeSpeed * (0.4 + Math.random() * 0.6);
      s.vy = Math.sin(a) * D.smokeSpeed * (0.4 + Math.random() * 0.6) - D.smokeRise;
      s.radius = b.radius * (0.45 + Math.random() * 0.35);
      s.rot = Math.random() * Math.PI * 2;
      s.spin = (Math.random() - 0.5) * 1.6;
      s.maxLife = s.life = D.smokeLife * (0.75 + Math.random() * 0.5);
    }
  }

  /** L1.12 — D27 minimal puff. */
  puff(x: number, y: number, radius = JUICE.dashPuff.radius) {
    const p = claim(this.puffs, this.cur.pf);
    p.active = true; p.x = x; p.y = y;
    p.radius = radius;
    p.maxLife = p.life = JUICE.dashPuff.life;
  }

  drop(px: number) { this.camDrop = Math.max(this.camDrop, px); }

  // ---------------- UPDATE ----------------

  update(dt: number) {
    this.t += dt;
    this.stepBodies(this.casings, dt, 0.45, false);
    this.stepBodies(this.debris, dt, 0.3, true);
    for (const k of this.sparks) {
      if (!k.active) continue;
      k.life -= dt;
      if (k.life <= 0) { k.active = false; continue; }
      k.x += k.vx * dt; k.y += k.vy * dt;
      const drag = Math.pow(0.02, dt);
      k.vx *= drag; k.vy *= drag;
    }
    for (const f of this.flashes) { if (f.active && (f.life -= dt) <= 0) f.active = false; }
    for (const c of this.cracks) { if (c.active && (c.life -= dt) <= 0) c.active = false; }
    for (const b of this.blasts) { if (b.active && (b.life -= dt) <= 0) b.active = false; }
    for (const s of this.smokes) {
      if (!s.active) continue;
      if ((s.life -= dt) <= 0) { s.active = false; continue; }
      s.x += s.vx * dt; s.y += s.vy * dt;
      s.rot += s.spin * dt;
      const drag = Math.pow(0.25, dt);
      s.vx *= drag; s.vy *= drag;
    }
    for (const p of this.puffs) { if (p.active && (p.life -= dt) <= 0) p.active = false; }
    if (this.camDrop > 0) {
      this.camDrop -= this.camDrop * Math.min(1, dt * JUICE.cameraDrop.decayPerSec) + dt * 2;
      if (this.camDrop < 0.2) this.camDrop = 0;
    }
  }

  private stepBodies(pool: Body[], dt: number, bounce: number, dustOnBounce: boolean) {
    for (const b of pool) {
      if (!b.active) continue;
      b.life -= dt;
      if (b.life <= 0) { b.active = false; continue; }
      b.x += b.vx * dt; b.y += b.vy * dt;
      b.rot += b.spin * dt;
      if (b.z > 0 || b.vz > 0) {
        b.vz -= GRAVITY * dt;
        b.z += b.vz * dt;
        if (b.z <= 0) {
          b.z = 0;
          if (b.vz < -60) {
            // bounce: lose height + skid, spin bleeds off; debris kicks up a
            // small dust puff where it lands so impacts read on the floor.
            if (dustOnBounce && Math.random() < 0.5) this.puff(b.x, b.y, 7 + Math.random() * 6);
            b.vz = -b.vz * bounce;
            b.vx *= 0.55; b.vy *= 0.55; b.spin *= 0.5;
          } else {
            b.vz = 0;
          }
        }
      } else {
        const fr = Math.pow(0.04, dt); // ground friction
        b.vx *= fr; b.vy *= fr; b.spin *= fr;
      }
    }
  }

  // ---------------- DRAW ----------------

  /** Top layer: casings, debris, smoke, puffs, then additive sparks/flashes/cracks/blasts. */
  drawTop(v: JuiceView) {
    const c = v.juiceCtx();
    const z = v.juiceZoom();
    c.save();
    // Bodies: shadow + rotated slab lifted by fake height.
    this.drawBodies(c, v, z, this.casings, true);
    this.drawBodies(c, v, z, this.debris, false);

    // Smoke — soft sprite puffs that swell, slowly tumble and thin out.
    for (const s of this.smokes) {
      if (!s.active || !v.isOnScreen(s.x, s.y, s.radius * 2)) continue;
      const t = 1 - s.life / s.maxLife; // 0 → 1
      const [sx, sy] = v.juiceToScreen(s.x, s.y);
      const rr = s.radius * z * (0.6 + t * 1.1);
      const a = Math.min(1, t * 6) * (1 - t) * JUICE.death.smokeAlpha;
      drawSmokePuff(c, sx, sy, rr, a, 44, s.rot);
    }
    c.globalAlpha = 1;

    // Puffs — soft dust disc + thin ring.
    for (const p of this.puffs) {
      if (!p.active || !v.isOnScreen(p.x, p.y, p.radius * 2)) continue;
      const t = 1 - p.life / p.maxLife; // 0 → 1
      const [sx, sy] = v.juiceToScreen(p.x, p.y);
      const rr = p.radius * z * (0.5 + t * 0.9);
      const [r, g, b] = JUICE.dashPuff.rgb;
      c.globalAlpha = (1 - t) * 0.45;
      c.fillStyle = `rgb(${r},${g},${b})`;
      c.beginPath(); c.arc(sx, sy, rr * 0.75, 0, Math.PI * 2); c.fill();
      c.globalAlpha = (1 - t) * 0.8;
      c.strokeStyle = `rgb(${r},${g},${b})`;
      c.lineWidth = Math.max(1, 2 * z);
      c.beginPath(); c.arc(sx, sy, rr, 0, Math.PI * 2); c.stroke();
    }
    c.globalAlpha = 1;

    // Additive group: sparks, flashes, cracks, blasts.
    c.globalCompositeOperation = 'lighter';
    for (const b of this.blasts) {
      if (!b.active || !v.isOnScreen(b.x, b.y, b.radius * 4)) continue;
      const t = 1 - b.life / b.maxLife;          // 0 → 1
      const ease = 1 - (1 - t) * (1 - t) * (1 - t); // ease-out cubic
      const [sx, sy] = v.juiceToScreen(b.x, b.y);
      const R = b.radius * z;
      // white-hot core: first ~15% of life
      if (t < 0.18) {
        const k = 1 - t / 0.18;
        c.globalAlpha = k;
        c.fillStyle = 'rgb(255,250,235)';
        c.beginPath(); c.arc(sx, sy, R * (0.55 + 0.6 * (1 - k)), 0, Math.PI * 2); c.fill();
      }
      // fireball bloom
      const fr = R * (0.7 + ease * (b.heavy ? 1.5 : 1.15));
      const fa = Math.max(0, 1 - t * 1.6);
      if (fa > 0) {
        const g = c.createRadialGradient(sx, sy, 0, sx, sy, fr);
        g.addColorStop(0, `rgba(255,214,140,${0.85 * fa})`);
        g.addColorStop(0.45, `rgba(255,110,36,${0.55 * fa})`);
        g.addColorStop(1, 'rgba(90,16,4,0)');
        c.globalAlpha = 1;
        c.fillStyle = g;
        c.beginPath(); c.arc(sx, sy, fr, 0, Math.PI * 2); c.fill();
      }
      // Secondary inner ring lagging the main shockwave.
      const rt2 = Math.min(1, Math.max(0, t * 1.8 - 0.25));
      if (rt2 > 0 && rt2 < 1) {
        c.globalAlpha = (1 - rt2) * 0.55;
        c.strokeStyle = 'rgba(255,214,140,1)';
        c.lineWidth = Math.max(1, 2.2 * z * (1 - rt2 * 0.6));
        c.beginPath(); c.arc(sx, sy, R * (0.6 + rt2 * (b.heavy ? 2.4 : 1.7)), 0, Math.PI * 2); c.stroke();
      }
      // shockwave ring, tinted with the enemy's signature colour
      const rt = Math.min(1, t * 1.8);
      if (rt < 1) {
        const rr = R * (0.8 + rt * (b.heavy ? 3.6 : 2.6));
        c.globalAlpha = (1 - rt) * 0.9;
        c.strokeStyle = `rgb(${b.r},${b.g},${b.b})`;
        c.lineWidth = Math.max(1, (b.heavy ? 5 : 3.2) * z * (1 - rt * 0.7));
        c.beginPath(); c.arc(sx, sy, rr, 0, Math.PI * 2); c.stroke();
      }
    }
    c.lineCap = 'round';
    c.lineCap = 'round';
    for (const k of this.sparks) {
      if (!k.active) continue;
      const t = k.life / k.maxLife;
      const [sx, sy] = v.juiceToScreen(k.x, k.y);
      const ex = sx - k.vx * 0.022 * z, ey = sy - k.vy * 0.022 * z;
      const mx = (sx + ex) / 2, my = (sy + ey) / 2;
      c.strokeStyle = `rgb(${k.r},${k.g},${k.b})`;
      // Tapered streak: faint thin tail, brighter thick head, white-hot tip.
      c.globalAlpha = t * 0.45;
      c.lineWidth = Math.max(1, 0.9 * z);
      c.beginPath(); c.moveTo(ex, ey); c.lineTo(mx, my); c.stroke();
      c.globalAlpha = t;
      c.lineWidth = Math.max(1, 1.9 * z);
      c.beginPath(); c.moveTo(mx, my); c.lineTo(sx, sy); c.stroke();
      c.fillStyle = 'rgb(255,250,235)';
      c.beginPath(); c.arc(sx, sy, Math.max(1, 1.5 * z * t), 0, Math.PI * 2); c.fill();
    }
    for (const f of this.flashes) {
      if (!f.active) continue;
      const t = f.life / f.maxLife;
      const [sx, sy] = v.juiceToScreen(f.x, f.y);
      const L = f.len * z * (0.7 + 0.3 * t), W = f.wid * z;
      c.save();
      c.translate(sx, sy);
      c.rotate(f.angle);
      c.globalAlpha = Math.min(1, 0.4 + t);
      c.fillStyle = `rgb(${f.r},${f.g},${f.b})`;
      // main tongue + two side petals = readable star at 1–3 frames
      c.beginPath();
      c.moveTo(0, -W * 0.5); c.lineTo(L, 0); c.lineTo(0, W * 0.5); c.closePath(); c.fill();
      c.beginPath();
      c.moveTo(0, 0); c.lineTo(L * 0.35, -W * 1.1); c.lineTo(L * 0.2, 0); c.lineTo(L * 0.35, W * 1.1); c.closePath(); c.fill();
      c.fillStyle = 'rgb(255,255,240)';
      c.beginPath(); c.arc(0, 0, Math.max(2, W * 0.45), 0, Math.PI * 2); c.fill();
      c.restore();
    }
    for (const cr of this.cracks) {
      if (!cr.active) continue;
      const t = cr.life / cr.maxLife; // 1 → 0
      const [sx, sy] = v.juiceToScreen(cr.x, cr.y);
      const R = cr.radius * z;
      const [r, g, b] = JUICE.death.crackRgb;
      c.globalAlpha = t * 0.55;
      c.fillStyle = `rgb(${r},${g},${b})`;
      c.beginPath(); c.arc(sx, sy, R * (0.8 + (1 - t) * 0.5), 0, Math.PI * 2); c.fill();
      c.globalAlpha = t;
      c.strokeStyle = `rgb(${r},${g},${b})`;
      c.lineWidth = Math.max(1, 2.2 * z);
      let s = cr.seed;
      const rays = JUICE.death.crackRays;
      for (let i = 0; i < rays; i++) {
        s = (s * 1664525 + 1013904223) >>> 0;
        const a = (i / rays) * Math.PI * 2 + ((s & 0xff) / 255 - 0.5) * 0.7;
        const len = R * (1.1 + ((s >> 8) & 0xff) / 255 * 0.9) * (1.2 - t * 0.2);
        const kink = ((s >> 16) & 0xff) / 255 - 0.5;
        c.beginPath();
        c.moveTo(sx, sy);
        c.lineTo(sx + Math.cos(a + kink * 0.5) * len * 0.5, sy + Math.sin(a + kink * 0.5) * len * 0.5);
        c.lineTo(sx + Math.cos(a) * len, sy + Math.sin(a) * len);
        c.stroke();
      }
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    c.lineCap = 'butt';
    c.restore();
  }

  private drawBodies(c: CanvasRenderingContext2D, v: JuiceView, z: number, pool: Body[], shiny: boolean) {
    for (const b of pool) {
      if (!b.active || !v.isOnScreen(b.x, b.y, 12)) continue;
      const t = b.life / b.maxLife;
      const alpha = Math.min(1, t * 2.5); // hold, then fade
      const [sx, sy] = v.juiceToScreen(b.x, b.y);
      const L = b.len * z, W = b.wid * z;
      const lift = b.z * z;
      // ground shadow
      c.globalAlpha = alpha * 0.35;
      c.fillStyle = 'rgb(0,0,0)';
      c.beginPath(); c.arc(sx + lift * 0.25, sy + lift * 0.25, Math.max(1, L * 0.45), 0, Math.PI * 2); c.fill();
      c.save();
      c.translate(sx, sy - lift);
      c.rotate(b.rot);
      c.globalAlpha = alpha;
      c.fillStyle = `rgb(${b.r | 0},${b.g | 0},${b.b | 0})`;
      c.fillRect(-L / 2, -W / 2, L, W);
      if (shiny) {
        c.fillStyle = 'rgba(255,245,210,0.7)';
        c.fillRect(-L / 2, -W / 2, L, Math.max(1, W * 0.3));
      }
      c.restore();
    }
    c.globalAlpha = 1;
  }
}

// ============================================================
// PLAYER EXHAUST — small smoke plume out the back of the hull.
// Pooled like every other juice system (no per-frame allocation).
// The renderer owns one instance and feeds it the player each frame;
// simulation lives here so it stays unit-testable without a canvas.
// ============================================================

/** The slice of the player the exhaust needs (structurally matches Player). */
export interface ExhaustSource {
  x: number; y: number;
  vx: number; vy: number;
  /** Hull facing in radians; the plume leaves opposite this. */
  angle: number;
  radius: number;
  /** 0..1 engine throttle ramp, when available. */
  throttle?: number;
  /** Heat normalised 0..1 (heat / HEAT_CRITICAL); hotter = darker, bigger, ember-prone. */
  heat?: number;
  isDashing?: boolean;
  alive?: boolean;
}

interface ExhaustPuff {
  active: boolean;
  x: number; y: number; vx: number; vy: number;
  radius: number; life: number; maxLife: number;
  rot: number; spin: number; shade: number; ember: boolean;
}

export class PlayerExhaust {
  private puffs: ExhaustPuff[];
  private cur = { i: 0 };
  private emitAcc = 0;
  private ventSide = 1; // alternates between the twin rear exhaust vents

  constructor() {
    this.puffs = makePool(JUICE.exhaust.pool, () => ({
      active: false, x: 0, y: 0, vx: 0, vy: 0, radius: 0,
      life: 0, maxLife: 1, rot: 0, spin: 0, shade: 90, ember: false,
    }));
  }

  reset() {
    for (const p of this.puffs) p.active = false;
    this.emitAcc = 0;
  }

  /** Live puff count (tests / perf HUD). */
  get liveCount(): number {
    let n = 0;
    for (const p of this.puffs) if (p.active) n++;
    return n;
  }

  /** Puffs/sec for a given source state, before quality scaling. */
  emissionRate(src: ExhaustSource): number {
    const E = JUICE.exhaust;
    if (src.alive === false) return 0;
    const speed = Math.hypot(src.vx, src.vy);
    const move = Math.min(1, speed / E.refSpeed);
    const throttle = Math.max(0, Math.min(1, src.throttle ?? move));
    // Throttle leads speed (engine revs before the hull catches up), so the
    // plume answers the input, not just the velocity.
    const drive = Math.max(move, throttle * 0.85);
    return E.idleRate + E.moveRate * drive + (src.isDashing ? E.dashRate : 0);
  }

  /**
   * Advance the plume one frame. `rateMult` is the quality particleMult —
   * decorative smoke trims first on weaker machines.
   */
  update(dt: number, src: ExhaustSource, rateMult = 1) {
    const step = Math.max(0, Math.min(0.05, dt));
    // Age existing puffs first so a recycled slot is never double-stepped.
    for (const p of this.puffs) {
      if (!p.active) continue;
      if ((p.life -= step) <= 0) { p.active = false; continue; }
      p.x += p.vx * step; p.y += p.vy * step;
      p.rot += p.spin * step;
      const drag = Math.pow(0.18, step);
      p.vx *= drag;
      // Buoyancy: as forward push bleeds off the puff drifts up and thins.
      p.vy = p.vy * drag - JUICE.exhaust.rise * step;
    }
    if (step <= 0 || rateMult <= 0) return;
    this.emitAcc += this.emissionRate(src) * rateMult * step;
    // Cap catch-up after a hitch so one long frame can't dump the pool.
    let budget = Math.min(6, Math.floor(this.emitAcc));
    this.emitAcc = Math.min(this.emitAcc - budget, 1);
    while (budget-- > 0) this.spawn(src);
  }

  private spawn(src: ExhaustSource) {
    const E = JUICE.exhaust;
    const p = claim(this.puffs, this.cur);
    const back = src.angle + Math.PI;
    const bx = Math.cos(back), by = Math.sin(back);
    const px = -by, py = bx; // hull-perpendicular for lateral jitter
    // Twin vents either side of the tail (renderer draws the housings at
    // ±0.34 hull half-height): alternate streams so the plume reads as two
    // stacks merging, not one centre jet.
    this.ventSide = -this.ventSide;
    const jitter = this.ventSide * src.radius * 0.38
      + (Math.random() - 0.5) * 2 * src.radius * E.lateralJitter;
    const heat = Math.max(0, Math.min(1, src.heat ?? 0));
    const push = E.backSpeed * (0.7 + Math.random() * 0.6) * (src.isDashing ? 1.7 : 1);
    p.active = true;
    p.x = src.x + bx * src.radius * E.rearOffset + px * jitter;
    p.y = src.y + by * src.radius * E.rearOffset + py * jitter;
    p.vx = bx * push + src.vx * E.inherit + px * jitter * 1.6;
    p.vy = by * push + src.vy * E.inherit + py * jitter * 1.6;
    p.radius = E.startRadius * (0.65 + Math.random() * 0.7) * (1 + heat * 0.55);
    p.maxLife = p.life = E.life * (0.7 + Math.random() * 0.6);
    p.rot = Math.random() * Math.PI * 2;
    p.spin = (Math.random() - 0.5) * 2.2;
    // Cool idle smoke is pale grey; a hot engine blows dark soot.
    p.shade = Math.round(118 - heat * 74 - (src.isDashing ? 18 : 0) + (Math.random() - 0.5) * 22);
    p.ember = (heat > 0.45 || !!src.isDashing) && Math.random() < E.emberChance;
  }

  /**
   * Draw behind the hull. `toScreen` maps world → screen px; `yOffset`
   * carries the entrance-descent shift so the plume tracks the sprite.
   */
  draw(c: CanvasRenderingContext2D, zoom: number, toScreen: (wx: number, wy: number) => [number, number], yOffset = 0) {
    const E = JUICE.exhaust;
    for (const p of this.puffs) {
      if (!p.active) continue;
      const t = 1 - p.life / p.maxLife; // 0 → 1
      const [sx, sy0] = toScreen(p.x, p.y);
      const sy = sy0 + yOffset;
      const rr = p.radius * zoom * (0.55 + t * (E.grow - 0.55));
      // Quick in, long thin out — never a hard-edged pop at the port.
      const a = Math.min(1, t * 7) * Math.pow(1 - t, 1.35) * E.alpha;
      drawSmokePuff(c, sx, sy, rr, a, p.shade, p.rot);
      if (p.ember && t < 0.55) {
        c.globalAlpha = (1 - t / 0.55) * 0.85;
        c.fillStyle = 'rgb(255,150,50)';
        c.beginPath();
        c.arc(sx, sy, Math.max(1, 1.7 * zoom * (1 - t)), 0, Math.PI * 2);
        c.fill();
      }
    }
    c.globalAlpha = 1;
  }
}

// ============================================================
// OBJECT DESTRUCTION — walls + clutter props break by material.
// Concrete crumbles, wood splinters, glass shatters bright, metal
// warps into plates + sparks, explosive/barrel detonates. Pooled
// shards/dust/embers + lingering rubble that fades on the floor.
// Renderer feeds alive→dead transitions; no gameplay state here.
// ============================================================
export type DestructionKind = 'CONCRETE'|'WOOD'|'GLASS'|'METAL'|'EXPLOSIVE'|'CRATE'|'BARREL'|'PILLAR'|'PIPE'|'DEBRIS'|'TIRE_STACK'|'CONTAINER';
interface Shard extends Body { shade:number }
interface Rubble { active:boolean;x:number;y:number;rot:number;len:number;wid:number;r:number;g:number;b:number;life:number;maxLife:number }
const PROFILES: Record<string,{rgb:RGB;shards:number;speed:number;len:number;wid:number;dust:number;embers:number;shade:number}> = {
  CONCRETE:{rgb:[138,134,126],shards:16,speed:210,len:9,wid:6,dust:7,embers:0,shade:105},
  PILLAR:{rgb:[150,146,138],shards:18,speed:220,len:10,wid:6,dust:8,embers:0,shade:110},
  WOOD:{rgb:[146,96,52],shards:15,speed:300,len:16,wid:3,dust:3,embers:0,shade:95},
  CRATE:{rgb:[160,108,58],shards:14,speed:290,len:15,wid:3.5,dust:3,embers:0,shade:95},
  GLASS:{rgb:[170,225,235],shards:22,speed:380,len:10,wid:2.5,dust:1,embers:8,shade:150},
  METAL:{rgb:[120,132,145],shards:12,speed:280,len:12,wid:5,dust:2,embers:10,shade:80},
  PIPE:{rgb:[110,122,130],shards:11,speed:270,len:13,wid:4,dust:2,embers:8,shade:80},
  CONTAINER:{rgb:[96,118,128],shards:16,speed:260,len:15,wid:6,dust:4,embers:10,shade:75},
  EXPLOSIVE:{rgb:[70,62,58],shards:16,speed:430,len:11,wid:5,dust:8,embers:22,shade:45},
  BARREL:{rgb:[90,70,55],shards:15,speed:420,len:11,wid:5,dust:7,embers:22,shade:50},
  TIRE_STACK:{rgb:[34,34,36],shards:9,speed:230,len:12,wid:7,dust:4,embers:0,shade:60},
  DEBRIS:{rgb:[110,100,88],shards:12,speed:240,len:10,wid:5,dust:5,embers:2,shade:90},
};
export class ObjectDestructionFX {
  private shards: Shard[]; private dust: Smoke[]; private embers: Spark[]; private rubble: Rubble[];
  private cur={sh:{i:0},du:{i:0},em:{i:0},ru:{i:0}};
  constructor(){
    const D=JUICE.destruction;
    this.shards=makePool(D.shardPool,()=>({active:false,x:0,y:0,z:0,vx:0,vy:0,vz:0,rot:0,spin:0,len:0,wid:0,r:0,g:0,b:0,life:0,maxLife:1,shade:90}));
    this.dust=makePool(D.dustPool,()=>({active:false,x:0,y:0,vx:0,vy:0,radius:0,life:0,maxLife:1,rot:0,spin:0}));
    this.embers=makePool(D.emberPool,()=>({active:false,x:0,y:0,vx:0,vy:0,life:0,maxLife:1,r:255,g:170,b:70}));
    this.rubble=makePool(D.rubblePool,()=>({active:false,x:0,y:0,rot:0,len:0,wid:0,r:0,g:0,b:0,life:0,maxLife:1}));
  }
  reset(){for(const p of [this.shards,this.dust,this.embers,this.rubble] as {active:boolean}[][])for(const o of p)o.active=false;}
  get liveCount(){let n=0;for(const p of [this.shards,this.dust,this.embers,this.rubble])for(const o of p)if(o.active)n++;return n;}
  /** Break one object centred (cx,cy) sized w×h. rateMult = quality particleMult. */
  spawn(cx:number,cy:number,w:number,h:number,kind:string,rateMult=1){
    const pr=PROFILES[kind]??PROFILES.DEBRIS; const D=JUICE.destruction;
    const scale=Math.max(0.6,Math.min(2.2,Math.sqrt(Math.max(1,w*h))/42));
    const n=Math.max(3,Math.round(pr.shards*scale*rateMult));
    for(let i=0;i<n;i++){
      const s=claim(this.shards,this.cur.sh); const a=Math.random()*Math.PI*2;
      const sp=pr.speed*(0.35+Math.random()*0.9);
      s.active=true; s.x=cx+(Math.random()-0.5)*w*0.8; s.y=cy+(Math.random()-0.5)*h*0.8; s.z=4+Math.random()*10;
      s.vx=Math.cos(a)*sp; s.vy=Math.sin(a)*sp; s.vz=160+Math.random()*260;
      s.rot=Math.random()*Math.PI*2; s.spin=(Math.random()-0.5)*26;
      s.len=pr.len*(0.6+Math.random()*0.9)*scale; s.wid=pr.wid*(0.6+Math.random()*0.8);
      const sh=0.65+Math.random()*0.6;
      s.r=Math.min(255,pr.rgb[0]*sh);s.g=Math.min(255,pr.rgb[1]*sh);s.b=Math.min(255,pr.rgb[2]*sh);
      s.shade=pr.shade; s.maxLife=s.life=D.shardLife*(0.7+Math.random()*0.6);
    }
    const dn=Math.max(1,Math.round(pr.dust*scale*rateMult));
    for(let i=0;i<dn;i++){
      const d=claim(this.dust,this.cur.du); const a=Math.random()*Math.PI*2;
      d.active=true; d.x=cx+(Math.random()-0.5)*w*0.7; d.y=cy+(Math.random()-0.5)*h*0.7;
      d.vx=Math.cos(a)*D.dustSpeed*(0.4+Math.random()*0.7); d.vy=Math.sin(a)*D.dustSpeed*0.6-D.dustRise;
      d.radius=Math.max(w,h)*0.28*(0.7+Math.random()*0.6); d.rot=Math.random()*Math.PI*2; d.spin=(Math.random()-0.5)*1.4;
      d.maxLife=d.life=D.dustLife*(0.75+Math.random()*0.5);
      // stash shade in spin-adjacent field via radius sign? use rot only; shade fixed per draw below
      (d as Smoke & {shade?:number}).shade=pr.shade;
    }
    const en=Math.round(pr.embers*scale*rateMult);
    for(let i=0;i<en;i++){
      const e=claim(this.embers,this.cur.em); const a=Math.random()*Math.PI*2; const sp=260*(0.5+Math.random());
      e.active=true;e.x=cx;e.y=cy;e.vx=Math.cos(a)*sp;e.vy=Math.sin(a)*sp;
      e.r=255;e.g=kind==='GLASS'?235:165;e.b=kind==='GLASS'?255:65;
      e.maxLife=e.life=0.32*(0.6+Math.random()*0.7);
    }
    const rn=Math.max(2,Math.round(D.rubbleCount*scale));
    for(let i=0;i<rn;i++){
      const r=claim(this.rubble,this.cur.ru);
      r.active=true;r.x=cx+(Math.random()-0.5)*w*0.9;r.y=cy+(Math.random()-0.5)*h*0.9;
      r.rot=Math.random()*Math.PI*2;r.len=pr.len*(0.7+Math.random());r.wid=pr.wid*(0.8+Math.random()*0.7);
      const sh=0.45+Math.random()*0.35;r.r=pr.rgb[0]*sh;r.g=pr.rgb[1]*sh;r.b=pr.rgb[2]*sh;
      r.maxLife=r.life=D.rubbleLife*(0.7+Math.random()*0.6);
    }
  }
  update(dt:number){
    const step=Math.max(0,Math.min(0.05,dt)); if(step<=0)return;
    for(const s of this.shards){
      if(!s.active)continue; if((s.life-=step)<=0){s.active=false;continue;}
      s.x+=s.vx*step;s.y+=s.vy*step;s.rot+=s.spin*step;
      if(s.z>0||s.vz>0){s.vz-=GRAVITY*step;s.z+=s.vz*step;
        if(s.z<=0){s.z=0; if(s.vz<-70){s.vz=-s.vz*0.32;s.vx*=0.55;s.vy*=0.55;s.spin*=0.5;}else s.vz=0;}}
      else{const fr=Math.pow(0.05,step);s.vx*=fr;s.vy*=fr;s.spin*=fr;}
    }
    for(const d of this.dust){if(!d.active)continue;if((d.life-=step)<=0){d.active=false;continue;}
      d.x+=d.vx*step;d.y+=d.vy*step;d.rot+=d.spin*step;const dr=Math.pow(0.22,step);d.vx*=dr;d.vy*=dr;}
    for(const e of this.embers){if(!e.active)continue;if((e.life-=step)<=0){e.active=false;continue;}
      e.x+=e.vx*step;e.y+=e.vy*step;const dr=Math.pow(0.02,step);e.vx*=dr;e.vy*=dr;}
    for(const r of this.rubble){if(r.active&&(r.life-=step)<=0)r.active=false;}
  }
  draw(v:JuiceView){
    const c=v.juiceCtx();const z=v.juiceZoom();c.save();
    // Lingering rubble on the floor.
    for(const r of this.rubble){if(!r.active||!v.isOnScreen(r.x,r.y,20))continue;
      const t=r.life/r.maxLife;const[sx,sy]=v.juiceToScreen(r.x,r.y);
      c.save();c.translate(sx,sy);c.rotate(r.rot);c.globalAlpha=Math.min(1,t*3)*0.8;
      c.fillStyle=`rgb(${r.r|0},${r.g|0},${r.b|0})`;
      c.beginPath();c.moveTo(-r.len*z/2,0);c.lineTo(0,-r.wid*z/2);c.lineTo(r.len*z/2,0);c.lineTo(r.len*z*0.2,r.wid*z/2);c.closePath();c.fill();c.restore();}
    // Dust cloud.
    for(const d of this.dust){if(!d.active||!v.isOnScreen(d.x,d.y,d.radius*2))continue;
      const t=1-d.life/d.maxLife;const[sx,sy]=v.juiceToScreen(d.x,d.y);
      drawSmokePuff(c,sx,sy,d.radius*z*(0.6+t*1.2),Math.min(1,t*6)*(1-t)*JUICE.destruction.dustAlpha,(d as Smoke&{shade?:number}).shade??90,d.rot);}
    c.globalAlpha=1;
    // Flying shards: shadow, jagged body, bright top edge.
    for(const s of this.shards){if(!s.active||!v.isOnScreen(s.x,s.y,16))continue;
      const t=s.life/s.maxLife;const[sx,sy]=v.juiceToScreen(s.x,s.y);const lift=s.z*z;
      c.globalAlpha=Math.min(1,t*2.5)*0.35;c.fillStyle='rgb(0,0,0)';
      c.beginPath();c.arc(sx+lift*0.25,sy+lift*0.25,Math.max(1,s.len*z*0.4),0,Math.PI*2);c.fill();
      c.save();c.translate(sx,sy-lift);c.rotate(s.rot);c.globalAlpha=Math.min(1,t*2.5);
      c.fillStyle=`rgb(${s.r|0},${s.g|0},${s.b|0})`;
      const L=s.len*z,W=s.wid*z;
      c.beginPath();c.moveTo(-L/2,0);c.lineTo(-L*0.15,-W/2);c.lineTo(L/2,-W*0.15);c.lineTo(L*0.25,W/2);c.lineTo(-L*0.3,W*0.35);c.closePath();c.fill();
      c.strokeStyle='rgba(255,255,255,0.35)';c.lineWidth=Math.max(1,z*0.8);
      c.beginPath();c.moveTo(-L/2,0);c.lineTo(-L*0.15,-W/2);c.lineTo(L/2,-W*0.15);c.stroke();c.restore();}
    // Embers / glass sparkle, additive.
    c.globalCompositeOperation='lighter';c.lineCap='round';
    for(const e of this.embers){if(!e.active)continue;const t=e.life/e.maxLife;const[sx,sy]=v.juiceToScreen(e.x,e.y);
      c.globalAlpha=t;c.strokeStyle=`rgb(${e.r},${e.g},${e.b})`;c.lineWidth=Math.max(1,1.8*z);
      c.beginPath();c.moveTo(sx-e.vx*0.02*z,sy-e.vy*0.02*z);c.lineTo(sx,sy);c.stroke();
      c.fillStyle='rgb(255,250,235)';c.beginPath();c.arc(sx,sy,Math.max(1,1.4*z*t),0,Math.PI*2);c.fill();}
    c.globalAlpha=1;c.globalCompositeOperation='source-over';c.lineCap='butt';c.restore();
  }
}
