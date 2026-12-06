// ============================================================
// THE PIT: ONSLAUGHT — SLICE 1 + 2 + 3 + 4 (expansion core)
// Pit arena layout (FACILITY-02 reading), the impassable Mouth, the trickle
// clock and the objective state machine (King of the Hill + Capture the Flag)
// + its floor / HUD draw. SLICE 3: the pup cage + a freed companion pup.
// The engine owns spawning, score, damage and notifications;
// this module owns WHAT the mode is. No per-frame allocation (one reused event).
// ============================================================

import { MaterialType } from './types';
import type { JuiceView } from './juice-fx';

export type ObjectiveId = 'A' | 'B' | 'C' | 'D';

export const ONSLAUGHT = {
  worldW: 3600,
  worldH: 2400,
  /** Central octagon Mouth — impassable pit (no damage in Slice 1). */
  mouth: { x: 1800, y: 1200, r: 260, blockR: 236 },
  /** Yellow X south of the Mouth (sketch reading). */
  playerSpawn: { x: 1800, y: 1660 },
  /** Diagonal spawns: Spawn 1 top-left, Spawn 2 bottom-right. */
  spawns: [
    // (280,620) moved: it sat 171 px from cage site A and on top of hill A.
    { x: 300, y: 190 }, { x: 640, y: 190 }, { x: 1500, y: 180 },
    { x: 3490, y: 2310 }, { x: 3490, y: 1560 }, { x: 2400, y: 2320 },
  ],
  spawnMinPlayerDist: 700,
  trickle: { startDelay: 6, baseInterval: 5.5, perWave: 0.35, minInterval: 1.8, aliveCap: 26 },
  /** SESSION 62 — patrol squads: spawn UNAWARE (no hunt) at posts away from the player and wander. PROPOSED. */
  patrol: {
    startDelay: 12, interval: 15, perWave: 0.5, minInterval: 8, squadMin: 2, squadMax: 3, cap: 9, aliveCap: 32, minPlayerDist: 750,
    posts: [
      { x: 2000, y: 560 }, { x: 800, y: 1000 }, { x: 2950, y: 1150 }, { x: 700, y: 1650 },
      { x: 2650, y: 650 }, { x: 2350, y: 2060 }, { x: 1050, y: 1700 },
    ],
  },
  /** SESSION 62 — spare hull pickup: 0.1% drop on a non-fodder kill (user number). Pickup radius/life PROPOSED.
   *  SESSION 75 — at least one per run: forced at guaranteeSec of Pit time if none dropped, and on boss-arena entry. */
  hullDrop: { chance: 0.001, pickupR: 46, life: 30, guaranteeSec: 150 },
  koth: {
    radius: 170,
    holdSeconds: 12,     // seconds inside the zone to capture
    timeLimit: 40,       // seconds after accepting before the challenge fails
    offerExpire: 25,     // an unaccepted offer lapses with no penalty
    gap: 6,              // breather between objectives
    decayPerSec: 0.5,    // hold progress lost per second while outside
    baseReward: 25000,
    rewardStep: 10000,   // + per objective already captured this run
    penalty: 15000,      // accepted + failed
  },
  /** SLICE 2 — Capture the Flag: flag stands in CTF Room C, run it HOME (playerSpawn). PROPOSED numbers. */
  ctf: {
    timeLimit: 45,  // seconds after pickup to reach HOME
    pickupR: 70,    // drive over the flag to grab it (= accept)
    homeR: 150,     // HOME ring at the yellow X
    share: 0.4,     // chance a queued objective is CTF (never two in a row)
  },
  /** Mouth gates: every 250k opens one damage phase (3 phases → 250k/500k/750k). Each phase strips 1/3 of Mouth HP, then it seals. */
  mouthUnlockScore: 250000,
  mouthPhases: 3,
  /** SLICE 5 — Mouth HP after unlock = BASTION_HP × this. PROPOSED. */
  mouthBastionFrac: 1.25,
  /** SLICE 3 — Pup cage. One site per run, off the route beside A/B/C (never D). PROPOSED numbers. */
  cage: {
    bastionFrac: 0.45, // cage HP = BASTION_HP × this (session 62: lowered from the 0.75 ratio on user direction; 0.45 = PROPOSED)
    radius: 46,
    clutterClear: 130,
    sites: [
      { id: 'A' as ObjectiveId, x: 300, y: 790 },   // west wall pocket, below Spawn 1
      { id: 'B' as ObjectiveId, x: 3220, y: 2090 },  // inside B's L-wall corner
      { id: 'C' as ObjectiveId, x: 3460, y: 130 },   // Room C far corner
    ],
  },
  /** SLICE 3 primaries + SLICE 4 kit (HP, downed/revive, petting, specials). Upgrades = later. PROPOSED numbers. */
  pup: {
    radius: 14,
    followDist: 74,
    speed: 470,
    leashSnap: 1100,
    LASER: { range: 640, interval: 1.6, damage: 140 },
    ROCKET: { range: 560, interval: 0.95, damage: 75, splash: 110, speed: 720 },
    MG: { range: 480, interval: 0.11, damage: 9, speed: 1150, spread: 0.08 },
    color: { LASER: '#5EE6FF', ROCKET: '#FF8A3D', MG: '#FFD24A' },
    hp: 600,
    contactDps: 40,        // per touching non-boss enemy
    revive: { radius: 90, hold: 3, decay: 1, hpFrac: 0.5 },
    pet: { range: 80, hold: 1, healFrac: 0.2, cooldown: 10 },
    firstSpecial: 6,       // seconds after reset before the first special can fire
    laserAura: { radius: 180, damage: 70, cooldown: 12 },
    link: { duration: 10, mult: 1.25, range: 240, cooldown: 24, sideDist: 52 },
    grenade: { count: 5, speed: 430, turn: 6, damage: 60, splash: 80, life: 2.4, seek: 420, cooldown: 12 },
  },
  objectives: [
    { id: 'A' as ObjectiveId, x: 690, y: 600 },   // Main Lane A, under the long L-wall (top-left)
    { id: 'B' as ObjectiveId, x: 2780, y: 1960 }, // in front of B's L-wall (bottom-right)
    { id: 'C' as ObjectiveId, x: 3000, y: 250 },  // CTF Room C (top-right)
    { id: 'D' as ObjectiveId, x: 480, y: 2120 },  // Main Lane D pocket (bottom-left)
  ],
  accent: '#FF3B3B',
  zoneHue: '255,196,64',
};

export interface PitWall { x: number; y: number; w: number; h: number; m: MaterialType }

const C = MaterialType.CONCRETE, W = MaterialType.WOOD, M = MaterialType.METAL, X = MaterialType.EXPLOSIVE;

/**
 * FACILITY-02 reading (portrait concept stretched onto the 3600×2400 landscape world, quadrants kept).
 * C = solid wall, M = low cover / container, W = crate, X = red danger crate (explodes).
 */
export const PIT_WALLS: PitWall[] = [
  // (1) Main Lane A — long L-wall: arm along the top, spine running down beside A
  { x: 520, y: 300, w: 700, h: 44, m: C }, { x: 1176, y: 344, w: 44, h: 660, m: C },
  // Top wall-side containers + low cover north of centre
  { x: 900, y: 24, w: 160, h: 86, m: M }, { x: 1080, y: 24, w: 140, h: 60, m: M },
  { x: 1480, y: 440, w: 60, h: 150, m: M },
  // Top container stack + danger crate
  { x: 2120, y: 110, w: 160, h: 150, m: M }, { x: 1960, y: 150, w: 72, h: 72, m: X },
  // (4) CTF Room C — west wall (north-west doorway above it), south wall with a low-cover window, return to the south-east doorway
  { x: 2520, y: 230, w: 44, h: 294, m: C },
  { x: 2520, y: 480, w: 380, h: 44, m: C }, { x: 2900, y: 490, w: 180, h: 24, m: M }, { x: 3080, y: 480, w: 344, h: 44, m: C },
  { x: 3380, y: 524, w: 44, h: 140, m: C },
  // Room C interior props from the concept: server racks on the west wall, console on the south wall
  { x: 2580, y: 270, w: 30, h: 150, m: M }, { x: 3120, y: 436, w: 120, h: 30, m: M },
  // (5) Cover cluster — stepped diagonal with crates at both ends
  { x: 2200, y: 800, w: 210, h: 56, m: C }, { x: 2380, y: 850, w: 210, h: 56, m: C }, { x: 2560, y: 900, w: 200, h: 56, m: C },
  { x: 2120, y: 720, w: 70, h: 70, m: W }, { x: 2690, y: 970, w: 70, h: 70, m: W },
  // East container + danger crate, mid-right container
  { x: 3140, y: 840, w: 240, h: 210, m: M }, { x: 3020, y: 1250, w: 80, h: 80, m: X },
  { x: 2530, y: 1500, w: 150, h: 130, m: M },
  // B approach low cover + crate
  { x: 2900, y: 1640, w: 380, h: 44, m: M }, { x: 3170, y: 1570, w: 110, h: 70, m: W },
  // B L-wall (east spine + south arm) with a corner crate
  { x: 3340, y: 1800, w: 44, h: 420, m: C }, { x: 2520, y: 2180, w: 864, h: 44, m: C },
  { x: 3250, y: 1880, w: 60, h: 60, m: W },
  // West container cluster + danger crate, wall-side containers
  { x: 150, y: 940, w: 200, h: 150, m: M }, { x: 220, y: 1110, w: 90, h: 70, m: W }, { x: 360, y: 1110, w: 80, h: 80, m: X },
  { x: 24, y: 420, w: 80, h: 180, m: M }, { x: 24, y: 1380, w: 80, h: 200, m: M },
  // Lower-left chevron cover (diagonal L) + crate
  { x: 1000, y: 1380, w: 180, h: 56, m: C }, { x: 1150, y: 1430, w: 180, h: 56, m: C }, { x: 1300, y: 1480, w: 150, h: 56, m: C },
  { x: 860, y: 1430, w: 160, h: 56, m: C }, { x: 1360, y: 1546, w: 80, h: 70, m: W },
  // Centre-south danger crate, bottom container + danger crate
  { x: 1500, y: 1760, w: 80, h: 80, m: X },
  { x: 1560, y: 2200, w: 200, h: 140, m: M }, { x: 1440, y: 2270, w: 80, h: 80, m: X },
  // (2) Main Lane D — L-wall (west doorway + south doorway) with a crate outside
  { x: 200, y: 1840, w: 750, h: 44, m: C },
  { x: 906, y: 1884, w: 44, h: 316, m: C },
  { x: 380, y: 1792, w: 240, h: 36, m: M }, // console bank on D's wall (concept), cover for the D approach
  { x: 980, y: 2040, w: 70, h: 90, m: W },
  // SESSION 62 — destructible dressing (crates / scrap barricades / danger crates). All breakable. PROPOSED.
  { x: 620, y: 1180, w: 70, h: 70, m: W }, { x: 700, y: 1250, w: 60, h: 60, m: W }, { x: 620, y: 1270, w: 56, h: 56, m: X }, // west yard pile
  { x: 930, y: 800, w: 64, h: 64, m: W }, { x: 1010, y: 850, w: 56, h: 56, m: X },                                             // under A's spine
  { x: 1700, y: 470, w: 140, h: 40, m: M }, { x: 1880, y: 420, w: 60, h: 60, m: W },                                          // north barricade
  { x: 2370, y: 330, w: 64, h: 64, m: X },                                                                                    // Room C approach
  { x: 3290, y: 1250, w: 70, h: 70, m: W }, { x: 3380, y: 1330, w: 60, h: 60, m: W },                                          // east yard
  { x: 2230, y: 1620, w: 60, h: 60, m: W },                                                                                   // south-east of the rim
  { x: 2050, y: 1950, w: 70, h: 70, m: M }, { x: 2140, y: 1990, w: 56, h: 56, m: X },                                          // south-east scrap
  { x: 1250, y: 2050, w: 70, h: 70, m: W }, { x: 1330, y: 2120, w: 56, h: 56, m: W },                                          // south-west crates
];

/** Dashed yellow floor lanes from the concept (world rects). Floor paint only — no collision. */
const FLOOR_LANES: ReadonlyArray<readonly [number, number, number, number]> = [
  [40, 820, 520, 790],     // west staging lane
  [990, 1900, 180, 470],   // strip beside D's wall
  [2600, 1740, 700, 400],  // B apron
];

type Phase = 'DORMANT' | 'GAP' | 'OFFERED' | 'ACTIVE';

export type ObjectiveKind = 'KOTH' | 'CTF';
export interface Mission { kind: ObjectiveKind; id: ObjectiveId }

export interface OnslaughtEvent {
  scoreDelta: number;
  text: string;
  color: string;
  sfx: '' | 'accept' | 'win' | 'fail' | 'offer';
}

interface Body { x: number; y: number; vx: number; vy: number; radius: number }
interface Foe { x: number; y: number; alive: boolean }

export type PupVariant = 'LASER' | 'ROCKET' | 'MG';
const PUP_VARIANTS: PupVariant[] = ['LASER', 'ROCKET', 'MG'];
export interface PupFoe { x: number; y: number; alive: boolean; radius: number }
/** Engine-side effects for the pup: damage funnel, splash VFX, fire SFX, notifications, pulse VFX. */
export interface PupHost<T extends PupFoe> {
  damage(f: T, dmg: number): void;
  boom(x: number, y: number, r: number): void;
  sfx(kind: PupVariant): void;
  note(text: string, color: string): void;
  pulse(x: number, y: number, r: number): void;
  /** Sweep 1 — true when cover stands between two points (pup won't target through it). */
  blocked?(x0: number, y0: number, x1: number, y1: number): boolean;
  /** Sweep 1 — true when a shot point is inside cover; applies `dmg` to destructible cover. */
  solid?(x: number, y: number, dmg: number, explosive: boolean): boolean;
}
interface PupShot { alive: boolean; rocket: boolean; homing: boolean; x: number; y: number; vx: number; vy: number; life: number; tx: number; ty: number }
const SHOT_POOL = 48;

const OCT = 8;
const OCT_OFF = Math.PI / 8;

function fmt(n: number): string {
  const s = Math.max(0, Math.floor(n)).toString();
  let out = '';
  for (let i = 0; i < s.length; i++) {
    if (i > 0 && (s.length - i) % 3 === 0) out += ',';
    out += s[i];
  }
  return out;
}

/** Spare-hull glyph: little tank hull silhouette with a plus. Screen space, centred on (x,y), half-size s. */
function drawHullGlyph(c: CanvasRenderingContext2D, x: number, y: number, s: number, col: string) {
  c.fillStyle = col;
  c.fillRect(x - s, y - s * 0.75, s * 2, s * 0.32);
  c.fillRect(x - s, y + s * 0.43, s * 2, s * 0.32);
  c.fillRect(x - s * 0.72, y - s * 0.5, s * 1.44, s);
  c.fillStyle = 'rgba(0,0,0,0.75)';
  c.fillRect(x - s * 0.1, y - s * 0.38, s * 0.2, s * 0.76);
  c.fillRect(x - s * 0.38, y - s * 0.1, s * 0.76, s * 0.2);
}

export class OnslaughtSystem {
  phase: Phase = 'DORMANT';
  timer = 0;
  hold = 0;
  contested = false;
  inside = false;
  captured = 0;
  failed = 0;
  queue: Mission[] = [];
  mouthUnlocked = false;
  /** Gated damage phases opened so far (0..ONSLAUGHT.mouthPhases). */
  mouthPhase = 0;
  private sealPending = false;
  /** SLICE 5 — Mouth HP (damageable once unlocked) + boss-arena phase (Pit layer goes dormant). */
  mouthHp = 1;
  mouthMaxHp = 1;
  bossPhase = false;
  private mouthFlash = 0;
  /** Living Mouth: teeth-clatter burst + shriek timers (seconds). */
  private chatterT = 0;
  private chatterNext = 3;
  private shriekT = 0;
  private shriekNext = 10;
  /** CTF: player holds the flag. */
  carrying = false;
  private px = 0;
  private py = 0;
  private trickleT = 0;
  private patrolT = 0;
  private patrolIds = new Set<number>();
  /** Spare-hull pickups on the floor (pooled). */
  private hulls = Array.from({ length: 4 }, () => ({ alive: false, x: 0, y: 0, t: 0 }));
  private lastM: Mission | null = null;
  private ev: OnslaughtEvent = { scoreDelta: 0, text: '', color: '', sfx: '' };

  // ---- SLICE 3: cage + pup ----
  cageSite = 0;
  cageHp = 1;
  cageMaxHp = 1;
  cageOpen = false;
  private cageFlash = 0;
  pupVariant: PupVariant = 'MG';
  pupX = 0;
  pupY = 0;
  private pupAngle = 0;
  private pupCd = 0;
  private pupStep = 0;
  private pupMoving = false;
  private pupShotN = 0;
  private beamT = 0;
  private beamX = 0;
  private beamY = 0;
  private shots: PupShot[] = Array.from({ length: SHOT_POOL }, () => ({ alive: false, rocket: false, homing: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, tx: 0, ty: 0 }));
  // ---- SLICE 4: pup kit ----
  pupHp = 1;
  pupMaxHp = 1;
  pupDown = false;
  reviveT = 0;
  linkT = 0;
  specialCd = 0;
  private petT = 0;
  private petCd = 0;
  private heartT = 0;
  private hurtT = 0;
  private auraT = 0;
  private plx = 0;
  private ply = 0;

  get cagePos() { return ONSLAUGHT.cage.sites[this.cageSite]; }
  get pupColor() { return ONSLAUGHT.pup.color[this.pupVariant]; }
  /** 0 intact · 1 dented · 2 broken bars · 3 failing. */
  get cageStage() {
    const f = this.cageHp / this.cageMaxHp;
    return f > 0.75 ? 0 : f > 0.5 ? 1 : f > 0.25 ? 2 : 3;
  }

  /** cageHp = BASTION_HP × ONSLAUGHT.cage.bastionFrac (engine supplies the value). */
  reset(cageHp = 6000, mouthHp = 10000) {
    this.mouthMaxHp = Math.max(1, mouthHp);
    this.mouthHp = this.mouthMaxHp;
    this.mouthFlash = 0;
    this.chatterT = 0; this.chatterNext = 3; this.shriekT = 0; this.shriekNext = 10;
    this.bossPhase = false;
    this.cageSite = Math.floor(Math.random() * ONSLAUGHT.cage.sites.length);
    this.cageMaxHp = Math.max(1, cageHp);
    this.cageHp = this.cageMaxHp;
    this.cageOpen = false;
    this.cageFlash = 0;
    this.pupVariant = PUP_VARIANTS[Math.floor(Math.random() * PUP_VARIANTS.length)];
    const s = this.cagePos;
    this.pupX = s.x; this.pupY = s.y;
    this.pupAngle = Math.PI / 2; this.pupCd = 0.5; this.pupStep = 0;
    this.pupMoving = false; this.pupShotN = 0; this.beamT = 0;
    this.pupMaxHp = ONSLAUGHT.pup.hp; this.pupHp = this.pupMaxHp; this.pupDown = false;
    this.reviveT = 0; this.petT = 0; this.petCd = 0; this.heartT = 0; this.hurtT = 0;
    this.auraT = 0; this.linkT = 0; this.specialCd = ONSLAUGHT.pup.firstSpecial;
    for (let i = 0; i < SHOT_POOL; i++) this.shots[i].alive = false;
    this.phase = 'DORMANT';
    this.timer = 0; this.hold = 0;
    this.contested = false; this.inside = false;
    this.captured = 0; this.failed = 0;
    this.queue.length = 0;
    this.lastM = null;
    this.carrying = false;
    this.mouthUnlocked = false;
    this.mouthPhase = 0;
    this.sealPending = false;
    this.trickleT = ONSLAUGHT.trickle.startDelay;
    this.patrolT = ONSLAUGHT.patrol.startDelay;
    this.patrolIds.clear();
    for (const h of this.hulls) h.alive = false;
    this.hullDropped = false;
    while (this.queue.length < 3) this.pushNext();
  }

  private pushNext() {
    const ids: ObjectiveId[] = ['A', 'B', 'C', 'D'];
    const prevM = this.queue.length ? this.queue[this.queue.length - 1] : this.lastM;
    const prev = prevM ? prevM.id : '';
    const prevCtf = !!prevM && prevM.kind === 'CTF';
    if (!prevCtf && prev !== 'C' && Math.random() < ONSLAUGHT.ctf.share) {
      this.queue.push({ kind: 'CTF', id: 'C' });
      return;
    }
    let pick: ObjectiveId = ids[Math.floor(Math.random() * 4)];
    for (let i = 0; i < 6 && pick === prev; i++) pick = ids[Math.floor(Math.random() * 4)];
    this.queue.push({ kind: 'KOTH', id: pick });
  }

  objective(id: ObjectiveId) {
    const o = ONSLAUGHT.objectives;
    for (let i = 0; i < o.length; i++) if (o[i].id === id) return o[i];
    return o[0];
  }

  get current() { return this.objective(this.queue[0].id); }

  reward(): number { return ONSLAUGHT.koth.baseReward + ONSLAUGHT.koth.rewardStep * this.captured; }

  /** Impassable Mouth: push the body out radially and kill inward velocity. */
  collideMouth(b: Body) {
    if (this.bossPhase) return;
    const m = ONSLAUGHT.mouth;
    const dx = b.x - m.x, dy = b.y - m.y;
    const min = m.blockR + (b.radius || 0);
    const d2 = dx * dx + dy * dy;
    if (d2 >= min * min) return;
    const d = Math.sqrt(d2) || 0.001;
    const nx = d2 > 0 ? dx / d : 0, ny = d2 > 0 ? dy / d : 1;
    b.x = m.x + nx * min;
    b.y = m.y + ny * min;
    const vn = b.vx * nx + b.vy * ny;
    if (vn < 0) { b.vx -= vn * nx; b.vy -= vn * ny; }
  }

  /** Living Mouth tick. 0 nothing · 1 teeth clatter starts · 2 shriek starts. Unlocked Mouth is angrier. */
  updateMouth(dt: number): 0 | 1 | 2 {
    if (this.bossPhase) return 0;
    if (this.chatterT > 0) this.chatterT -= dt;
    if (this.shriekT > 0) this.shriekT -= dt;
    const rage = this.mouthUnlocked ? 0.6 : 1;
    this.shriekNext -= dt;
    if (this.shriekNext <= 0) {
      this.shriekNext = (11 + Math.random() * 9) * rage;
      this.shriekT = 1.1; this.chatterT = Math.max(this.chatterT, 1.1);
      return 2;
    }
    this.chatterNext -= dt;
    if (this.chatterNext <= 0) {
      this.chatterNext = (3 + Math.random() * 4) * rage;
      this.chatterT = 0.75;
      return 1;
    }
    return 0;
  }

  /** Something just went down the throat: chatter + shriek on the next tick. */
  feedMouth() { this.shriekNext = Math.min(this.shriekNext, 0.05); }

  /** 0 miss/locked · 1 hit · 2 killed. Player rounds only (engine filters). */
  hitMouth(x: number, y: number, r: number, dmg: number): 0 | 1 | 2 {
    if (!this.mouthUnlocked || this.bossPhase || this.mouthHp <= 0) return 0;
    const m = ONSLAUGHT.mouth;
    const dx = x - m.x, dy = y - m.y;
    const R = m.r + r;
    if (dx * dx + dy * dy > R * R) return 0;
    this.mouthHp = Math.max(0, this.mouthHp - dmg);
    this.mouthFlash = 0.08;
    // Phase floor: this gate may only strip its third; hitting the floor seals the Mouth until the next gate.
    const floor = this.mouthMaxHp * Math.max(0, ONSLAUGHT.mouthPhases - this.mouthPhase) / ONSLAUGHT.mouthPhases;
    if (floor > 0 && this.mouthHp <= floor) {
      this.mouthHp = floor;
      this.mouthUnlocked = false;
      this.sealPending = true;
      return 1;
    }
    return this.mouthHp === 0 ? 2 : 1;
  }

  /** Score needed to open the next damage phase (Infinity once all phases are open). */
  get nextGateScore() {
    return this.mouthPhase >= ONSLAUGHT.mouthPhases ? Infinity : ONSLAUGHT.mouthUnlockScore * (this.mouthPhase + 1);
  }

  /** Opens the next gated phase. */
  openMouthPhase() { this.mouthPhase++; this.mouthUnlocked = true; this.shriekNext = Math.min(this.shriekNext, 0.05); }

  /** True once after a phase's third is stripped and the Mouth seals. */
  consumeSeal() { const s = this.sealPending; this.sealPending = false; return s; }

  /** 0 intact · 1 cracked · 2 split · 3 failing. */
  get mouthStage() {
    const f = this.mouthHp / this.mouthMaxHp;
    return f > 0.75 ? 0 : f > 0.5 ? 1 : f > 0.25 ? 2 : 3;
  }

  /** Closed cage is solid: push bodies out radially. */
  collideCage(b: Body) {
    if (this.cageOpen || this.bossPhase) return;
    const s = this.cagePos;
    const dx = b.x - s.x, dy = b.y - s.y;
    const min = ONSLAUGHT.cage.radius + (b.radius || 0);
    const d2 = dx * dx + dy * dy;
    if (d2 >= min * min) return;
    const d = Math.sqrt(d2) || 0.001;
    const nx = d2 > 0 ? dx / d : 0, ny = d2 > 0 ? dy / d : 1;
    b.x = s.x + nx * min;
    b.y = s.y + ny * min;
    const vn = b.vx * nx + b.vy * ny;
    if (vn < 0) { b.vx -= vn * nx; b.vy -= vn * ny; }
  }

  /** Player round vs cage. 0 = miss, 1 = hit, 2 = this hit broke it open (pup freed). */
  hitCage(x: number, y: number, r: number, dmg: number): 0 | 1 | 2 {
    if (this.cageOpen) return 0;
    const s = this.cagePos;
    const R = ONSLAUGHT.cage.radius + r;
    const dx = x - s.x, dy = y - s.y;
    if (dx * dx + dy * dy > R * R) return 0;
    this.cageHp -= Math.max(0, dmg);
    this.cageFlash = 0.08;
    if (this.cageHp > 0) return 1;
    this.cageHp = 0;
    this.cageOpen = true;
    this.pupX = s.x; this.pupY = s.y;
    this.pupCd = 0.6;
    return 2;
  }

  /** Player outgoing-damage multiplier from ROCKET Power Link (1 when inactive, downed or out of range). */
  get powerLinkMult(): number {
    if (this.linkT <= 0 || this.pupDown || !this.cageOpen) return 1;
    const L = ONSLAUGHT.pup.link;
    const dx = this.pupX - this.plx, dy = this.pupY - this.ply;
    return dx * dx + dy * dy <= L.range * L.range ? L.mult : 1;
  }

  /** SLICE 4 — damage the freed pup from a hit at (x,y,r). 0 miss · 1 hit · 2 downed by this hit. */
  hitPup(x: number, y: number, r: number, dmg: number): 0 | 1 | 2 {
    if (!this.cageOpen || this.pupDown || dmg <= 0) return 0;
    const rr = ONSLAUGHT.pup.radius + r;
    const dx = x - this.pupX, dy = y - this.pupY;
    if (dx * dx + dy * dy > rr * rr) return 0;
    this.pupHp -= dmg;
    this.hurtT = 0.1;
    if (this.pupHp > 0) return 1;
    this.pupHp = 0;
    this.pupDown = true;
    this.reviveT = 0; this.petT = 0; this.linkT = 0; this.beamT = 0;
    this.pupMoving = false;
    return 2;
  }

  /** HUD line for the pup. */
  pupStatus(): string {
    const V = this.pupVariant;
    if (!this.cageOpen) return `${V} PUP · CAGED NEAR ${this.cagePos.id} · ${Math.ceil((this.cageHp / this.cageMaxHp) * 100)}%`;
    if (this.pupDown) return this.reviveT > 0
      ? `${V} PUP · REVIVING ${Math.floor((this.reviveT / ONSLAUGHT.pup.revive.hold) * 100)}%`
      : `${V} PUP · DOWN · STAND CLOSE TO REVIVE`;
    const hp = Math.ceil((this.pupHp / this.pupMaxHp) * 100);
    let sp: string;
    if (V === 'ROCKET' && this.linkT > 0) sp = this.powerLinkMult > 1 ? `POWER LINK ${Math.ceil(this.linkT)}s` : 'LINK · TOO FAR';
    else {
      const name = V === 'LASER' ? 'HEAT DISCHARGE' : V === 'ROCKET' ? 'POWER LINK' : 'SMART GRENADES';
      sp = this.specialCd > 0 ? `${name} ${Math.ceil(this.specialCd)}s` : `${name} READY`;
    }
    return `${V} PUP · ${hp}% · ${sp}`;
  }

  /** Pup tick: paces in the cage, then follows, fires, takes specials, gets petted, goes down and revives. */
  updatePup<T extends PupFoe>(dt: number, px: number, py: number, pAngle: number, playerAlive: boolean, pet: boolean, foes: T[], host: PupHost<T>) {
    if (this.cageFlash > 0) this.cageFlash -= dt;
    if (this.beamT > 0) this.beamT -= dt;
    if (this.auraT > 0) this.auraT -= dt;
    if (this.hurtT > 0) this.hurtT -= dt;
    if (this.heartT > 0) this.heartT -= dt;
    this.plx = px; this.ply = py;
    this.pupStep += dt;
    if (!this.cageOpen) {
      const s = this.cagePos;
      this.pupAngle = Math.atan2(py - s.y, px - s.x);
      this.pupX = s.x + Math.cos(this.pupStep * 1.3) * 12;
      this.pupY = s.y + Math.sin(this.pupStep * 2.6) * 6;
      return;
    }
    const P = ONSLAUGHT.pup;
    const V = this.pupVariant;
    const pdx = px - this.pupX, pdy = py - this.pupY;
    const pd2 = pdx * pdx + pdy * pdy;

    if (this.pupDown) {
      // Revive: stand in the ring; progress decays outside.
      const RV = P.revive;
      if (playerAlive && pd2 <= RV.radius * RV.radius) this.reviveT += dt;
      else this.reviveT = Math.max(0, this.reviveT - RV.decay * dt);
      if (this.reviveT >= RV.hold) {
        this.pupDown = false;
        this.reviveT = 0;
        this.pupHp = this.pupMaxHp * RV.hpFrac;
        this.pupCd = 0.4;
        this.heartT = 1.2;
        host.note(`◆ ${V} PUP IS BACK UP`, this.pupColor);
        host.pulse(this.pupX, this.pupY, RV.radius);
      }
    } else {
      if (this.linkT > 0) this.linkT = Math.max(0, this.linkT - dt);
      if (this.petCd > 0) this.petCd -= dt;
      if (this.specialCd > 0) this.specialCd -= dt;

      // Pet: hold G beside it.
      const PT = P.pet;
      if (pet && playerAlive && this.petCd <= 0 && pd2 <= PT.range * PT.range) {
        this.petT += dt;
        if (this.petT >= PT.hold) {
          this.petT = 0;
          this.petCd = PT.cooldown;
          this.pupHp = Math.min(this.pupMaxHp, this.pupHp + this.pupMaxHp * PT.healFrac);
          this.heartT = 1.2;
          host.note(`♥ GOOD ${V} PUP`, '#FF7AB6');
        }
      } else this.petT = 0;

      // Follow: heel off the rear-left flank; during Power Link, ride beside the player.
      const linked = this.linkT > 0;
      const back = linked ? pAngle + Math.PI / 2 : pAngle + Math.PI * 0.78;
      const fd = linked ? P.link.sideDist : P.followDist;
      const tx = px + Math.cos(back) * fd, ty = py + Math.sin(back) * fd;
      const dx = tx - this.pupX, dy = ty - this.pupY;
      const d = Math.hypot(dx, dy);
      if (d > P.leashSnap) { this.pupX = tx; this.pupY = ty; }
      else if (d > 6) {
        const sp = P.speed * (linked ? 1.25 : 1) * (d > 260 ? 1.7 : d > 120 ? 1.15 : 0.7);
        const step = Math.min(d, sp * dt);
        this.pupX += (dx / d) * step; this.pupY += (dy / d) * step;
      }
      this.pupMoving = d > 14;

      // Target: nearest live foe in range.
      const range = P[V].range;
      let best: T | null = null; let bd = range * range;
      for (let i = 0; i < foes.length; i++) {
        const f = foes[i];
        if (!f.alive) continue;
        const fx = f.x - this.pupX, fy = f.y - this.pupY;
        const d2 = fx * fx + fy * fy;
        if (d2 < bd && !(host.blocked && host.blocked(this.pupX, this.pupY, f.x, f.y))) { bd = d2; best = f; }
      }
      if (best) this.pupAngle = Math.atan2(best.y - this.pupY, best.x - this.pupX);
      else if (this.pupMoving) this.pupAngle = Math.atan2(dy, dx);

      this.pupCd -= dt;
      if (best && playerAlive && this.pupCd <= 0) {
        const a = this.pupAngle;
        const mx = this.pupX + Math.cos(a) * P.radius, my = this.pupY + Math.sin(a) * P.radius;
        if (V === 'LASER') {
          this.pupCd = P.LASER.interval;
          host.damage(best, P.LASER.damage);
          this.beamT = 0.14; this.beamX = best.x; this.beamY = best.y;
          host.sfx('LASER');
        } else if (V === 'ROCKET') {
          this.pupCd = P.ROCKET.interval;
          const sh = this.freeShot();
          if (sh) {
            const dist = Math.sqrt(bd) || 1;
            sh.rocket = true; sh.homing = false; sh.x = mx; sh.y = my;
            sh.tx = best.x; sh.ty = best.y;
            sh.vx = ((best.x - mx) / dist) * P.ROCKET.speed; sh.vy = ((best.y - my) / dist) * P.ROCKET.speed;
            sh.life = dist / P.ROCKET.speed + 0.05;
          }
          host.sfx('ROCKET');
        } else {
          this.pupCd = P.MG.interval;
          const sh = this.freeShot();
          if (sh) {
            const sa = a + (Math.random() - 0.5) * 2 * P.MG.spread;
            sh.rocket = false; sh.homing = false; sh.x = mx; sh.y = my;
            sh.vx = Math.cos(sa) * P.MG.speed; sh.vy = Math.sin(sa) * P.MG.speed;
            sh.life = P.MG.range / P.MG.speed;
          }
          if ((this.pupShotN++ % 3) === 0) host.sfx('MG');
        }
      }

      // Variant special (auto cooldown — trigger is OPEN).
      if (playerAlive && this.specialCd <= 0) {
        if (V === 'LASER') {
          const A = P.laserAura;
          let any = false;
          for (let i = 0; i < foes.length; i++) {
            const f = foes[i];
            if (!f.alive) continue;
            const rr = A.radius + f.radius;
            const fx = f.x - this.pupX, fy = f.y - this.pupY;
            if (fx * fx + fy * fy <= rr * rr) { any = true; break; }
          }
          if (any) {
            for (let i = 0; i < foes.length; i++) {
              const f = foes[i];
              if (!f.alive) continue;
              const rr = A.radius + f.radius;
              const fx = f.x - this.pupX, fy = f.y - this.pupY;
              if (fx * fx + fy * fy <= rr * rr) host.damage(f, A.damage);
            }
            this.auraT = 0.45;
            this.specialCd = A.cooldown;
            host.pulse(this.pupX, this.pupY, A.radius);
            host.sfx('LASER');
          }
        } else if (V === 'ROCKET') {
          if (best && this.linkT <= 0) {
            this.linkT = P.link.duration;
            this.specialCd = P.link.duration + P.link.cooldown;
            host.note(`⚡ POWER LINK · +${Math.round((P.link.mult - 1) * 100)}% DAMAGE · STAY CLOSE`, this.pupColor);
          }
        } else if (best) {
          const G = P.grenade;
          for (let g = 0; g < G.count; g++) {
            const sh = this.freeShot();
            if (!sh) break;
            const sa = this.pupAngle + (g - (G.count - 1) / 2) * 0.42;
            sh.rocket = false; sh.homing = true;
            sh.x = this.pupX; sh.y = this.pupY;
            sh.vx = Math.cos(sa) * G.speed; sh.vy = Math.sin(sa) * G.speed;
            sh.life = G.life;
          }
          this.specialCd = G.cooldown;
          host.sfx('ROCKET');
        }
      }
    }

    // Shots (keep flying while the pup is down)
    const G = P.grenade;
    for (let i = 0; i < SHOT_POOL; i++) {
      const sh = this.shots[i];
      if (!sh.alive) continue;
      if (sh.homing) {
        // Smart grenade: steer toward the nearest foe in seek range.
        let tgt: T | null = null; let td = G.seek * G.seek;
        for (let k = 0; k < foes.length; k++) {
          const f = foes[k];
          if (!f.alive) continue;
          const fx = f.x - sh.x, fy = f.y - sh.y;
          const d2 = fx * fx + fy * fy;
          if (d2 < td) { td = d2; tgt = f; }
        }
        if (tgt) {
          const cur = Math.atan2(sh.vy, sh.vx);
          let diff = Math.atan2(tgt.y - sh.y, tgt.x - sh.x) - cur;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const na = cur + Math.max(-G.turn * dt, Math.min(G.turn * dt, diff));
          sh.vx = Math.cos(na) * G.speed; sh.vy = Math.sin(na) * G.speed;
        }
      }
      sh.x += sh.vx * dt; sh.y += sh.vy * dt;
      sh.life -= dt;
      // Cover stops pup rounds: MG chips it, rockets/grenades burst on the face.
      const heavy = sh.rocket || sh.homing;
      const wallDmg = heavy ? (sh.homing ? G.damage : P.ROCKET.damage) : P.MG.damage;
      const walled = !!host.solid && host.solid(sh.x, sh.y, wallDmg, heavy);
      if (walled && !heavy) { sh.alive = false; continue; }
      if (walled) sh.life = 0;
      let hit: T | null = null;
      for (let k = 0; k < foes.length; k++) {
        const f = foes[k];
        if (!f.alive) continue;
        const fx = f.x - sh.x, fy = f.y - sh.y;
        const rr = f.radius + (sh.rocket || sh.homing ? 6 : 3);
        if (fx * fx + fy * fy <= rr * rr) { hit = f; break; }
      }
      if (sh.rocket || sh.homing) {
        if (hit || sh.life <= 0) {
          sh.alive = false;
          const R = sh.homing ? G.splash : P.ROCKET.splash;
          const D = sh.homing ? G.damage : P.ROCKET.damage;
          for (let k = 0; k < foes.length; k++) {
            const f = foes[k];
            if (!f.alive) continue;
            const fd = Math.hypot(f.x - sh.x, f.y - sh.y);
            if (fd <= R + f.radius) host.damage(f, D * (1 - 0.5 * Math.min(1, fd / R)));
          }
          host.boom(sh.x, sh.y, R);
        }
      } else if (hit) {
        sh.alive = false;
        host.damage(hit, P.MG.damage);
      } else if (sh.life <= 0) sh.alive = false;
    }
  }

  private freeShot(): PupShot | null {
    for (let i = 0; i < SHOT_POOL; i++) {
      const sh = this.shots[i];
      if (!sh.alive) { sh.alive = true; return sh; }
    }
    return null;
  }

  /** Returns a spawn index to trickle from, or -1. */
  tickTrickle(dt: number, wave: number, alive: number): number {
    const t = ONSLAUGHT.trickle;
    this.trickleT -= dt;
    if (this.trickleT > 0) return -1;
    this.trickleT = Math.max(t.minInterval, t.baseInterval - t.perWave * Math.max(0, wave - 1));
    if (alive >= t.aliveCap) return -1;
    return Math.floor(Math.random() * ONSLAUGHT.spawns.length);
  }

  /** Patrol squad tick: returns a post index far from the player, or -1. `isAlive(id)` prunes dead patrol members. */
  tickPatrol(dt: number, wave: number, alive: number, px: number, py: number, isAlive: (id: number) => boolean): number {
    const P = ONSLAUGHT.patrol;
    this.patrolT -= dt;
    if (this.patrolT > 0) return -1;
    this.patrolT = Math.max(P.minInterval, P.interval - P.perWave * Math.max(0, wave - 1));
    this.patrolIds.forEach(id => { if (!isAlive(id)) this.patrolIds.delete(id); });
    if (alive >= P.aliveCap || this.patrolIds.size + P.squadMin > P.cap) return -1;
    const n = P.posts.length, start = Math.floor(Math.random() * n);
    for (let k = 0; k < n; k++) {
      const i = (start + k) % n, p = P.posts[i];
      if (Math.hypot(p.x - px, p.y - py) >= P.minPlayerDist) return i;
    }
    return -1;
  }
  get patrolSquadSize() {
    const P = ONSLAUGHT.patrol;
    return Math.min(P.cap - this.patrolIds.size, P.squadMin + Math.floor(Math.random() * (P.squadMax - P.squadMin + 1)));
  }
  addPatrol(id: number) { this.patrolIds.add(id); }
  isPatrol(id: number): boolean { return this.patrolIds.has(id); }

  /** Spare hull: roll the drop. Returns true when a pickup was placed. */
  rollHullDrop(x: number, y: number): boolean {
    if (this.bossPhase || Math.random() >= ONSLAUGHT.hullDrop.chance) return false;
    return this.placeHull(x, y);
  }
  /** SESSION 75 — guaranteed drop: ignores the chance and the boss phase. */
  forceHullDrop(x: number, y: number): boolean { return this.placeHull(x, y); }
  /** True once any spare hull pickup has dropped this run. */
  hullDropped = false;
  private placeHull(x: number, y: number): boolean {
    for (const h of this.hulls) if (!h.alive) { h.alive = true; h.x = x; h.y = y; h.t = ONSLAUGHT.hullDrop.life; this.hullDropped = true; return true; }
    return false;
  }
  /** Ages pickups; returns how many the player drove over this frame. */
  updateHulls(dt: number, px: number, py: number, pr: number, alive: boolean): number {
    let got = 0;
    const R = ONSLAUGHT.hullDrop.pickupR + pr;
    for (const h of this.hulls) {
      if (!h.alive) continue;
      h.t -= dt;
      if (h.t <= 0) { h.alive = false; continue; }
      if (alive && (h.x - px) ** 2 + (h.y - py) ** 2 <= R * R) { h.alive = false; got++; }
    }
    return got;
  }
  /** Floor pickups (screen space, HUD pass). */
  drawHulls(v: JuiceView, time: number) {
    const c = v.juiceCtx();
    const z = v.juiceZoom();
    for (const h of this.hulls) {
      if (!h.alive || !v.isOnScreen(h.x, h.y, 80)) continue;
      const [sx, sy] = v.juiceToScreen(h.x, h.y);
      const blink = h.t < 6 && Math.sin(time * 18) < 0;
      if (blink) continue;
      const bob = Math.sin(time * 3) * 4 * z;
      c.save();
      c.translate(sx, sy + bob);
      const pr = (0.5 + 0.5 * Math.sin(time * 4));
      c.beginPath(); c.arc(0, 0, (30 + 8 * pr) * z, 0, Math.PI * 2);
      c.strokeStyle = `rgba(124,255,138,${(0.35 + 0.3 * pr).toFixed(3)})`; c.lineWidth = Math.max(1.5, 3 * z); c.stroke();
      drawHullGlyph(c, 0, 0, 16 * z, '#7CFF8A');
      c.restore();
    }
  }
  /** HUD chip: spare hulls in reserve (shown in the Pit and the boss arena). */
  drawSpareHulls(v: JuiceView, time: number, n: number, flash: number) {
    const c = v.juiceCtx();
    const x = c.canvas.width - 28, y = 118;
    c.save();
    c.textAlign = 'right'; c.textBaseline = 'middle';
    c.font = '600 18px "Teko", "Impact", sans-serif';
    const col = n > 0 ? (flash > 0 ? '#FFFFFF' : '#7CFF8A') : 'rgba(255,255,255,0.35)';
    c.shadowColor = 'rgba(0,0,0,0.85)'; c.shadowBlur = 6;
    c.fillStyle = col;
    const label = n > 0 ? `SPARE HULL ×${n}` : 'NO SPARE HULL';
    c.fillText(label, x, y);
    const tw = c.measureText(label).width;
    c.shadowBlur = 0;
    const s = 9 * (1 + 0.25 * Math.max(0, flash));
    for (let i = 0; i < Math.max(1, Math.min(n, 4)); i++) {
      drawHullGlyph(c, x - tw - 16 - i * 22, y, s, n > 0 ? col : 'rgba(255,255,255,0.25)');
    }
    void time;
    c.restore();
  }

  /** Spawn point far from the player (falls back to the rolled one). */
  spawnPoint(idx: number, px: number, py: number) {
    const s = ONSLAUGHT.spawns;
    const minD = ONSLAUGHT.spawnMinPlayerDist;
    for (let k = 0; k < s.length; k++) {
      const p = s[(idx + k) % s.length];
      if (Math.hypot(p.x - px, p.y - py) >= minD) return { x: p.x + (Math.random() - 0.5) * 60, y: p.y + (Math.random() - 0.5) * 60 };
    }
    return { x: s[idx].x, y: s[idx].y };
  }

  /** Objective state machine (KotH + CTF). Objectives wake after the opening wave is cleared. */
  update(dt: number, px: number, py: number, playerAlive: boolean, wavesCleared: number, foes: Foe[]): OnslaughtEvent {
    const ev = this.ev;
    ev.scoreDelta = 0; ev.text = ''; ev.color = ''; ev.sfx = '';
    this.px = px; this.py = py;
    const K = ONSLAUGHT.koth;
    const F = ONSLAUGHT.ctf;
    const m = this.queue[0];
    const isCtf = m.kind === 'CTF';
    const o = this.current;
    const r2 = K.radius * K.radius;
    const dox = px - o.x, doy = py - o.y;
    this.inside = playerAlive && (dox * dox + doy * doy <= (isCtf ? F.pickupR * F.pickupR : r2));
    this.contested = false;
    if (!isCtf && (this.phase === 'ACTIVE' || this.phase === 'OFFERED')) {
      for (let i = 0; i < foes.length; i++) {
        const f = foes[i];
        if (!f.alive) continue;
        const dx = f.x - o.x, dy = f.y - o.y;
        if (dx * dx + dy * dy <= r2) { this.contested = true; break; }
      }
    }

    switch (this.phase) {
      case 'DORMANT':
        if (wavesCleared >= 1) { this.phase = 'GAP'; this.timer = 2; }
        break;
      case 'GAP':
        this.timer -= dt;
        if (this.timer <= 0) {
          this.phase = 'OFFERED'; this.timer = K.offerExpire; this.hold = 0;
          ev.text = isCtf
            ? `⚑ OBJECTIVE ${o.id} — CAPTURE THE FLAG · GRAB IT TO ACCEPT`
            : `◆ OBJECTIVE ${o.id} — HOLD THE HILL · ENTER TO ACCEPT`;
          ev.color = `rgb(${ONSLAUGHT.zoneHue})`; ev.sfx = 'offer';
        }
        break;
      case 'OFFERED':
        this.timer -= dt;
        if (this.inside) {
          this.phase = 'ACTIVE'; this.hold = 0;
          if (isCtf) {
            this.carrying = true; this.timer = F.timeLimit;
            ev.text = `⚑ FLAG ${o.id} TAKEN — RUN IT HOME · ${F.timeLimit}s · FAIL COSTS ${fmt(K.penalty)}`;
          } else {
            this.timer = K.timeLimit;
            ev.text = `▲ ${o.id} ACCEPTED — HOLD ${K.holdSeconds}s · FAIL COSTS ${fmt(K.penalty)}`;
          }
          ev.color = '#FFD24A'; ev.sfx = 'accept';
        } else if (this.timer <= 0) {
          ev.text = `${o.id} LAPSED — NO PENALTY`; ev.color = 'rgba(255,255,255,0.6)';
          this.advance();
        }
        break;
      case 'ACTIVE':
        this.timer -= dt;
        if (isCtf) {
          const h = ONSLAUGHT.playerSpawn;
          const dhx = px - h.x, dhy = py - h.y;
          if (playerAlive && dhx * dhx + dhy * dhy <= F.homeR * F.homeR) {
            const pts = this.reward();
            this.captured++;
            ev.scoreDelta = pts; ev.text = `✔ FLAG ${o.id} CAPTURED  +${fmt(pts)}`; ev.color = '#7CFF8A'; ev.sfx = 'win';
            this.advance();
          } else if (this.timer <= 0) {
            this.failed++;
            ev.scoreDelta = -K.penalty; ev.text = `✖ FLAG ${o.id} LOST  −${fmt(K.penalty)}`; ev.color = ONSLAUGHT.accent; ev.sfx = 'fail';
            this.advance();
          }
          break;
        }
        if (this.inside && !this.contested) this.hold += dt;
        else if (!this.inside) this.hold = Math.max(0, this.hold - K.decayPerSec * dt);
        if (this.hold >= K.holdSeconds) {
          const pts = this.reward();
          this.captured++;
          ev.scoreDelta = pts; ev.text = `✔ HILL ${o.id} TAKEN  +${fmt(pts)}`; ev.color = '#7CFF8A'; ev.sfx = 'win';
          this.advance();
        } else if (this.timer <= 0) {
          this.failed++;
          ev.scoreDelta = -K.penalty; ev.text = `✖ HILL ${o.id} LOST  −${fmt(K.penalty)}`; ev.color = ONSLAUGHT.accent; ev.sfx = 'fail';
          this.advance();
        }
        break;
    }
    return ev;
  }

  private advance() {
    this.lastM = this.queue.shift() as Mission;
    this.pushNext();
    this.phase = 'GAP';
    this.timer = ONSLAUGHT.koth.gap;
    this.hold = 0;
    this.carrying = false;
  }

  // ---------------- DRAW ----------------

  drawFloor(v: JuiceView, time: number) {
    if (this.bossPhase) return;
    if (this.mouthFlash > 0) this.mouthFlash -= 1 / 60;
    const c = v.juiceCtx();
    const z = v.juiceZoom();
    const m = ONSLAUGHT.mouth;
    // FACILITY-02 floor paint: dashed yellow lanes, perimeter hazard line, wall lights
    {
      const W = ONSLAUGHT.worldW, H = ONSLAUGHT.worldH;
      c.save();
      c.setLineDash([16 * z, 12 * z]);
      c.lineWidth = Math.max(1, 4 * z);
      c.strokeStyle = 'rgba(255,196,64,0.22)';
      for (const L of FLOOR_LANES) {
        if (!v.isOnScreen(L[0] + L[2] / 2, L[1] + L[3] / 2, Math.max(L[2], L[3]))) continue;
        const [ax, ay] = v.juiceToScreen(L[0], L[1]);
        c.strokeRect(ax, ay, L[2] * z, L[3] * z);
      }
      const [px0, py0] = v.juiceToScreen(60, 60);
      c.strokeStyle = 'rgba(255,196,64,0.3)';
      c.strokeRect(px0, py0, (W - 120) * z, (H - 120) * z);
      c.setLineDash([]);
      for (let i = 0; i < 20; i++) {
        let lx: number, ly: number;
        if (i < 6) { lx = 300 + i * 600; ly = 14; }
        else if (i < 12) { lx = 300 + (i - 6) * 600; ly = H - 14; }
        else if (i < 16) { lx = 14; ly = 300 + (i - 12) * 600; }
        else { lx = W - 14; ly = 300 + (i - 16) * 600; }
        if (!v.isOnScreen(lx, ly, 60)) continue;
        const [qx, qy] = v.juiceToScreen(lx, ly);
        c.fillStyle = 'rgba(220,235,255,0.09)';
        c.beginPath(); c.arc(qx, qy, 46 * z, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#dfe9f5';
        if (i < 12) c.fillRect(qx - 14 * z, qy - 3 * z, 28 * z, 6 * z);
        else c.fillRect(qx - 3 * z, qy - 14 * z, 6 * z, 28 * z);
      }
      c.restore();
    }
    if (v.isOnScreen(m.x, m.y, m.r + 40)) {
      const [sx, sy] = v.juiceToScreen(m.x, m.y);
      const R = m.r * z;
      c.save();
      // Throat
      c.beginPath();
      for (let i = 0; i < OCT; i++) {
        const a = OCT_OFF + (i / OCT) * Math.PI * 2;
        const x = sx + Math.cos(a) * R, y = sy + Math.sin(a) * R;
        if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.closePath();
      const g = c.createRadialGradient(sx, sy, R * 0.1, sx, sy, R);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.65, 'rgba(18,4,6,0.98)');
      g.addColorStop(1, 'rgba(70,10,14,0.95)');
      c.fillStyle = g;
      c.fill();
      // Red hatch on the rim band
      c.save();
      c.clip();
      c.strokeStyle = 'rgba(255,59,59,0.22)';
      c.lineWidth = Math.max(1, 3 * z);
      const step = 26 * z;
      for (let k = -R * 2; k < R * 2; k += step) {
        c.beginPath(); c.moveTo(sx + k - R, sy - R); c.lineTo(sx + k + R, sy + R); c.stroke();
      }
      c.beginPath(); c.arc(sx, sy, R * 0.72, 0, Math.PI * 2);
      c.fillStyle = 'rgba(0,0,0,0.92)'; c.fill();
      c.restore();
      // LIVING MOUTH — breathing gum ring, pulsing veins, a glowing gullet that flares on a shriek.
      const shriek = Math.max(0, this.shriekT) / 1.1;            // 1 → 0 across the scream
      const chat = this.chatterT > 0 ? Math.sin(time * 46) : 0;  // rapid jaw snap
      const breathe = 1 + Math.sin(time * 1.6) * 0.05 + shriek * 0.12;
      const gR = R * 0.74 * (1 + Math.sin(time * 1.6) * 0.02);
      const gum = c.createRadialGradient(sx, sy, gR * 0.78, sx, sy, gR * 1.06);
      gum.addColorStop(0, 'rgba(90,10,22,0)');
      gum.addColorStop(0.55, `rgba(150,28,44,${(0.85 + 0.15 * shriek).toFixed(3)})`);
      gum.addColorStop(1, 'rgba(60,6,14,0.9)');
      c.fillStyle = gum;
      c.beginPath(); c.arc(sx, sy, gR * 1.06, 0, Math.PI * 2); c.arc(sx, sy, gR * 0.78, 0, Math.PI * 2, true); c.fill();
      c.strokeStyle = `rgba(255,70,90,${(0.25 + 0.2 * Math.sin(time * 3.2) + 0.4 * shriek).toFixed(3)})`;
      c.lineWidth = Math.max(1, 1.6 * z);
      for (let k = 0; k < 10; k++) {
        const a = k * 0.6283 + Math.sin(time * 0.4 + k) * 0.08;
        c.beginPath();
        c.moveTo(sx + Math.cos(a) * gR * 1.04, sy + Math.sin(a) * gR * 1.04);
        c.quadraticCurveTo(sx + Math.cos(a + 0.1) * gR * 0.95, sy + Math.sin(a + 0.1) * gR * 0.95,
          sx + Math.cos(a - 0.04) * gR * 0.82, sy + Math.sin(a - 0.04) * gR * 0.82);
        c.stroke();
      }
      const core = 0.35 + 0.15 * Math.sin(time * 2.4) + 0.5 * shriek;
      const gl = c.createRadialGradient(sx, sy, 0, sx, sy, R * 0.55);
      gl.addColorStop(0, `rgba(255,90,40,${(core * 0.75).toFixed(3)})`);
      gl.addColorStop(0.5, `rgba(160,20,20,${(core * 0.35).toFixed(3)})`);
      gl.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = gl;
      c.beginPath(); c.arc(sx, sy, R * 0.55, 0, Math.PI * 2); c.fill();
      // Teeth ring pointing inward — two jaws counter-chatter; a shriek splays them wide open.
      const teeth = 24;
      for (let i = 0; i < teeth; i++) {
        const jaw = i % 2 === 0 ? 1 : -1;
        const a = (i / teeth) * Math.PI * 2 + time * 0.05 + jaw * chat * 0.035;
        const snap = chat * jaw * 0.07 - shriek * 0.16;           // + bite in, − splay out
        const r0 = R * 0.74, r1 = R * (0.5 + (i % 2) * 0.08 - snap) * breathe;
        const w = (Math.PI * 2 / teeth) * 0.38;
        c.fillStyle = this.chatterT > 0 && (i + Math.floor(time * 20)) % 5 === 0 ? '#fff4e0' : '#d9cdb8';
        c.beginPath();
        c.moveTo(sx + Math.cos(a - w) * r0, sy + Math.sin(a - w) * r0);
        c.lineTo(sx + Math.cos(a) * r1, sy + Math.sin(a) * r1);
        c.lineTo(sx + Math.cos(a + w) * r0, sy + Math.sin(a + w) * r0);
        c.closePath(); c.fill();
        c.strokeStyle = 'rgba(60,30,20,0.55)';
        c.lineWidth = Math.max(0.8, 1.2 * z);
        c.stroke();
      }
      // Shriek shockwave rings
      if (shriek > 0) {
        for (let k = 0; k < 3; k++) {
          const ph = ((1 - shriek) * 1.6 + k * 0.33) % 1;
          c.strokeStyle = `rgba(255,80,80,${(0.55 * (1 - ph) * shriek).toFixed(3)})`;
          c.lineWidth = Math.max(1, 5 * z * (1 - ph));
          c.beginPath(); c.arc(sx, sy, R * (1.05 + ph * 1.4), 0, Math.PI * 2); c.stroke();
        }
      }
      // Double border
      for (let b = 0; b < 2; b++) {
        const rr = R * (b === 0 ? 1 : 0.92);
        c.beginPath();
        for (let i = 0; i < OCT; i++) {
          const a = OCT_OFF + (i / OCT) * Math.PI * 2;
          const x = sx + Math.cos(a) * rr, y = sy + Math.sin(a) * rr;
          if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
        }
        c.closePath();
        c.strokeStyle = b === 0 ? (this.mouthUnlocked ? `rgba(255,59,59,${(0.7 + 0.3 * Math.sin(time * 6)).toFixed(3)})` : 'rgba(140,140,150,0.85)') : 'rgba(255,59,59,0.55)';
        c.lineWidth = Math.max(1.5, (b === 0 ? 6 : 2.5) * z);
        c.stroke();
      }
      // SLICE 5 — progressive cracks across the rim + hit flash
      if (this.mouthUnlocked) {
        const st = this.mouthStage;
        c.strokeStyle = this.mouthFlash > 0 ? '#FFFFFF' : 'rgba(255,170,90,0.85)';
        c.lineWidth = Math.max(1.5, 3.5 * z);
        for (let k = 0; k < st * 4; k++) {
          const a = k * 2.399 + 0.3;
          const r0 = R * 0.78, r1 = R * (1.02 + 0.04 * (k % 3));
          const bend = 0.12 * ((k % 2) * 2 - 1);
          c.beginPath();
          c.moveTo(sx + Math.cos(a) * r0, sy + Math.sin(a) * r0);
          c.lineTo(sx + Math.cos(a + bend) * (r0 + r1) / 2, sy + Math.sin(a + bend) * (r0 + r1) / 2);
          c.lineTo(sx + Math.cos(a) * r1, sy + Math.sin(a) * r1);
          c.stroke();
        }
      }
      c.restore();
    }

    // SLICE 3 — pup cage (pup paces inside until the cage breaks; wreck stays as a floor mark)
    {
      const s = this.cagePos;
      const CR = ONSLAUGHT.cage.radius;
      if (v.isOnScreen(s.x, s.y, CR + 40)) {
        const [sx, sy] = v.juiceToScreen(s.x, s.y);
        if (!this.cageOpen) {
          this.drawCageBase(c, sx, sy, z, time);
          const [qx, qy] = v.juiceToScreen(this.pupX, this.pupY);
          this.drawPup(c, qx, qy, z * 0.9, this.pupAngle, time, true);
        }
        this.drawCage(c, sx, sy, z, time);
      }
    }

    // Objective zones
    const K = ONSLAUGHT.koth;
    const F = ONSLAUGHT.ctf;
    const curM = this.queue[0];
    const cur = curM.id;
    const liveCtf = curM.kind === 'CTF' && (this.phase === 'OFFERED' || this.phase === 'ACTIVE');
    for (const o of ONSLAUGHT.objectives) {
      if (!v.isOnScreen(o.x, o.y, K.radius + 30)) continue;
      const [sx, sy] = v.juiceToScreen(o.x, o.y);
      const R = K.radius * z;
      const live = o.id === cur && curM.kind === 'KOTH' && (this.phase === 'OFFERED' || this.phase === 'ACTIVE');
      const flagHere = liveCtf && o.id === cur;
      c.save();
      c.beginPath(); c.arc(sx, sy, R, 0, Math.PI * 2);
      if (live) {
        const pulse = 0.12 + 0.08 * Math.sin(time * (this.phase === 'ACTIVE' ? 7 : 3));
        c.fillStyle = this.contested ? `rgba(255,59,59,${pulse.toFixed(3)})` : `rgba(${ONSLAUGHT.zoneHue},${pulse.toFixed(3)})`;
        c.fill();
        c.setLineDash([14 * z, 10 * z]);
        c.lineDashOffset = -time * 40 * z;
        c.strokeStyle = this.contested ? 'rgba(255,59,59,0.9)' : `rgba(${ONSLAUGHT.zoneHue},0.9)`;
        c.lineWidth = Math.max(1.5, 3 * z);
        c.stroke();
        c.setLineDash([]);
        if (this.phase === 'ACTIVE') {
          c.beginPath();
          c.arc(sx, sy, R + 8 * z, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, this.hold / K.holdSeconds));
          c.strokeStyle = '#7CFF8A'; c.lineWidth = Math.max(2, 6 * z); c.stroke();
        }
      } else {
        c.strokeStyle = flagHere ? 'rgba(255,59,59,0.5)' : 'rgba(200,200,210,0.18)';
        c.lineWidth = Math.max(1, 2 * z);
        c.stroke();
      }
      c.fillStyle = live ? `rgb(${ONSLAUGHT.zoneHue})` : 'rgba(220,220,230,0.28)';
      c.font = `600 ${Math.round(Math.max(18, 64 * z))}px "Teko", "Impact", sans-serif`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(o.id, sx, sy);
      // Flag on its stand, waiting to be grabbed
      if (flagHere && !this.carrying) {
        c.beginPath(); c.arc(sx, sy, F.pickupR * z, 0, Math.PI * 2);
        c.fillStyle = `rgba(255,59,59,${(0.14 + 0.08 * Math.sin(time * 4)).toFixed(3)})`; c.fill();
        this.drawFlag(c, sx, sy, z * 1.4, time);
      }
      c.restore();
    }

    // HOME zone (yellow X) — live while a CTF challenge is offered or carried
    if (liveCtf) {
      const h = ONSLAUGHT.playerSpawn;
      if (v.isOnScreen(h.x, h.y, F.homeR + 30)) {
        const [sx, sy] = v.juiceToScreen(h.x, h.y);
        const R = F.homeR * z;
        const hot = this.carrying;
        c.save();
        c.beginPath(); c.arc(sx, sy, R, 0, Math.PI * 2);
        c.fillStyle = hot ? `rgba(124,255,138,${(0.1 + 0.08 * Math.sin(time * 7)).toFixed(3)})` : 'rgba(255,210,74,0.06)';
        c.fill();
        c.setLineDash([12 * z, 9 * z]);
        c.lineDashOffset = time * 30 * z;
        c.strokeStyle = hot ? 'rgba(124,255,138,0.9)' : 'rgba(255,210,74,0.45)';
        c.lineWidth = Math.max(1.5, 3 * z);
        c.stroke();
        c.setLineDash([]);
        c.strokeStyle = hot ? '#7CFF8A' : 'rgba(255,210,74,0.7)';
        c.lineWidth = Math.max(2, 5 * z);
        const k = 26 * z;
        c.beginPath(); c.moveTo(sx - k, sy - k); c.lineTo(sx + k, sy + k); c.moveTo(sx + k, sy - k); c.lineTo(sx - k, sy + k); c.stroke();
        c.fillStyle = hot ? '#7CFF8A' : 'rgba(255,210,74,0.7)';
        c.font = `600 ${Math.round(Math.max(14, 30 * z))}px "Teko", "Impact", sans-serif`;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('HOME', sx, sy + R * 0.62);
        c.restore();
      }
    }
  }

  drawHud(v: JuiceView, time: number, score: number) {
    const c = v.juiceCtx();
    const cw = c.canvas.width, ch = c.canvas.height;
    const K = ONSLAUGHT.koth;
    const x = cw - 28;
    let y = 150;

    // Carried flag rides the tank (screen space, above the hull)
    if (this.carrying) {
      const [fx, fy] = v.juiceToScreen(this.px, this.py);
      this.drawFlag(c, fx + 10, fy - 18, v.juiceZoom(), time);
    }
    // SLICE 3 — freed pup, its shots and laser beam (screen space, same pass as the flag)
    if (this.cageOpen) this.drawPupWorld(v, time);
    if (this.bossPhase) return;

    c.save();
    c.textAlign = 'right'; c.textBaseline = 'alphabetic';
    c.shadowColor = 'rgba(0,0,0,0.85)'; c.shadowBlur = 6;
    c.font = '600 16px "Teko", "Impact", sans-serif';
    c.fillStyle = 'rgba(255,255,255,0.55)';
    c.fillText('THE PIT · ONSLAUGHT', x, y);
    y += 30;
    c.font = '600 32px "Teko", "Impact", sans-serif';
    c.fillStyle = '#FFFFFF';
    c.fillText(fmt(score), x, y);
    y += 22;
    // Mouth gate
    const P = ONSLAUGHT.mouthPhases, G = ONSLAUGHT.mouthUnlockScore;
    const gate = Math.min(this.mouthPhase, P - 1) * G;
    const frac = Math.max(0, Math.min(1, (score - gate) / G));
    c.font = '600 16px "Teko", "Impact", sans-serif';
    if (this.mouthUnlocked) {
      c.fillStyle = `rgba(255,59,59,${(0.75 + 0.25 * Math.sin(time * 6)).toFixed(3)})`;
      c.fillText(`THE MOUTH · PHASE ${this.mouthPhase}/${P} · ${Math.ceil(100 * this.mouthHp / this.mouthMaxHp)}% · SHOOT IT`, x, y);
    } else {
      c.fillStyle = 'rgba(255,255,255,0.45)';
      c.fillText(`THE MOUTH · SEALED · GATE ${this.mouthPhase + 1}/${P} · ${fmt(this.nextGateScore)}`, x, y);
    }
    y += 8;
    c.shadowBlur = 0;
    c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(x - 200, y, 200, 4);
    c.fillStyle = this.mouthUnlocked ? ONSLAUGHT.accent : 'rgba(255,255,255,0.6)';
    c.fillRect(x - 200, y, 200 * (this.mouthUnlocked ? this.mouthHp / this.mouthMaxHp : frac), 4);
    y += 34;
    c.shadowBlur = 6;

    // Mission track
    const cur = this.queue[0];
    const lbl = this.label(cur);
    const t = Math.max(0, this.timer).toFixed(0);
    let line: string; let col: string;
    switch (this.phase) {
      case 'DORMANT': line = 'MISSION TRACK · CLEAR THE OPENING WAVE'; col = 'rgba(255,255,255,0.6)'; break;
      case 'GAP': line = `NEXT ▸ ${lbl} IN ${t}s`; col = 'rgba(255,255,255,0.75)'; break;
      case 'OFFERED':
        line = cur.kind === 'CTF' ? `NOW ▸ ${lbl} · GRAB IT TO ACCEPT · ${t}s` : `NOW ▸ ${lbl} · ENTER TO ACCEPT · ${t}s`;
        col = `rgb(${ONSLAUGHT.zoneHue})`; break;
      default:
        if (cur.kind === 'CTF') { line = `▲ FLAG ${cur.id} ▸ RUN IT HOME · ${t}s`; col = '#7CFF8A'; }
        else {
          line = this.contested
            ? `▲ ${lbl} · CONTESTED · ${t}s`
            : `▲ ${lbl} · ${this.hold.toFixed(1)}/${K.holdSeconds}s · ${t}s`;
          col = this.contested ? ONSLAUGHT.accent : '#7CFF8A';
        }
    }
    c.font = '600 22px "Teko", "Impact", sans-serif';
    c.fillStyle = col;
    c.fillText(line, x, y);
    y += 22;
    c.font = '600 16px "Teko", "Impact", sans-serif';
    c.fillStyle = 'rgba(255,255,255,0.45)';
    c.fillText(`THEN ▸ ${this.label(this.queue[1])} · ${this.label(this.queue[2])}`, x, y);
    y += 20;
    c.fillText(`TAKEN ${this.captured} · LOST ${this.failed} · REWARD +${fmt(this.reward())}`, x, y);
    y += 26;
    // SLICE 3/4 — pup status
    c.font = '600 20px "Teko", "Impact", sans-serif';
    c.fillStyle = this.pupDown ? '#FFFFFF' : this.pupColor;
    c.fillText(this.pupStatus(), x, y);
    c.restore();

    if (!this.cageOpen) {
      const s = this.cagePos;
      if (!v.isOnScreen(s.x, s.y, 0)) this.edgeArrow(c, v, s.x, s.y, 'PUP', this.pupColor);
    } else if (this.pupDown && !v.isOnScreen(this.pupX, this.pupY, 0)) {
      this.edgeArrow(c, v, this.pupX, this.pupY, 'PUP DOWN', '#FFFFFF');
    }

    // Edge arrow to the live target when it is off-screen (CTF: flag, then HOME)
    if (this.phase === 'OFFERED' || this.phase === 'ACTIVE') {
      const goHome = this.carrying;
      const o = goHome ? ONSLAUGHT.playerSpawn : this.current;
      const tag = goHome ? 'HOME' : (cur.kind === 'CTF' ? `⚑${cur.id}` : cur.id);
      if (!v.isOnScreen(o.x, o.y, 0)) {
        this.edgeArrow(c, v, o.x, o.y, tag, this.phase === 'ACTIVE' ? '#7CFF8A' : `rgb(${ONSLAUGHT.zoneHue})`);
      }
    }
  }

  /** Screen-edge pointer toward an off-screen world point. */
  private edgeArrow(c: CanvasRenderingContext2D, v: JuiceView, wx: number, wy: number, tag: string, col: string) {
    const cw = c.canvas.width, ch = c.canvas.height;
    const [tx, ty] = v.juiceToScreen(wx, wy);
    const cx = cw / 2, cy = ch / 2;
    const a = Math.atan2(ty - cy, tx - cx);
    const pad = 54;
    const ex = Math.max(pad, Math.min(cw - pad, cx + Math.cos(a) * cw));
    const ey = Math.max(pad, Math.min(ch - pad, cy + Math.sin(a) * ch));
    c.save();
    c.translate(ex, ey); c.rotate(a);
    c.fillStyle = col;
    c.beginPath(); c.moveTo(18, 0); c.lineTo(-10, -12); c.lineTo(-4, 0); c.lineTo(-10, 12); c.closePath(); c.fill();
    c.rotate(-a);
    c.font = '600 20px "Teko", "Impact", sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(tag, -Math.cos(a) * 30, -Math.sin(a) * 30);
    c.restore();
  }

  /** Yellow/black diagonal hazard stripes in a square ring (outer half-size P, band width bw). */
  private hazardBand(c: CanvasRenderingContext2D, sx: number, sy: number, P: number, bw: number, z: number, alpha: number) {
    c.save();
    c.beginPath();
    c.rect(sx - P, sy - P, P * 2, P * 2);
    c.rect(sx - P + bw, sy - P + bw, (P - bw) * 2, (P - bw) * 2);
    c.clip('evenodd');
    c.globalAlpha = alpha;
    c.fillStyle = '#141416';
    c.fillRect(sx - P, sy - P, P * 2, P * 2);
    c.strokeStyle = '#FFC440';
    c.lineWidth = Math.max(1, 4 * z);
    const step = Math.max(4, 11 * z);
    c.beginPath();
    for (let k = -P * 2; k < P * 2; k += step) { c.moveTo(sx + k - P, sy + P); c.lineTo(sx + k + P, sy - P); }
    c.stroke();
    c.restore();
  }

  /** Cage floor layer (drawn UNDER the pup): shadow, riveted hazard plinth, cell grate, variant under-glow. */
  private drawCageBase(c: CanvasRenderingContext2D, sx: number, sy: number, z: number, time: number) {
    const h = ONSLAUGHT.cage.radius * z * 0.86;
    const P = h * 1.24;
    c.save();
    c.fillStyle = 'rgba(0,0,0,0.42)';
    c.fillRect(sx - P + 6 * z, sy - P + 8 * z, P * 2, P * 2);
    c.fillStyle = '#26262b';
    c.fillRect(sx - P, sy - P, P * 2, P * 2);
    this.hazardBand(c, sx, sy, P, Math.max(2, 7 * z), z, 0.9);
    // Rivets on the band's mid-edges
    c.fillStyle = '#8a8890';
    const ri = P - 3.5 * z, rs = Math.max(1, 2.4 * z);
    c.fillRect(sx - rs / 2, sy - ri - rs / 2, rs, rs); c.fillRect(sx - rs / 2, sy + ri - rs / 2, rs, rs);
    c.fillRect(sx - ri - rs / 2, sy - rs / 2, rs, rs); c.fillRect(sx + ri - rs / 2, sy - rs / 2, rs, rs);
    // Cell grate
    c.fillStyle = '#111114';
    c.fillRect(sx - h, sy - h, h * 2, h * 2);
    c.strokeStyle = 'rgba(255,255,255,0.06)';
    c.lineWidth = Math.max(1, z);
    c.beginPath();
    for (let i = 1; i < 8; i++) { const k = -h + (i / 8) * h * 2; c.moveTo(sx - h, sy + k); c.lineTo(sx + h, sy + k); }
    c.stroke();
    // Variant under-glow: something alive is in there
    c.globalAlpha = 0.1 + 0.05 * Math.sin(time * 3);
    c.fillStyle = this.pupColor;
    c.beginPath(); c.arc(sx, sy, h * 0.85, 0, Math.PI * 2); c.fill();
    c.restore();
  }

  /** K-9 containment cage (drawn OVER the pup): bar grid, gussets, frame, lamp posts, tag.
   *  Damage stages: 1 bent bars · 2 snapped bars + split frame · 3 rust, heat, sparks, red lamps. */
  private drawCage(c: CanvasRenderingContext2D, sx: number, sy: number, z: number, time: number) {
    const R = ONSLAUGHT.cage.radius * z;
    const h = R * 0.86;
    const P = h * 1.24;
    c.save();
    if (this.cageOpen) {
      // Wreck: scorch, half-burnt plinth, splayed bars, toppled posts
      c.fillStyle = 'rgba(14,11,10,0.6)';
      c.beginPath(); c.arc(sx, sy, R * 1.3, 0, Math.PI * 2); c.fill();
      this.hazardBand(c, sx, sy, P, Math.max(2, 7 * z), z, 0.35);
      c.strokeStyle = 'rgba(130,126,128,0.8)';
      c.lineWidth = Math.max(1, 3 * z);
      c.beginPath();
      for (let i = 0; i < 9; i++) {
        const a = i * 0.7 + 0.4;
        const r1 = R * (1.1 + 0.25 * (i % 3));
        c.moveTo(sx + Math.cos(a) * R * 0.25, sy + Math.sin(a) * R * 0.25);
        c.quadraticCurveTo(sx + Math.cos(a + 0.35) * R * 0.7, sy + Math.sin(a + 0.35) * R * 0.7, sx + Math.cos(a + 0.2) * r1, sy + Math.sin(a + 0.2) * r1);
      }
      c.stroke();
      c.fillStyle = '#34333a';
      const p = 10 * z;
      for (let i = 0; i < 4; i++) {
        const dx = i & 1 ? 1 : -1, dy = i & 2 ? 1 : -1;
        c.fillRect(sx + dx * (h + 6 * z) - p / 2, sy + dy * (h + 2 * z) - p * 0.3, p, p * 0.6);
      }
      c.restore();
      return;
    }
    const st = this.cageStage;
    const failing = st === 3;
    // Bars: dark under-stroke + steel top-stroke; bent / snapped by stage
    const n = 6;
    for (let layer = 0; layer < 2; layer++) {
      c.lineWidth = Math.max(1, (layer === 0 ? 4.6 : 2.6) * z);
      const off = layer === 0 ? 1.4 * z : 0;
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 1; i < n; i++) {
          const seed = (i * 7 + pass * 13) % 11;
          if (st >= 2 && seed < (failing ? 6 : 3)) continue; // snapped bars
          const bend = st >= 1 && seed % 3 === 0 ? (seed % 2 ? 1 : -1) * h * 0.18 * st : 0;
          const k = -h + (i / n) * h * 2;
          c.strokeStyle = layer === 0 ? '#16161a' : failing && seed % 4 === 0 ? '#9a4430' : '#a9a7ad';
          c.beginPath();
          if (pass === 0) { c.moveTo(sx + k + off, sy - h + off); c.quadraticCurveTo(sx + k + bend + off, sy + off, sx + k + off, sy + h + off); }
          else { c.moveTo(sx - h + off, sy + k + off); c.quadraticCurveTo(sx + off, sy + k + bend + off, sx + h + off, sy + k + off); }
          c.stroke();
        }
      }
    }
    // Corner gussets
    c.fillStyle = '#3c3b42';
    const g = h * 0.34;
    for (let i = 0; i < 4; i++) {
      const dx = i & 1 ? 1 : -1, dy = i & 2 ? 1 : -1;
      c.beginPath();
      c.moveTo(sx + dx * h, sy + dy * h);
      c.lineTo(sx + dx * (h - g), sy + dy * h);
      c.lineTo(sx + dx * h, sy + dy * (h - g));
      c.closePath(); c.fill();
    }
    // Frame: heavy dark rail + bright top rail; from stage 2 the north rail is split and bowed out
    for (let layer = 0; layer < 2; layer++) {
      c.strokeStyle = layer === 0 ? '#18181c' : failing ? '#b0503a' : '#d2cfca';
      c.lineWidth = Math.max(1.5, (layer === 0 ? 8 : 3.4) * z);
      c.beginPath();
      c.moveTo(sx - h, sy - h);
      if (st >= 2) {
        c.lineTo(sx - h * 0.18, sy - h - 4 * z);
        c.moveTo(sx + h * 0.22, sy - h + 5 * z);
      }
      c.lineTo(sx + h, sy - h);
      c.lineTo(sx + h, sy + h);
      c.lineTo(sx - h, sy + h);
      c.closePath();
      c.stroke();
    }
    // Lamp posts — variant tint says what's inside; they flicker red when the cage is failing
    const p = 11 * z;
    for (let i = 0; i < 4; i++) {
      const px = sx + (i & 1 ? h : -h), py = sy + (i & 2 ? h : -h);
      c.fillStyle = '#232227';
      c.fillRect(px - p / 2, py - p / 2, p, p);
      c.fillStyle = '#6e6c74';
      c.fillRect(px - p * 0.3, py - p * 0.3, p * 0.6, p * 0.6);
      const on = failing ? (Math.sin(time * 19 + i * 2.1) > 0 ? 1 : 0.25) : 0.7 + 0.3 * Math.sin(time * 4 + i * 1.6);
      c.fillStyle = failing ? '#FF3B3B' : this.pupColor;
      c.globalAlpha = 0.22 * on;
      c.beginPath(); c.arc(px, py, 8 * z, 0, Math.PI * 2); c.fill();
      c.globalAlpha = on;
      c.beginPath(); c.arc(px, py, Math.max(1, 2.6 * z), 0, Math.PI * 2); c.fill();
      c.globalAlpha = 1;
    }
    // Tag plate on the south band
    if (z > 0.55) {
      const tw = 30 * z, th = 11 * z;
      c.fillStyle = '#0d0d10';
      c.fillRect(sx - tw / 2, sy + P - th - 1 * z, tw, th);
      c.fillStyle = failing ? '#FF3B3B' : this.pupColor;
      c.font = `600 ${Math.round(11 * z)}px "Teko", "Impact", sans-serif`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('K-9', sx, sy + P - th / 2 - 0.5 * z);
    }
    // Failing: heat glow + sparks
    if (failing) {
      const fl = 0.22 + 0.22 * Math.sin(time * 23);
      c.fillStyle = `rgba(255,120,40,${fl.toFixed(3)})`;
      c.beginPath(); c.arc(sx, sy, R * 0.9, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#FFD24A';
      for (let i = 0; i < 6; i++) {
        const a = time * 9 + i * 1.7;
        c.fillRect(sx + Math.cos(a) * h, sy + Math.sin(a * 1.3) * h, 2.5 * z + 1, 2.5 * z + 1);
      }
    }
    // Hit flash
    if (this.cageFlash > 0) {
      c.fillStyle = `rgba(255,255,255,${(this.cageFlash / 0.08 * 0.35).toFixed(3)})`;
      c.fillRect(sx - h, sy - h, h * 2, h * 2);
    }
    // HP bar once it has been hit
    if (this.cageHp < this.cageMaxHp) {
      const bw = R * 2.4, bh = Math.max(3, 5 * z);
      const by = sy + P + 8 * z;
      c.fillStyle = 'rgba(0,0,0,0.65)'; c.fillRect(sx - bw / 2 - 1, by - 1, bw + 2, bh + 2);
      c.fillStyle = this.pupColor; c.fillRect(sx - bw / 2, by, bw * (this.cageHp / this.cageMaxHp), bh);
    }
    c.restore();
  }

  /** Top-down armoured robo-hound facing +x: segmented legs, plated hull, wedge snout, visor in the
   *  variant colour, cable tail with a lit tip, variant weapon on the spine (pods / lance / drum MG). */
  private drawPup(c: CanvasRenderingContext2D, sx: number, sy: number, z: number, angle: number, time: number, caged: boolean) {
    const s = Math.max(0.5, z);
    const TAU = Math.PI * 2;
    const moving = caged || this.pupMoving;
    const gait = moving ? Math.sin(time * (caged ? 10 : 16)) : 0;
    const col = this.pupColor;
    c.save();
    c.translate(sx, sy); c.rotate(angle);
    // Shadow
    c.fillStyle = 'rgba(0,0,0,0.35)';
    c.beginPath(); c.ellipse(2 * s, 3 * s, 17 * s, 10 * s, 0, 0, TAU); c.fill();
    // Legs (diagonal pairs swing together) + paws
    c.strokeStyle = '#2b2a2d'; c.lineWidth = Math.max(1, 3 * s); c.lineCap = 'round';
    c.beginPath();
    for (let i = 0; i < 4; i++) {
      const fx = (i < 2 ? 7 : -6) * s, side = i % 2 ? 1 : -1;
      const sw = (i === 0 || i === 3 ? gait : -gait) * 3.5 * s;
      c.moveTo(fx, side * 5 * s); c.lineTo(fx + sw, side * 10.5 * s);
    }
    c.stroke();
    c.fillStyle = '#4a484d';
    for (let i = 0; i < 4; i++) {
      const fx = (i < 2 ? 7 : -6) * s, side = i % 2 ? 1 : -1;
      const sw = (i === 0 || i === 3 ? gait : -gait) * 3.5 * s;
      c.fillRect(fx + sw - 2 * s, side * 10.5 * s - 1.5 * s, 4 * s, 3 * s);
    }
    // Cable tail with a lit tip (wags harder while moving or being petted)
    const wag = Math.sin(time * (caged ? 7 : 15)) * (moving || this.petT > 0 ? 1 : 0.4);
    c.strokeStyle = '#55525a'; c.lineWidth = Math.max(1, 2.4 * s);
    c.beginPath(); c.moveTo(-11 * s, 0); c.quadraticCurveTo(-16 * s, wag * 3 * s, -21 * s, wag * 6 * s); c.stroke();
    c.fillStyle = col;
    c.beginPath(); c.arc(-21 * s, wag * 6 * s, 1.8 * s, 0, TAU); c.fill();
    // Plated hull
    c.fillStyle = '#6f6a66';
    c.beginPath();
    c.moveTo(10 * s, -6 * s); c.lineTo(-8 * s, -7.5 * s); c.lineTo(-12 * s, -4 * s);
    c.lineTo(-12 * s, 4 * s); c.lineTo(-8 * s, 7.5 * s); c.lineTo(10 * s, 6 * s);
    c.closePath(); c.fill();
    c.fillStyle = '#4c4845';
    c.fillRect(-7 * s, -7 * s, 14 * s, 2.4 * s); c.fillRect(-7 * s, 4.6 * s, 14 * s, 2.4 * s);
    c.strokeStyle = 'rgba(255,255,255,0.18)'; c.lineWidth = Math.max(1, 1.2 * s);
    c.beginPath(); c.moveTo(-10 * s, 0); c.lineTo(9 * s, 0); c.stroke();
    // Head: neck + wedge snout, angular ear fins that twitch
    c.fillStyle = '#7d7772';
    c.beginPath();
    c.moveTo(9 * s, -5 * s); c.lineTo(16 * s, -4 * s); c.lineTo(22 * s, -1.8 * s);
    c.lineTo(22 * s, 1.8 * s); c.lineTo(16 * s, 4 * s); c.lineTo(9 * s, 5 * s);
    c.closePath(); c.fill();
    const tw = Math.sin(time * 5) * 0.8 * s;
    c.fillStyle = '#3e3b39';
    c.beginPath(); c.moveTo(11 * s, -4 * s); c.lineTo(7 * s - tw, -10 * s); c.lineTo(14 * s, -4.6 * s); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(11 * s, 4 * s); c.lineTo(7 * s + tw, 10 * s); c.lineTo(14 * s, 4.6 * s); c.closePath(); c.fill();
    // Visor glow + nose
    c.fillStyle = col;
    c.globalAlpha = 0.28; c.fillRect(14 * s, -4.2 * s, 5.5 * s, 8.4 * s);
    c.globalAlpha = 1; c.fillRect(15.6 * s, -3 * s, 2.4 * s, 6 * s);
    c.fillStyle = '#1c1b1d'; c.fillRect(21 * s, -1 * s, 1.6 * s, 2 * s);
    // Spine weapon
    if (this.pupVariant === 'ROCKET') {
      for (let side = -1; side <= 1; side += 2) {
        const y0 = side < 0 ? -5.4 * s : 1.2 * s;
        c.fillStyle = '#34323a'; c.fillRect(-7 * s, y0, 11 * s, 4.2 * s);
        c.fillStyle = '#56535c'; c.fillRect(-7 * s, y0, 11 * s, 1.1 * s);
        c.fillStyle = col; c.fillRect(3.4 * s, y0 + 0.5 * s, 1.6 * s, 3.2 * s);
      }
    } else if (this.pupVariant === 'LASER') {
      c.fillStyle = '#2f2e33'; c.fillRect(-7 * s, -1.7 * s, 19 * s, 3.4 * s);
      c.fillStyle = col;
      for (let i = 0; i < 3; i++) c.fillRect((-3 + i * 4) * s, -2.3 * s, 1.2 * s, 4.6 * s);
      c.globalAlpha = 0.45 + 0.35 * Math.sin(time * 6);
      c.beginPath(); c.arc(12.5 * s, 0, 2.3 * s, 0, TAU); c.fill();
      c.globalAlpha = 1;
    } else {
      c.fillStyle = '#2b2a2e'; c.fillRect(0, -1.1 * s, 13 * s, 2.2 * s);
      c.fillStyle = '#5a585e';
      for (let i = 0; i < 3; i++) c.fillRect((3 + i * 2.6) * s, -1.9 * s, 0.9 * s, 3.8 * s);
      c.fillStyle = col; c.fillRect(12.2 * s, -1.1 * s, 1.4 * s, 2.2 * s);
      c.fillStyle = '#333137';
      c.beginPath(); c.arc(-3 * s, 0, 4.2 * s, 0, TAU); c.fill();
      c.strokeStyle = col; c.lineWidth = Math.max(1, 1.1 * s);
      c.beginPath(); c.arc(-3 * s, 0, 2.6 * s, 0, TAU); c.stroke();
    }
    c.restore();
  }

  private drawPupWorld(v: JuiceView, time: number) {
    const c = v.juiceCtx();
    const z = v.juiceZoom();
    const col = this.pupColor;
    const P = ONSLAUGHT.pup;
    const [qx, qy] = v.juiceToScreen(this.pupX, this.pupY);
    const onScr = v.isOnScreen(this.pupX, this.pupY, 260);
    c.save();
    // SLICE 4 — Power Link tether (pup → player)
    if (this.linkT > 0 && !this.pupDown) {
      const [lx, ly] = v.juiceToScreen(this.plx, this.ply);
      const live = this.powerLinkMult > 1;
      c.globalAlpha = live ? 0.55 + 0.3 * Math.sin(time * 18) : 0.18;
      c.strokeStyle = col; c.lineWidth = Math.max(1.5, 4 * z);
      c.setLineDash([10 * z, 7 * z]); c.lineDashOffset = -time * 60 * z;
      c.beginPath(); c.moveTo(qx, qy); c.lineTo(lx, ly); c.stroke();
      c.setLineDash([]);
      c.globalAlpha = 1;
    }
    // SLICE 4 — Laser heat-discharge ring
    if (this.auraT > 0 && onScr) {
      const k = 1 - this.auraT / 0.45;
      c.globalAlpha = 1 - k;
      c.strokeStyle = col; c.lineWidth = Math.max(2, 10 * z * (1 - k) + 2);
      c.beginPath(); c.arc(qx, qy, P.laserAura.radius * z * (0.35 + 0.65 * k), 0, Math.PI * 2); c.stroke();
      c.fillStyle = `rgba(94,230,255,${(0.16 * (1 - k)).toFixed(3)})`;
      c.beginPath(); c.arc(qx, qy, P.laserAura.radius * z * (0.35 + 0.65 * k), 0, Math.PI * 2); c.fill();
      c.globalAlpha = 1;
    }
    // Laser beam
    if (this.beamT > 0) {
      const [bx, by] = v.juiceToScreen(this.beamX, this.beamY);
      const a = Math.min(1, this.beamT / 0.14);
      c.globalAlpha = a;
      c.strokeStyle = col; c.lineWidth = Math.max(2, 7 * z);
      c.beginPath(); c.moveTo(qx, qy); c.lineTo(bx, by); c.stroke();
      c.strokeStyle = '#FFFFFF'; c.lineWidth = Math.max(1, 2.5 * z);
      c.beginPath(); c.moveTo(qx, qy); c.lineTo(bx, by); c.stroke();
      c.globalAlpha = 1;
    }
    // Shots
    for (let i = 0; i < SHOT_POOL; i++) {
      const sh = this.shots[i];
      if (!sh.alive || !v.isOnScreen(sh.x, sh.y, 20)) continue;
      const [sx, sy] = v.juiceToScreen(sh.x, sh.y);
      const sp = Math.hypot(sh.vx, sh.vy) || 1;
      const ux = sh.vx / sp, uy = sh.vy / sp;
      if (sh.homing) {
        c.strokeStyle = 'rgba(255,230,140,0.5)'; c.lineWidth = Math.max(1, 3 * z);
        c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx - ux * 16 * z, sy - uy * 16 * z); c.stroke();
        c.fillStyle = '#2b2a28';
        c.beginPath(); c.arc(sx, sy, Math.max(2.5, 5 * z), 0, Math.PI * 2); c.fill();
        c.fillStyle = (Math.floor(time * 14 + i) & 1) ? col : '#FFFFFF';
        c.beginPath(); c.arc(sx, sy, Math.max(1.2, 2.2 * z), 0, Math.PI * 2); c.fill();
      } else if (sh.rocket) {
        c.strokeStyle = 'rgba(255,200,140,0.55)'; c.lineWidth = Math.max(1, 4 * z);
        c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx - ux * 22 * z, sy - uy * 22 * z); c.stroke();
        c.fillStyle = col;
        c.beginPath(); c.arc(sx, sy, Math.max(2, 4.5 * z), 0, Math.PI * 2); c.fill();
      } else {
        c.strokeStyle = col; c.lineWidth = Math.max(1, 2 * z);
        c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx - ux * 12 * z, sy - uy * 12 * z); c.stroke();
      }
    }
    c.restore();
    if (!onScr) return;
    if (this.pupDown) {
      // Downed: revive ring + progress arc, pup on its side, greyed
      const R = P.revive.radius * z;
      c.save();
      c.strokeStyle = `rgba(255,255,255,${(0.35 + 0.2 * Math.sin(time * 5)).toFixed(3)})`;
      c.lineWidth = Math.max(1, 2 * z);
      c.setLineDash([8 * z, 6 * z]);
      c.beginPath(); c.arc(qx, qy, R, 0, Math.PI * 2); c.stroke();
      c.setLineDash([]);
      if (this.reviveT > 0) {
        c.strokeStyle = '#7CFF8A'; c.lineWidth = Math.max(2, 5 * z);
        c.beginPath(); c.arc(qx, qy, R, -Math.PI / 2, -Math.PI / 2 + (this.reviveT / P.revive.hold) * Math.PI * 2); c.stroke();
      }
      c.globalAlpha = 0.6;
      this.drawPup(c, qx, qy, z, this.pupAngle + 1.35, 0, false);
      c.globalAlpha = 1;
      c.font = '600 18px "Teko", "Impact", sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      c.fillStyle = '#FFFFFF';
      c.shadowColor = 'rgba(0,0,0,0.85)'; c.shadowBlur = 5;
      c.fillText(this.reviveT > 0 ? 'REVIVING' : 'PUP DOWN · STAND CLOSE', qx, qy - R - 6 * z);
      c.restore();
      return;
    }
    // Pet charge ring
    if (this.petT > 0) {
      c.save();
      c.strokeStyle = '#FF7AB6'; c.lineWidth = Math.max(1.5, 3 * z);
      c.beginPath(); c.arc(qx, qy, 24 * z, -Math.PI / 2, -Math.PI / 2 + (this.petT / P.pet.hold) * Math.PI * 2); c.stroke();
      c.restore();
    }
    this.drawPup(c, qx, qy, z, this.pupAngle, this.heartT > 0 ? time * 2.2 : time, false);
    if (this.hurtT > 0) {
      c.save();
      c.globalAlpha = this.hurtT / 0.1 * 0.5;
      c.fillStyle = '#FFFFFF';
      c.beginPath(); c.arc(qx, qy, 15 * Math.max(0.5, z), 0, Math.PI * 2); c.fill();
      c.restore();
    }
    // Heart after a pet
    if (this.heartT > 0) {
      const k = 1 - this.heartT / 1.2;
      const hs = Math.max(4, 8 * z) * (1 + 0.3 * Math.sin(k * 12));
      const hx = qx, hy = qy - 26 * z - k * 30 * z;
      c.save();
      c.globalAlpha = Math.min(1, this.heartT * 2);
      c.fillStyle = '#FF4F8B';
      c.beginPath();
      c.moveTo(hx, hy + hs * 0.9);
      c.bezierCurveTo(hx - hs * 1.4, hy - hs * 0.1, hx - hs * 0.6, hy - hs * 1.1, hx, hy - hs * 0.35);
      c.bezierCurveTo(hx + hs * 0.6, hy - hs * 1.1, hx + hs * 1.4, hy - hs * 0.1, hx, hy + hs * 0.9);
      c.fill();
      c.restore();
    }
    // HP bar once hurt
    if (this.pupHp < this.pupMaxHp) {
      const bw = 34 * Math.max(0.6, z), bh = Math.max(2.5, 4 * z);
      const by = qy + 20 * Math.max(0.6, z);
      c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(qx - bw / 2 - 1, by - 1, bw + 2, bh + 2);
      c.fillStyle = col; c.fillRect(qx - bw / 2, by, bw * (this.pupHp / this.pupMaxHp), bh);
    }
  }

  private label(m: Mission | undefined): string {
    if (!m) return '—';
    return m.kind === 'CTF' ? `CAPTURE FLAG ${m.id}` : `HOLD ${m.id}`;
  }

  /** Pennant on a pole; (x,y) = pole base in screen space. */
  private drawFlag(c: CanvasRenderingContext2D, x: number, y: number, z: number, time: number) {
    const s = Math.max(0.55, z);
    const h = 46 * s;
    c.save();
    c.strokeStyle = '#d9cdb8'; c.lineWidth = Math.max(1.5, 3 * s);
    c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - h); c.stroke();
    const wave = Math.sin(time * 8) * 4 * s;
    c.fillStyle = ONSLAUGHT.accent;
    c.beginPath();
    c.moveTo(x, y - h);
    c.quadraticCurveTo(x + 16 * s, y - h + 4 * s + wave, x + 30 * s, y - h + 9 * s);
    c.quadraticCurveTo(x + 16 * s, y - h + 14 * s - wave, x, y - h + 18 * s);
    c.closePath(); c.fill();
    c.restore();
  }
}
