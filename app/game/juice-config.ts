// ============================================================
// SLICE L1 — JUICE PASS 1 (Gunfeel + Bodyfeel)
// ONE file for every juice value. Gameplay/balance numbers do NOT live here —
// only feel: kick, flash, shells, impacts, shake, hit-stop, death weight, bite.
// Times are seconds (1 frame @60Hz = 0.0167s).
// ============================================================

export type JuiceWeapon =
  | 'MALICE' | 'HELLSTORM' | 'MG' | 'HELLFORGE_MG' | 'MINIGUN'
  | 'HEAVY_SHOTGUN' | 'RAIL' | 'HYDRA_HEAVY' | 'SONIC';

export type RGB = [number, number, number];

export interface CasingJuice {
  count: number;      // shells per trigger pull
  len: number;        // shell length (px)
  wid: number;        // shell width (px)
  speed: number;      // ejection speed (px/s)
  life: number;       // seconds before fully faded
  rgb: RGB;           // brass / steel tint
  chance: number;     // 0..1 per shot (rapid-fire weapons skip some)
}

export interface WeaponJuice {
  /** Body kick multiplier applied on top of the weapon's existing recoil vector. */
  bodyKick: number;
  /** Recoil recovery speed multiplier. <1 = slow heavy shove, >1 = sharp punch. */
  kickDecay: number;
  /** Muzzle flash shape: length / half-width in px, lifetime in frames. */
  flashLen: number;
  flashWidth: number;
  flashFrames: number;
  flashRgb: RGB;
  /** Extra point-light at the muzzle (0 radius = none; weapons that already light skip). */
  lightRadius: number;
  casing: CasingJuice | null;
}

const BRASS: RGB = [214, 168, 72];
const STEEL: RGB = [168, 172, 180];
const RED_HULL: RGB = [190, 52, 40];

export const JUICE = {
  weapons: {
    // Heavy cannon — slow heavy shove, fat shell.
    MALICE:        { bodyKick: 1.0, kickDecay: 0.55, flashLen: 30, flashWidth: 9,  flashFrames: 3, flashRgb: [120, 235, 255], lightRadius: 70,
                     casing: { count: 1, len: 9, wid: 4, speed: 150, life: 1.4, rgb: BRASS, chance: 1 } },
    // Shotgun — sharp spread punch, two red hulls.
    HELLSTORM:     { bodyKick: 1.0, kickDecay: 1.7,  flashLen: 26, flashWidth: 18, flashFrames: 2, flashRgb: [255, 170, 80],  lightRadius: 0,
                     casing: { count: 2, len: 8, wid: 4, speed: 170, life: 1.3, rgb: RED_HULL, chance: 1 } },
    MG:            { bodyKick: 1.0, kickDecay: 1.4,  flashLen: 14, flashWidth: 5,  flashFrames: 1, flashRgb: [255, 240, 170], lightRadius: 0,
                     casing: { count: 1, len: 4, wid: 2, speed: 190, life: 0.9, rgb: BRASS, chance: 0.8 } },
    // Hellforge's Auto-MG uses the same feel, but ejects exactly one casing per round.
    HELLFORGE_MG:  { bodyKick: 1.0, kickDecay: 1.4,  flashLen: 14, flashWidth: 5,  flashFrames: 1, flashRgb: [255, 240, 170], lightRadius: 0,
                     casing: { count: 1, len: 4, wid: 2, speed: 190, life: 0.9, rgb: BRASS, chance: 1 } },
    MINIGUN:       { bodyKick: 1.0, kickDecay: 1.5,  flashLen: 12, flashWidth: 5,  flashFrames: 1, flashRgb: [255, 200, 110], lightRadius: 0,
                     casing: { count: 1, len: 4, wid: 2, speed: 210, life: 0.8, rgb: BRASS, chance: 0.7 } },
    // Colossal blast — slowest, heaviest shove; three big hulls.
    HEAVY_SHOTGUN: { bodyKick: 1.0, kickDecay: 0.45, flashLen: 44, flashWidth: 28, flashFrames: 3, flashRgb: [255, 180, 80],  lightRadius: 0,
                     casing: { count: 3, len: 11, wid: 5, speed: 160, life: 1.6, rgb: RED_HULL, chance: 1 } },
    // Rail — no shell, long violet spear flash.
    RAIL:          { bodyKick: 1.0, kickDecay: 0.7,  flashLen: 46, flashWidth: 6,  flashFrames: 2, flashRgb: [200, 170, 255], lightRadius: 0,
                     casing: null },
    HYDRA_HEAVY:   { bodyKick: 1.0, kickDecay: 0.5,  flashLen: 36, flashWidth: 14, flashFrames: 3, flashRgb: [120, 240, 255], lightRadius: 0,
                     casing: { count: 2, len: 10, wid: 5, speed: 150, life: 1.5, rgb: STEEL, chance: 1 } },
    // Sonic cone — no shell, wide pressure flash.
    SONIC:         { bodyKick: 1.0, kickDecay: 1.2,  flashLen: 22, flashWidth: 24, flashFrames: 2, flashRgb: [120, 230, 215], lightRadius: 0,
                     casing: null },
  } as Record<JuiceWeapon, WeaponJuice>,

  /** L1.8 — hit-stop is for kills and crits ONLY (2–4 frames). */
  hitstop: {
    onFire: false,            // legacy per-shot freezes are gated off by this
    crit: 0.033,              // 2 frames
    killDefault: 0.033,
    killByType: {
      FODDER: 0.033, APHID: 0.033, STINGER: 0.033, WRAITH: 0.04,
      ARTILLERY: 0.05, INFILTRATOR: 0.055, BRUTE: 0.067, JENNIFER: 0.067,
    } as Record<string, number>,
  },

  /** L1.7 — one shake manager, tiers scaled to the event: [intensity, duration]. */
  shake: {
    graze: [2.2, 0.07] as [number, number],          // player clipped
    crit: [2.4, 0.06] as [number, number],
    dashPuff: [1.6, 0.05] as [number, number],
    killDefault: [2, 0.1] as [number, number],
    killByType: {
      FODDER: [2.5, 0.1], APHID: [1.6, 0.06], STINGER: [2.2, 0.08], WRAITH: [3.5, 0.12],
      ARTILLERY: [8, 0.22], BRUTE: [13, 0.3], INFILTRATOR: [7, 0.2], JENNIFER: [10, 0.3],
    } as Record<string, [number, number]>,
  },

  /** Devour = the camera DROPS (downward screen offset that springs back). */
  cameraDrop: { devour: 8, devourElite: 14, decayPerSec: 9 },

  /** L1.11 — THE BITE. Punch-in zoom on every devour (elites/apex keep their bigger cinematic). */
  bite: { punch: 0.05, punchElite: 0.09, chunks: 8, chunksElite: 14, chunkSpeed: 260, chunkLife: 0.85 },

  /** L1.5 — armour-aware impacts. */
  impacts: {
    armouredTypes: ['ARTILLERY', 'BRUTE', 'VANGUARD', 'BASTION', 'MOLOCH', 'VORTEX', 'UMBRA'] as string[],
    sparkCount: 5, sparkSpeed: 340, sparkLife: 0.18, sparkRgb: [255, 214, 130] as RGB,
    sparkLight: { radius: 16, time: 0.05, rgb: [255, 210, 120] as RGB },
    fleshChunks: 2, fleshRgb: [120, 18, 16] as RGB, fleshSpeed: 160, fleshLife: 0.5,
  },

  /** L1.6 — brief impact decals on enemy hits (pooled via the existing impact-mark cap). */
  decals: { enemyHitChance: 0.35 },

  /** L1.9 — damage language. Heal colour stays on the UI theme. */
  damageColors: { hit: '#FF3B30', crit: '#FFFFFF', deflect: '#8FB8FF' },

  /** L1.10 — death weight. */
  death: {
    crackLife: 0.16, crackRays: 7, crackRgb: [255, 236, 200] as RGB,
    debrisSmall: 2, debrisHeavy: 4, debrisSpeed: 300, debrisLife: 0.9, debrisRgb: [70, 64, 60] as RGB,
    // Blast: core flash + fireball + signature shockwave ring. No floor carcass.
    blastLife: 0.5, blastLifeHeavy: 0.75, blastMinRadius: 14,
    emberSmall: 8, emberHeavy: 16, emberSpeed: 420, emberLife: 0.35, emberRgb: [255, 170, 70] as RGB,
    smokeSmall: 3, smokeHeavy: 6, smokeSpeed: 50, smokeRise: 18, smokeLife: 1.2, smokeAlpha: 0.42,
    heavyTypes: ['ARTILLERY', 'BRUTE', 'INFILTRATOR', 'JENNIFER', 'VANGUARD', 'BASTION', 'MOLOCH'] as string[],
  },

  /** L1.12 — D27 aphid dash-through: minimal puff, no bite, dash continues clean. */
  dashPuff: { types: ['APHID', 'STINGER'] as string[], radius: 20, life: 0.26, rgb: [190, 200, 170] as RGB },

  /** Player exhaust — small smoke plume out the back of the hull. Feel only:
   *  emission scales with speed/throttle, darkens + thickens with heat, and
   *  surges on dash. Rates are puffs/sec before the quality particleMult. */
  exhaust: {
    pool: 56,            // hard cap on live exhaust puffs (oldest recycled)
    idleRate: 5,         // gentle idle wisp so the tank always feels alive
    moveRate: 24,        // extra puffs/sec at refSpeed
    dashRate: 18,        // extra puffs/sec while dashing
    refSpeed: 240,       // px/s where moveRate is fully reached
    rearOffset: 0.95,    // × player radius behind hull centre (the exhaust port)
    lateralJitter: 0.22, // × player radius sideways scatter at the port
    backSpeed: 55,       // px/s the puff is pushed out the back
    inherit: 0.28,       // fraction of player velocity the puff keeps
    rise: 26,            // px/s upward drift as the smoke thins
    life: 1.05,          // seconds a puff lives (±30% per puff)
    startRadius: 5.5,    // px at birth (±35% per puff, heat scales up)
    grow: 2.7,           // radius multiplier by end of life
    alpha: 0.24,         // peak opacity — a plume, not a smoke screen
    emberChance: 0.07,   // hot/dashing puffs occasionally carry a spark
  },

  /** Web Flow guard — hard caps for every pooled juice system. */
  pools: { casings: 120, debris: 140, blasts: 24, smokes: 72, cracks: 16, puffs: 24, flashes: 24, sparks: 80 },

  /** Object destruction — material shards/dust/embers + lingering rubble. */
  destruction: {
    shardPool: 220, dustPool: 80, emberPool: 90, rubblePool: 90,
    shardLife: 1.1, dustLife: 1.3, dustSpeed: 55, dustRise: 22, dustAlpha: 0.38,
    rubbleCount: 6, rubbleLife: 7,
  },
};

// ============================================================
// GORE JUICE PASS + WEAPON FX PASS — extra layers ON TOP of the L1 juice above.
// ONE block for every intensity and cap (all values PROPOSED, not play-tested).
// Visual only: no damage, stats, spawning, HUD or menu values live here.
// Pools recycle the OLDEST slot first when full (gore-fx.ts claim()).
// ============================================================
export const GORE_FX = {
  /** Performance guard — hard caps shared by the gore and weapon layers. */
  caps: {
    particles: 360,   // live blood drops, sparks, chips, smoke wisps, embers (one shared pool)
    patches: 160,     // persistent ground stains / smears / scorches
    chunks: 72,       // tank parts (hull plates, tracks, turrets)
    spurts: 6,        // bleeding hulks waiting to explode
    flashes: 24,      // kill / impact flash discs
    rings: 24,        // shockwave + impact rings
  },
  /** Layer counts scale by enemy radius / sizeRef, clamped. */
  size: { ref: 16, min: 0.7, max: 1.8 },

  /** 1 — kill layers added on top of juiceDeath. */
  kill: {
    // Session 74 — one size knob for every kill/dash gore layer (parts, stains, flash, rings, drops). 1 = old size.
    scale: 0.6,
    flashMult: 2.6, flashLife: 0.09, flashRgb: [255, 244, 220] as RGB,
    sparks: 7, sparkSpeed: 520, sparkLife: 0.32, sparkRgb: [255, 190, 90] as RGB,
    chips: 5, chipSpeed: 320, chipLife: 1.1,
    blood: 7, bloodSpeed: 300, bloodLife: 0.7,
    hitstopBase: 0.017, hitstopPerPx: 0.0012, hitstopMax: 0.067, // ≤ 4 frames
    kick: 4, kickHeavy: 8,                                        // directional screen kick (px)
  },

  /** 2 — rare blood spurt on cannon / projectile kills (bosses excluded). */
  spurt: {
    chance: 0.12, duration: 1.8, rate: 38, speed: 340, spread: 0.45, dropLife: 0.55,
    stains: 3, hullRgb: [34, 30, 28] as RGB,
  },

  /** 3 — dash kill layers on top of the existing dash / devour effect. */
  dash: {
    trailLen: 90, trailStains: 3, cone: 0.7, blood: 14, chips: 6, speed: 460,
    flashMult: 3.4, ringMult: 3.2, shake: [9, 0.18] as [number, number], kick: 12,
  },

  /** 4 — tank parts thrown on death. */
  chunks: {
    platesSmall: 2, platesHeavy: 3, tracks: 2, turretMinRadius: 12,
    speed: 330, liftMin: 180, liftMax: 380, spin: 14,
    life: 9, fadeSec: 2.5, trailChance: 0.45, fireShare: 0.4, trailSec: 1.4,
    hullRgb: [62, 58, 54] as RGB, trackRgb: [26, 24, 22] as RGB,
  },

  /** 5 — persistent ground stains (drawn under units, fade slowly). */
  stains: {
    life: 45, fadeSec: 12, alpha: 0.72, sizeMult: 1.6, drops: 5,
    bloodRgb: [92, 10, 12] as RGB, scorchRgb: [18, 14, 12] as RGB, scorchAlpha: 0.45,
  },

  /** Directional screen kick spring-back (per second). */
  kickDecay: 14, kickMax: 16,

  /** STAGE 2 — weapon / projectile layers (on top of JUICE.weapons). */
  weapons: {
    shotgunTypes: ['HELLSTORM', 'HEAVY_SHOTGUN'] as string[],
    shotgun: {
      smokePuffs: 5, smokeSpeed: 120, smokeLife: 0.55, lightRadius: 90, lightTime: 0.07,
      lightRgb: [255, 170, 80] as RGB, extraKick: 1.2,
      shake: [2.6, 0.07] as [number, number], heavyShake: [4.5, 0.1] as [number, number],
    },
    fire: { glowMult: 2.2, glowTime: 0.05, smokePuffs: 2, smokeLife: 0.4 },
    tracers: {
      trailSec: 0.035, minLen: 8, maxLen: 70, width: 2, alpha: 0.55,
      pellet: [255, 170, 70] as RGB, energy: [120, 230, 255] as RGB, heavy: [200, 170, 255] as RGB,
      player: [255, 236, 190] as RGB, enemy: [255, 80, 60] as RGB,
    },
    impact: {
      sparks: 3, pelletSparks: 3, sparkSpeed: 380, sparkLife: 0.16, chips: 1, pelletChips: 3,
      ringLife: 0.12, ringRadius: 12, flashLife: 0.05,
    },
    knockback: { minDamage: 35, pxPerDamage: 0.08, maxPx: 7, time: 0.12 },
    explosive: { ringLife: 0.45, ringMult: 1.0, columnPuffs: 7, columnRise: 70, columnLife: 1.6, glowTime: 0.12 },
  },

  /** Session 79 — WEAPON FEEL (cannon + shotgun). Feel only, all PROPOSED, not play-tested. */
  feel: {
    /** Squared-trauma camera shake: offset = maxPx * trauma², decays per second. */
    trauma: { maxPx: 9, decay: 3 },
    cannon: { kick: 5, trauma: 0.22, streaks: 4, streakSpeed: 620, streakLife: 0.12, streakRgb: [170, 240, 255] as RGB },
    shotgun: {
      kick: 8, trauma: 0.32, dustRingLife: 0.22, dustRingRadius: 34, dustRgb: [150, 138, 120] as RGB,
      blastRingLife: 0.1, blastRingRadius: 22, blastRgb: [255, 200, 120] as RGB,
      lastShellRgb: [255, 70, 50] as RGB, readyRgb: [255, 236, 190] as RGB, dryGap: 0.25,
    },
  },
};
