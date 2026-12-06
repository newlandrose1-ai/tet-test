// ============================================================
// SLICE N — VOID WELL (Dark Matter arc, slice 1)
// Fun Sentence: "The floor itself joins the fight, and every kill makes it hungrier."
// Every tunable for the wormhole hazard lives here (N9, L1.14 pattern).
// Reference numbers this is balanced against (asset-config GC):
//   PLAYER_ACCELERATION 1800 px/s² × (0.4 cold → 1.0 full throttle)
//   = 720 px/s² from a standstill, 1800 px/s² at full momentum.
//   Idle friction decay k ≈ 6.2 /s → idle drift speed = pull / 6.2.
//   Dash: 860 px/s for 0.19 s ≈ 163 px, ignores the field entirely.
// ============================================================

export type VoidRGB = readonly [number, number, number];

export const VOID_WELL = {
  /** Pool size (N10). Spawns beyond this are refused. */
  maxWells: 6,

  // ---- Field geometry (px, world units) ----
  outerRadius: 480,        // edge of the drag / slow / DoT field (was 270 — DM overhaul pass)
  coreRadius: 52,          // visual event horizon; pull tapers inside it (no jitter at dead centre)
  /** CORE KILL — touching the centre is instant death (enemies + player). Bosses / beasts / JENNIFER stay immune. */
  coreKill: true,
  coreKillRadius: 52,      // the event horizon
  coreKillHullOverlap: 0.5, // contact = this share of the hull radius crosses the horizon (no unfair edge grazes)
  coreKillArmEnemy: 0.45,  // s after spawn before the core eats enemies (= spawnGrowSec)
  coreKillArmPlayer: 0.9,  // s grace so a well opening under a point-blank kill never insta-kills unfairly

  // ---- N2 Drag (px/s², applied as acceleration — never a velocity override) ----
  pullPlayerEdge: 170,     // at the outer edge (>= globalPullPlayer so the field edge never feels weaker than outside it)
  pullPlayerCore: 560,     // at the core rim — below cold accel (720) so ONE well is always walk-out-able
  pullEnemyEdge: 200,
  pullEnemyCore: 600,
  /** MAP-WIDE pull: outside every field the player is still drawn toward the NEAREST
   *  active well at this constant accel (× escalation). Idle drift ≈ pull / 6.2 px/s. No slow / DoT out here. */
  globalPullPlayer: 150,
  pullCurve: 1.6,          // falloff exponent: >1 = gentle edge, steep near the core
  enemyVoidDamping: 2.4,   // /s decay of the enemy drift velocity (their own AI fights the pull)
  bossesImmune: true,      // matches the tornado: bosses / JENNIFER / beasts ignore drag + slow

  // ---- N3 Slow field (fraction of top speed removed) ----
  slowEdge: 0.12,
  slowCore: 0.42,
  slowMax: 0.7,            // hard ceiling after escalation and overlap

  // ---- N4 DoT (throttled, tornado tick pattern) ----
  tick: 0.1,               // s between DoT ticks
  dotPlayerEdge: 2.0,      // hp/s at the edge (player HP is 100)
  dotPlayerCore: 8.0,      // hp/s at the core rim — the most lethal floor on the map
  dotPlayerChunk: 2,       // player damage is banked and delivered in chunks of this size (avoids hit-feedback spam)
  dotEnemyEdge: 6,
  dotEnemyCore: 24,

  // ---- N5 Escalation (THE signature) ----
  // Global multiplier indexed by ACTIVE wormhole count (index ≥3 uses the last entry).
  // 1 = baseline · 2 = noticeably stronger · 3 = the arena turns hostile:
  //   3 wells: core pull 560×2.3 = 1288 px/s² > cold accel 720 → a stopped / cold tank is dragged in,
  //   but < full-momentum accel 1800 → a moving, dashing tank breaks free.
  pullEscalation: [0, 1.0, 1.5, 2.3] as readonly number[],
  slowEscalation: [0, 1.0, 1.2, 1.5] as readonly number[],
  dotEscalation:  [0, 1.0, 1.5, 2.25] as readonly number[],

  // ---- Visual placeholder (N1) — violet, deliberately NOT the AMBER singularity palette (F56) ----
  hazeRgb: [96, 40, 168] as VoidRGB,
  coreRgb: [6, 2, 12] as VoidRGB,
  /** Ring / arm colour per escalation level: calm violet → hot magenta at 3. */
  ringRgb: [[150, 90, 255], [150, 90, 255], [196, 84, 255], [255, 60, 210]] as readonly VoidRGB[],
  armCount: 4,
  armSpin: [0, 0.9, 1.5, 2.6] as readonly number[],     // rad/s per escalation level
  ringPulseHz: [0, 0.8, 1.4, 2.6] as readonly number[], // outer-ring breathing rate per level
  spawnGrowSec: 0.45,      // core scales in on spawn so the arrival reads
  spawnShake: 7,           // camera shake on spawn
  hostileShake: 11,        // extra shake the moment the THIRD well opens
  /** Player-side gravity streaks pointing at the nearest well (map-wide pull reads even off-screen). */
  pullHintStreaks: 5,
  pullHintAlpha: 0.32,

  // ---- N6 Negation ----
  /** VoidAnchor true → every drag/slow/DoT on the player stops the same frame. */
  negateClearsInstant: true,

  // ---- N8 Debug spawner (ships disabled; stays in the build) ----
  debugEnabled: false,
  debugSpawnKey: '9',      // press: add one well (up to 3); press at 3: clear all
  debugAnchorKey: '0',     // press: toggle forced VoidAnchor
  debugFirstOffset: 150,   // first well: this far ahead of the hull (tank starts inside the field)
  debugExtraOffset: 760,   // wells 2–3: placed this far to either side (escalate without overlapping)
} as const;
