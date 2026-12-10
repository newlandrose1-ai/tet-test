// =====================================================
// HELLSHOCK - Wave Manager
// Structured encounter progression system
// =====================================================

import { Wave, WaveEnemy, EnemyType } from './types';
import { DifficultyProfile, ENCOUNTER_PACING as EP } from './asset-config';

/** STAGE 2 — only these archetypes can ever arrive as a (small, occasional) swarm. */
const SWARM_TYPES = new Set<EnemyType>([EnemyType.FODDER, EnemyType.STINGER, EnemyType.WRAITH, EnemyType.DARK_MATTER]);

/** STAGE 3 — per-mission arrival pacing (Teeth profile on deploy missions; EP defaults elsewhere). */
export interface WavePacing { spawnInterval: number; swarmChance: number; swarmMin: number; swarmMax: number; }
const DEFAULT_PACING: WavePacing = { spawnInterval: EP.spawnInterval, swarmChance: EP.swarmChance, swarmMin: EP.swarmSize, swarmMax: EP.swarmSize };

// =====================================================
// SPAWN COMPOSITION MODIFIERS (Mission Variety — Slice 1)
// -----------------------------------------------------
// A modifier is a controlled mutation of a wave's spawn table that gives the
// run a distinct texture without touching the handcrafted wave progression.
// Doctrine: every modifier must INCREASE aggression opportunity or RAISE the
// risk that must be answered with aggression. None may reward camping.
// Randomness lives only in SELECTION; the transforms themselves are fixed.
// =====================================================
export type ModifierTone = 'RAGE' | 'DREAD' | 'CALM';

// =====================================================
// PACK SPAWN ORDER (Pack/Swarm pass)
// -----------------------------------------------------
// Enemies no longer trickle in one-by-one from random edges. A group is cut
// into PACKS of 3-6; every member of a pack shares a packId, arrives within a
// fraction of a second of its siblings, and is placed around one shared anchor
// by the engine. That gives the player a readable CLUMP to dash-chain through
// instead of scattered singles.
// =====================================================
export interface SpawnOrder {
  type: EnemyType;
  /** 0 = solo/unpacked. >0 = members of the same pack share this id. */
  packId: number;
  /** index of this member within its pack (0-based) */
  packIndex: number;
  /** total members in this pack */
  packSize: number;
}

/** STAGE 2 — engine-side admission check: may this arrival (of `size` bodies) land now? */
export type SpawnGate = (type: EnemyType, size: number) => boolean;

export interface WaveModifier {
  id: string;
  name: string;              // short HUD tag (e.g. "SWARM")
  banner: string;            // notebook-voice tagline shown at wave intro
  tone: ModifierTone;
  /** Transform the (already-copied) spawn table in place. */
  apply: (enemies: WaveEnemy[]) => WaveEnemy[];
}

const SPAWN_MODIFIERS: WaveModifier[] = [
  {
    id: 'SWARM', name: 'SWARM', tone: 'RAGE',
    banner: 'The horde swells. More meat, more chains — eat your way clear.',
    apply: (e) => e.map((g) => g.type === EnemyType.FODDER ? { ...g, count: Math.round(g.count * 1.6) } : g),
  },
  {
    id: 'ELITE_HUNT', name: 'ELITE HUNT', tone: 'DREAD',
    banner: 'The heavies lead the charge. Break them or be broken.',
    apply: (e) => {
      const out = e.map((g) => (g.type === EnemyType.BRUTE || g.type === EnemyType.ARTILLERY) ? { ...g, count: g.count + 1 } : g);
      out.push({ type: EnemyType.BRUTE, count: 1, delay: 1 });
      return out;
    },
  },
  {
    id: 'GHOST_TIDE', name: 'GHOST TIDE', tone: 'DREAD',
    banner: 'They pour through the walls. No cover saves you — only speed.',
    apply: (e) => e.map((g) => g.type === EnemyType.WRAITH ? { ...g, count: g.count * 2 } : g),
  },
  {
    id: 'STARVED', name: 'STARVED', tone: 'DREAD',
    banner: 'Little to feed on. Every bite has to count — heal on offense.',
    apply: (e) => e.map((g) => g.type === EnemyType.FODDER ? { ...g, count: Math.max(1, Math.round(g.count * 0.5)) } : g),
  },
  {
    id: 'VANGUARD', name: 'VANGUARD', tone: 'RAGE',
    banner: 'No staggering. They hit as one wall of steel. Meet it head-on.',
    apply: (e) => e.map((g) => ({ ...g, delay: Math.max(0, g.delay * 0.4) })),
  },
  {
    id: 'FRENZY', name: 'FRENZY', tone: 'RAGE',
    banner: 'A second tide crashes in behind the first. Do not slow down.',
    apply: (e) => {
      const fodder = e.filter((g) => g.type === EnemyType.FODDER);
      const totalFodder = fodder.reduce((s, g) => s + g.count, 0);
      const lastDelay = e.reduce((m, g) => Math.max(m, g.delay), 0);
      const out = e.slice();
      out.push({ type: EnemyType.FODDER, count: Math.max(3, Math.round(totalFodder * 0.5)), delay: lastDelay + 4 });
      return out;
    },
  },
];

export class WaveManager {
  waves: Wave[] = [];
  currentWaveIndex: number = 0;
  waveTimer: number = 0;
  spawnQueue: { type: EnemyType; spawnAt: number; packId: number; packIndex: number; packSize: number }[] = [];
  private nextPackId = 1;
  private spawnGapT = 0; // STAGE 2 — time until the next arrival may land
  pacing: WavePacing = { ...DEFAULT_PACING };
  setPacing(p: WavePacing | null) { this.pacing = p ? { ...p } : { ...DEFAULT_PACING }; }
  enemiesAliveThisWave: number = 0;
  enemiesSpawnedThisWave: number = 0;
  totalEnemiesThisWave: number = 0;
  waveActive: boolean = false;
  // Spawn Composition modifier active for the current wave (null = clean wave).
  currentModifier: WaveModifier | null = null;
  private lastModifierId: string | null = null;

  constructor() {
    this.buildWaves();
  }

  private buildWaves() {
    this.waves = [
      // Wave 1: The Awakening — pure fodder, learn to dash-devour
      {
        number: 1,
        name: 'THE AWAKENING',
        subtitle: 'Learn to consume',
        enemies: [
          { type: EnemyType.FODDER, count: 5, delay: 0 },
          { type: EnemyType.FODDER, count: 3, delay: 3 },
        ],
        difficultyMult: 1.0,
        bonusScore: 200,
      },
      // Wave 2: First Blood — more fodder, start chaining
      {
        number: 2,
        name: 'FIRST BLOOD',
        subtitle: 'Chain your devours',
        enemies: [
          { type: EnemyType.FODDER, count: 7, delay: 0 },
          { type: EnemyType.FODDER, count: 5, delay: 4 },
        ],
        difficultyMult: 1.05,
        bonusScore: 300,
      },
      // Wave 3: The Gunner — introducing artillery
      {
        number: 3,
        name: 'THE GUNNER',
        subtitle: 'Dodge the laser. Kill the source.',
        enemies: [
          { type: EnemyType.FODDER, count: 5, delay: 0 },
          { type: EnemyType.ARTILLERY, count: 1, delay: 2 },
          { type: EnemyType.FODDER, count: 3, delay: 5 },
        ],
        difficultyMult: 1.1,
        bonusScore: 500,
      },
      // Wave 4: Haunting — introducing WRAITH
      {
        number: 4,
        name: 'THE HAUNTING',
        subtitle: 'They come through walls',
        enemies: [
          { type: EnemyType.FODDER, count: 6, delay: 0 },
          { type: EnemyType.WRAITH, count: 2, delay: 2 },
          { type: EnemyType.FODDER, count: 4, delay: 4 },
          { type: EnemyType.WRAITH, count: 2, delay: 6 },
        ],
        difficultyMult: 1.2,
        bonusScore: 600,
      },
      // Wave 5: Crossfire — artillery + wraith combined pressure; VORTEX drops the STORM key.
      {
        number: 5,
        name: 'CROSSFIRE',
        subtitle: 'No wall can save you',
        enemies: [
          { type: EnemyType.ARTILLERY, count: 2, delay: 0 },
          { type: EnemyType.WRAITH, count: 3, delay: 1 },
          { type: EnemyType.FODDER, count: 6, delay: 3 },
          { type: EnemyType.VORTEX, count: 1, delay: 4 },
          { type: EnemyType.ARTILLERY, count: 1, delay: 5 },
          { type: EnemyType.FODDER, count: 4, delay: 7 },
        ],
        difficultyMult: 1.35,
        bonusScore: 800,
      },
      // Wave 6: The Juggernaut — introducing BRUTE
      {
        number: 6,
        name: 'THE JUGGERNAUT',
        subtitle: 'Something heavy this way comes',
        enemies: [
          { type: EnemyType.FODDER, count: 8, delay: 0 },
          { type: EnemyType.BRUTE, count: 1, delay: 2 },
          { type: EnemyType.WRAITH, count: 3, delay: 3 },
          { type: EnemyType.FODDER, count: 5, delay: 5 },
          { type: EnemyType.ARTILLERY, count: 2, delay: 7 },
        ],
        difficultyMult: 1.5,
        bonusScore: 1000,
      },
      // Wave 7: Full roster — everything hunts you; IGNI drops the EMBER key.
      {
        number: 7,
        name: 'THE HUNT',
        subtitle: 'Every archetype hunts you',
        enemies: [
          { type: EnemyType.ARTILLERY, count: 3, delay: 0 },
          { type: EnemyType.WRAITH, count: 4, delay: 1 },
          { type: EnemyType.FODDER, count: 10, delay: 2 },
          { type: EnemyType.BRUTE, count: 2, delay: 4 },
          { type: EnemyType.IGNI, count: 1, delay: 5 },
          { type: EnemyType.FODDER, count: 5, delay: 7 },
        ],
        difficultyMult: 1.7,
        bonusScore: 1200,
      },
      // Wave 8: Gauntlet — relentless multi-elite pressure; FIRESTARTER drops the PYRE key.
      {
        number: 8,
        name: 'THE GAUNTLET',
        subtitle: 'Walls fall. Ghosts rise.',
        enemies: [
          { type: EnemyType.FODDER, count: 8, delay: 0 },
          { type: EnemyType.BRUTE, count: 2, delay: 1 },
          { type: EnemyType.WRAITH, count: 5, delay: 2 },
          { type: EnemyType.ARTILLERY, count: 3, delay: 4 },
          { type: EnemyType.FIRESTARTER, count: 1, delay: 5 },
          { type: EnemyType.INFILTRATOR, count: 1, delay: 6 },
          { type: EnemyType.FODDER, count: 6, delay: 8 },
        ],
        difficultyMult: 1.9,
        bonusScore: 1500,
      },
      // Wave 9: No Mercy — overwhelming force + apex predator; ARES drops the WAR key.
      {
        number: 9,
        name: 'NO MERCY',
        subtitle: 'The abyss stares back',
        enemies: [
          { type: EnemyType.FODDER, count: 12, delay: 0 },
          { type: EnemyType.WRAITH, count: 5, delay: 1 },
          { type: EnemyType.ARTILLERY, count: 4, delay: 2 },
          { type: EnemyType.INFILTRATOR, count: 1, delay: 3 },
          { type: EnemyType.BRUTE, count: 3, delay: 4 },
          { type: EnemyType.ARES, count: 1, delay: 5 },
          { type: EnemyType.APHID, count: 1, delay: 6 },
          { type: EnemyType.FODDER, count: 8, delay: 7 },
          { type: EnemyType.WRAITH, count: 3, delay: 9 },
        ],
        difficultyMult: 2.2,
        bonusScore: 2000,
      },
      // Wave 10: HELL SHOCK — everything at maximum, Jennifer arrives
      {
        number: 10,
        name: 'HELL SHOCK',
        subtitle: 'Become the meteor or become the crater',
        enemies: [
          { type: EnemyType.FODDER, count: 10, delay: 0 },
          { type: EnemyType.BRUTE, count: 3, delay: 1 },
          { type: EnemyType.WRAITH, count: 6, delay: 2 },
          { type: EnemyType.INFILTRATOR, count: 1, delay: 3 },
          { type: EnemyType.ARTILLERY, count: 4, delay: 4 },
          { type: EnemyType.JENNIFER, count: 1, delay: 5 },
          { type: EnemyType.SASQUATCH, count: 1, delay: 6 },
          { type: EnemyType.APHID, count: 1, delay: 6.5 },
          { type: EnemyType.FODDER, count: 12, delay: 7 },
          { type: EnemyType.BRUTE, count: 2, delay: 9 },
          { type: EnemyType.WRAITH, count: 4, delay: 11 },
        ],
        difficultyMult: 2.5,
        bonusScore: 3000,
      },
    ];
  }

  /** Select a spawn-composition modifier for a wave, or null for a clean wave. */
  private rollModifier(wave: Wave): WaveModifier | null {
    // Keep the first two waves and any boss (Jennifer) wave unmodified.
    if (wave.number < 3) return null;
    if (wave.enemies.some((g) => g.type === EnemyType.JENNIFER)) return null;
    // ~55% of eligible waves carry a modifier.
    if (Math.random() > 0.55) return null;
    let pool = SPAWN_MODIFIERS;
    if (this.lastModifierId) pool = SPAWN_MODIFIERS.filter((m) => m.id !== this.lastModifierId);
    const mod = pool[Math.floor(Math.random() * pool.length)];
    this.lastModifierId = mod.id;
    return mod;
  }

  getCurrentModifier(): WaveModifier | null {
    return this.currentModifier;
  }

  getCurrentWave(): Wave | null {
    if (this.currentWaveIndex >= this.waves.length) return null;
    return this.waves[this.currentWaveIndex];
  }

  startWave(diffProfile?: DifficultyProfile) {
    const wave = this.getCurrentWave();
    if (!wave) return;

    this.waveTimer = 0;
    this.spawnQueue = [];
    this.enemiesAliveThisWave = 0;
    this.enemiesSpawnedThisWave = 0;
    this.totalEnemiesThisWave = 0;
    this.spawnGapT = 0;
    this.waveActive = true;

    const spawnMult = diffProfile?.spawnCountMult ?? 1;
    const fodderMult = diffProfile?.fodderDensityMult ?? 1;

    // ===== Spawn Composition modifier selection =====
    // Roll a themed twist on this wave's spawn table. Early waves stay clean so
    // the core loop is taught unmodified; boss waves (Jennifer) are never
    // mutated so the set-piece reads as authored. Never repeat back-to-back.
    this.currentModifier = this.rollModifier(wave);
    const spawnTable: WaveEnemy[] = this.currentModifier
      ? this.currentModifier.apply(wave.enemies.map((g) => ({ ...g })))
      : wave.enemies;

    // Build spawn queue
    for (const group of spawnTable) {
      // Apply difficulty multipliers to counts
      let count = group.count;
      if (group.type === EnemyType.FODDER) {
        count = Math.max(1, Math.round(count * spawnMult * fodderMult));
      } else if (group.type !== EnemyType.INFILTRATOR) {
        // Scale non-fodder, non-infiltrator by general spawn mult
        count = Math.max(1, Math.round(count * spawnMult));
      }
      // Infiltrator count is always 1 (hard cap enforced in engine)
      // STAGE 2 — the old action-density crowd multiplier is gone.

      // ===== ARRIVAL CUTTING (Stage 2) =====
      // Singles by default, staggered EP.spawnInterval apart. FODDER/STINGER have an
      // EP.swarmChance roll to arrive as one small swarm of EP.swarmSize instead.
      let i = 0;
      let packOrdinal = 0;
      while (i < count) {
        const remaining = count - i;
        const P = this.pacing;
        const swarm = SWARM_TYPES.has(group.type) && remaining >= 2 && Math.random() < P.swarmChance;
        const want = P.swarmMin + Math.floor(Math.random() * (P.swarmMax - P.swarmMin + 1));
        const size = swarm ? Math.min(want, remaining) : 1;
        const packId = size > 1 ? this.nextPackId++ : 0;
        const packBase = group.delay + packOrdinal * P.spawnInterval;
        for (let m = 0; m < size; m++) {
          this.spawnQueue.push({
            type: group.type,
            spawnAt: packBase + m * 0.06,
            packId,
            packIndex: m,
            packSize: size,
          });
          this.totalEnemiesThisWave++;
        }
        i += size;
        packOrdinal++;
      }
    }

    // Sort by spawn time
    this.spawnQueue.sort((a, b) => a.spawnAt - b.spawnAt);
  }

  update(dt: number, gate?: SpawnGate): SpawnOrder[] {
    if (!this.waveActive) return [];

    this.waveTimer += dt;
    const toSpawn: SpawnOrder[] = [];
    if (this.spawnGapT > 0) { this.spawnGapT -= dt; return toSpawn; }

    // STAGE 2 — at most ONE arrival (a single, or a swarm as a unit) per gap. The first
    // due arrival the gate admits lands; held ones wait in order (concurrency/heavy caps).
    for (let k = 0; k < this.spawnQueue.length; k++) {
      const head = this.spawnQueue[k];
      if (head.spawnAt > this.waveTimer) break;
      if (head.packIndex > 0) continue; // siblings ride with their leader
      if (gate && !gate(head.type, head.packSize)) continue;
      const members = head.packId > 0 ? this.spawnQueue.filter((q) => q.packId === head.packId) : [head];
      this.spawnQueue = this.spawnQueue.filter((q) => !members.includes(q));
      for (const m of members) {
        toSpawn.push({ type: m.type, packId: m.packId, packIndex: m.packIndex, packSize: m.packSize });
        this.enemiesSpawnedThisWave++;
        this.enemiesAliveThisWave++;
      }
      this.spawnGapT = this.pacing.spawnInterval;
      break;
    }

    return toSpawn;
  }

  /** Reserve a slot for an out-of-queue spawn (skirmish beast) so the wave
   *  can't clear before it arrives. Pair with commitExtraSpawn(). */
  reserveExtraSpawn() {
    if (this.waveActive) this.totalEnemiesThisWave++;
  }

  commitExtraSpawn() {
    this.enemiesSpawnedThisWave++;
    this.enemiesAliveThisWave++;
  }

  onEnemyKilled() {
    this.enemiesAliveThisWave = Math.max(0, this.enemiesAliveThisWave - 1);
  }

  isWaveComplete(): boolean {
    return (
      this.waveActive &&
      this.spawnQueue.length === 0 &&
      this.enemiesAliveThisWave <= 0 &&
      this.enemiesSpawnedThisWave >= this.totalEnemiesThisWave
    );
  }

  advanceWave() {
    this.currentWaveIndex++;
    this.waveActive = false;
  }

  isAllWavesComplete(): boolean {
    return this.currentWaveIndex >= this.waves.length;
  }

  getProgress(): { current: number; total: number } {
    return { current: this.currentWaveIndex + 1, total: this.waves.length };
  }

  // Generate infinite scaling waves beyond wave 10
  generateEndlessWave(): Wave {
    const waveNum = this.currentWaveIndex + 1;
    const baseFodder = 12 + waveNum * 2;
    const baseArtillery = 2 + Math.floor(waveNum / 2);
    const baseWraith = 3 + Math.floor(waveNum / 2);
    const baseBrute = 1 + Math.floor(waveNum / 3);
    const mult = 2.0 + waveNum * 0.15; // Dash-Chain pass — gentler escalation (was 0.25/wave)

    return {
      number: waveNum,
      name: `HELL WAVE ${waveNum}`,
      subtitle: 'The abyss deepens',
      enemies: [
        { type: EnemyType.FODDER, count: baseFodder, delay: 0 },
        { type: EnemyType.WRAITH, count: baseWraith, delay: 1 },
        { type: EnemyType.ARTILLERY, count: baseArtillery, delay: 3 },
        { type: EnemyType.BRUTE, count: Math.max(1, baseBrute), delay: 5 },
        ...(waveNum >= 8 ? [{ type: EnemyType.INFILTRATOR, count: 1, delay: 6 }] : []),
        // SC-4 majors — RARE solo appearances in endless waves (engine caps to 1 alive each).
        ...(Math.random() < 0.45 ? [{ type: EnemyType.VORTEX, count: 1, delay: 2 }] : []),
        ...(Math.random() < 0.4 ? [{ type: EnemyType.IGNI, count: 1, delay: 4 }] : []),
        ...(Math.random() < 0.35 ? [{ type: EnemyType.FIRESTARTER, count: 1, delay: 6 }] : []),
        ...(Math.random() < 0.3 ? [{ type: EnemyType.ARES, count: 1, delay: 7 }] : []),
        // SC-5 majors — SASQUATCH (rare juggernaut), APHID (pack swarmers)
        ...(Math.random() < 0.3 ? [{ type: EnemyType.SASQUATCH, count: 1, delay: 3 }] : []),
        ...(Math.random() < 0.5 ? [{ type: EnemyType.APHID, count: 1, delay: 5 }] : []),
        ...(waveNum >= 12 ? [{ type: EnemyType.JENNIFER, count: 1, delay: 8 }] : []),
        { type: EnemyType.FODDER, count: Math.floor(baseFodder * 0.5), delay: 9 },
        { type: EnemyType.WRAITH, count: Math.max(1, baseWraith - 1), delay: 11 },
      ],
      difficultyMult: mult,
      bonusScore: 1000 + waveNum * 500,
    };
  }
}
