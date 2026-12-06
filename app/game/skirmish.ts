// =====================================================
// SKIRMISH MODE — World Topology (Phase 1 foundation)
// =====================================================
// HELLSHOCK's endless open-world. A 3x-scale battlefield carved into a
// 4-col x 3-row grid of themed zones. Zones bias ambient density, threat,
// and visual tint — the connective tissue the SkirmishDirector (Phase 2)
// and Council system (Phase 3) build on top of.
//
// DESIGN LAW: zones shape WHERE aggression happens. Open flats let the
// player breathe and rebuild momentum; trenches and basins concentrate
// danger so predation pays out. The world should always pull a confident
// player deeper toward the Citadel — "consume Hell before Hell consumes you."

import { GAME_CONSTANTS as GC } from './asset-config';

export enum ZoneType {
  ASH_FLATS = 'ASH_FLATS',         // open, low density — recovery & momentum lanes
  SMELTING_YARDS = 'SMELTING_YARDS', // industrial, medium density
  BONE_TRENCHES = 'BONE_TRENCHES', // choke corridors — pressure cookers
  FURNACE_BASIN = 'FURNACE_BASIN', // council territory — high reward
  BLACK_CITADEL = 'BLACK_CITADEL', // late escalation — apex danger
}

export interface ZoneDef {
  type: ZoneType;
  name: string;
  subtitle: string;
  /** Ambient spawn weighting (1 = baseline). */
  densityMult: number;
  /** Extra threat contribution while the player lingers here. */
  threatBias: number;
  /** Accent color for HUD label + subtle floor tint. */
  accent: string;
  /** Faint floor wash tint (rgba). */
  floorTint: string;
  /** Deterministic texture motif painted across this zone's floor. */
  motif: 'ASH' | 'INDUSTRIAL' | 'BONE' | 'MOLTEN' | 'RUNE';
  /** Base rgb (no alpha) for the radial colour wash pooled at the zone centre. */
  washColor: string;
  /** rgba for the grime/speck/crack motif marks. */
  motifColor: string;
  /** rgba for hot accent marks (embers / molten veins / rune glow). */
  glowColor: string;
}

export const ZONE_DEFS: Record<ZoneType, ZoneDef> = {
  [ZoneType.ASH_FLATS]: {
    type: ZoneType.ASH_FLATS,
    name: 'ASH FLATS',
    subtitle: 'Open ground',
    densityMult: 0.6,
    threatBias: 0.0,
    accent: '#C9B89A',
    floorTint: 'rgba(180, 150, 110, 0.05)',
    motif: 'ASH',
    washColor: '150, 126, 92',
    motifColor: 'rgba(190, 170, 140, 0.06)',
    glowColor: 'rgba(220, 150, 90, 0.05)',
  },
  [ZoneType.SMELTING_YARDS]: {
    type: ZoneType.SMELTING_YARDS,
    name: 'SMELTING YARDS',
    subtitle: 'Industrial sprawl',
    densityMult: 1.0,
    threatBias: 0.15,
    accent: '#FF8C42',
    floorTint: 'rgba(255, 120, 40, 0.05)',
    motif: 'INDUSTRIAL',
    washColor: '150, 70, 28',
    motifColor: 'rgba(60, 40, 30, 0.10)',
    glowColor: 'rgba(255, 140, 50, 0.08)',
  },
  [ZoneType.BONE_TRENCHES]: {
    type: ZoneType.BONE_TRENCHES,
    name: 'BONE TRENCHES',
    subtitle: 'Choke corridors',
    densityMult: 1.25,
    threatBias: 0.3,
    accent: '#D8D0C0',
    floorTint: 'rgba(200, 195, 180, 0.045)',
    motif: 'BONE',
    washColor: '120, 116, 104',
    motifColor: 'rgba(216, 208, 192, 0.07)',
    glowColor: 'rgba(200, 90, 70, 0.05)',
  },
  [ZoneType.FURNACE_BASIN]: {
    type: ZoneType.FURNACE_BASIN,
    name: 'FURNACE BASIN',
    subtitle: 'Council ground',
    densityMult: 1.1,
    threatBias: 0.45,
    accent: '#FF4500',
    floorTint: 'rgba(255, 69, 0, 0.07)',
    motif: 'MOLTEN',
    washColor: '170, 50, 0',
    motifColor: 'rgba(40, 16, 8, 0.12)',
    glowColor: 'rgba(255, 90, 20, 0.16)',
  },
  [ZoneType.BLACK_CITADEL]: {
    type: ZoneType.BLACK_CITADEL,
    name: 'BLACK CITADEL',
    subtitle: 'The throne approach',
    densityMult: 1.4,
    threatBias: 0.7,
    accent: '#B026FF',
    floorTint: 'rgba(120, 20, 160, 0.07)',
    motif: 'RUNE',
    washColor: '92, 30, 130',
    motifColor: 'rgba(40, 20, 55, 0.12)',
    glowColor: 'rgba(176, 38, 255, 0.13)',
  },
};

// 3 rows x 4 cols. Center cell (row 1, col 2 for a 7200x4800 world) is Ash
// Flats so the player spawns with room to breathe; the Black Citadel sits in
// the far corner as the deep-end pull.
const ZONE_GRID: ZoneType[][] = [
  [ZoneType.BONE_TRENCHES, ZoneType.SMELTING_YARDS, ZoneType.FURNACE_BASIN, ZoneType.BLACK_CITADEL],
  [ZoneType.SMELTING_YARDS, ZoneType.ASH_FLATS, ZoneType.ASH_FLATS, ZoneType.FURNACE_BASIN],
  [ZoneType.ASH_FLATS, ZoneType.SMELTING_YARDS, ZoneType.BONE_TRENCHES, ZoneType.SMELTING_YARDS],
];

// ===== COUNCILS — Phase 3: Dormant Elite Clusters =====
// Councils are pre-placed groups of elite enemies at fixed world positions.
// They start DORMANT. When the player enters detection range, they ACTIVATE
// and start spawning their roster. They REINFORCE periodically until cleared.
// DESIGN LAW: councils are the real combat encounters. Ambient spawns are fuel.

export type CouncilState = 'DORMANT' | 'ACTIVE' | 'CLEARED';

export interface CouncilDef {
  id: string;
  name: string;
  /** World position (center of the cluster). */
  x: number;
  y: number;
  /** Enemy roster: spawned on activation + used for reinforcements. */
  roster: { type: string; count: number }[]; // type is EnemyType string
  /** Optional: minimum threat required before this council can activate. */
  minThreat: number;
}

export interface CouncilInstance {
  def: CouncilDef;
  state: CouncilState;
  /** IDs of enemies currently alive that belong to this council. */
  aliveEnemyIds: Set<number>;
  /** Timer for reinforcement waves. */
  reinforceTimer: number;
  /** Total enemies spawned (initial + reinforcements). */
  totalSpawned: number;
  /** Total enemies killed from this council. */
  totalKilled: number;
}

/** Pre-defined council placements for the standard 7200×4800 world.
 *  Each sits in a dangerous zone, pulling the player away from the safe center. */
export function generateCouncils(): CouncilDef[] {
  // Cell dimensions: 1800 × 1600
  return [
    {
      id: 'furnace_council',
      name: 'FURNACE WARBAND',
      x: 4500, y: 800, // Furnace Basin (row 0, col 2)
      roster: [
        { type: 'IGNI', count: 1 },       // SC-4 anchor — heavy shotgunner, fire-forged
        { type: 'BRUTE', count: 2 },
        { type: 'ARTILLERY', count: 2 },
        { type: 'FODDER', count: 3 },
      ],
      minThreat: 0,
    },
    {
      id: 'trench_council',
      name: 'TRENCH AMBUSHERS',
      x: 900, y: 800, // Bone Trenches (row 0, col 0)
      roster: [
        { type: 'VORTEX', count: 1 },     // SC-4 anchor — shielded burst cannon, precise ambush
        { type: 'WRAITH', count: 2 },
        { type: 'INFILTRATOR', count: 1 },
        { type: 'FODDER', count: 3 },
      ],
      minThreat: 300,
    },
    {
      id: 'citadel_council',
      name: 'CITADEL GUARD',
      x: 6300, y: 800, // Black Citadel (row 0, col 3)
      roster: [
        { type: 'FIRESTARTER', count: 1 }, // SC-4 apex — heavy flame tank
        { type: 'ARES', count: 1 },        // SC-4 apex — elite duelist
        { type: 'BRUTE', count: 2 },
        { type: 'WRAITH', count: 1 },
        { type: 'ARTILLERY', count: 2 },
      ],
      minThreat: 1500,
    },
    {
      id: 'maw_council',
      name: 'THE MAW',
      x: 6300, y: 2400, // Furnace Basin (row 1, col 3) — deep-run apex ground
      roster: [
        { type: 'SASQUATCH', count: 1 },  // SC-5 anchor — juggernaut, persistent pressure
        { type: 'BRUTE', count: 2 },
        { type: 'ARTILLERY', count: 2 },
        { type: 'WRAITH', count: 1 },
      ],
      minThreat: 2200,
    },
  ];
}

export interface ZoneCell {
  col: number;
  row: number;
  def: ZoneDef;
  cx: number; // world-space center
  cy: number;
  x: number;  // world-space top-left
  y: number;
  w: number;
  h: number;
}

/**
 * WorldTopology — the static zone map for a Skirmish run.
 * Pure spatial lookup; no per-frame state. The director queries zoneAt()
 * for spawn weighting and the renderer queries the grid for floor tinting.
 */
export class WorldTopology {
  readonly width: number;
  readonly height: number;
  readonly cols: number;
  readonly rows: number;
  readonly cellW: number;
  readonly cellH: number;

  constructor() {
    this.width = GC.SKIRMISH_WORLD_WIDTH;
    this.height = GC.SKIRMISH_WORLD_HEIGHT;
    this.cols = GC.SKIRMISH_ZONE_COLS;
    this.rows = GC.SKIRMISH_ZONE_ROWS;
    this.cellW = this.width / this.cols;
    this.cellH = this.height / this.rows;
  }

  /** Clamp a world coordinate to a valid grid column/row. */
  private colRowAt(x: number, y: number): [number, number] {
    const col = Math.max(0, Math.min(this.cols - 1, Math.floor(x / this.cellW)));
    const row = Math.max(0, Math.min(this.rows - 1, Math.floor(y / this.cellH)));
    return [col, row];
  }

  /** Zone definition at a world position. */
  zoneAt(x: number, y: number): ZoneDef {
    const [col, row] = this.colRowAt(x, y);
    return ZONE_DEFS[ZONE_GRID[row][col]];
  }

  /** Full cell (with world geometry) at a world position. */
  cellAt(x: number, y: number): ZoneCell {
    const [col, row] = this.colRowAt(x, y);
    return this.cell(col, row);
  }

  cell(col: number, row: number): ZoneCell {
    const def = ZONE_DEFS[ZONE_GRID[row][col]];
    const x = col * this.cellW;
    const y = row * this.cellH;
    return {
      col, row, def, x, y, w: this.cellW, h: this.cellH,
      cx: x + this.cellW / 2, cy: y + this.cellH / 2,
    };
  }

  /** All cells, row-major. Used by the renderer to tint the floor. */
  allCells(): ZoneCell[] {
    const out: ZoneCell[] = [];
    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        out.push(this.cell(col, row));
      }
    }
    return out;
  }

  /** Recommended spawn point for the player: center of the central Ash Flats. */
  playerSpawn(): { x: number; y: number } {
    return { x: this.width / 2, y: this.height / 2 };
  }
}
