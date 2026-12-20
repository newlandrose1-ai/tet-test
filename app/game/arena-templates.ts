// ============================================================================
// HELLSHOCK — Procedural Arena Templates (Slice B)
// ----------------------------------------------------------------------------
// A library of hand-authored arena layouts, one selected per encounter. Each
// template is a deliberate "rules of engagement" — a distinct tactical identity
// that reshapes how the aggression-survival loop plays out. Randomness lives in
// SELECTION, never in the layout itself, so every arena is intentional.
//
// Doctrine: variety comes from controlled constraint. Every template must give
// the predator dash-through kill lanes, fodder funnels, and flank routes for the
// Infiltrator — cover that ENABLES aggression, never rewards camping.
//
// All wall positions are expressed as offsets (dx, dy) from the arena CENTER.
// The engine adds the center + resolves material HP / explosive / support refs.
// ============================================================================

import { MaterialType } from './types';

export interface WallSpec {
  dx: number;              // x offset from arena center (top-left corner)
  dy: number;              // y offset from arena center (top-left corner)
  w: number;
  h: number;
  material: MaterialType;
  explosive?: boolean;     // fills explosionRadius/Damage from GAME_CONSTANTS
  ref?: string;            // names this wall so others can depend on it
  supportRef?: string;     // this wall collapses when the ref'd wall dies
}

// ---------------------------------------------------------------------------
// MISSION BLOCKOUT LAYER (Build 4 — "My Bad Days")
// Elevates a raw arena layout into a mission blockout by adding the two
// spatial elements the baseline gate requires beyond destructibles:
//   - Duel Anchors: explicit floor geometry designed to bait / stage the
//     Infiltrator 1v1. The duel composer spawns the mirror at the anchor best
//     positioned relative to the player, so duels read as authored, not random.
//   - Story Props: non-colliding ground decals that carry the notebook-era
//     narrative into the arena floor (wrecks, bone piles, shrines, Pa markers,
//     scorch scars). Pure presentation; they never block movement or fire.
// ---------------------------------------------------------------------------

export type DuelAnchorKind = 'OPEN' | 'CHOKE';
export interface DuelAnchor {
  dx: number;              // x offset from arena center
  dy: number;              // y offset from arena center
  r: number;               // radius of the staging zone
  kind: DuelAnchorKind;    // OPEN = clean floor for a pure mirror; CHOKE = bait into a lane
}

export type PropKind = 'WRECK' | 'BONES' | 'SHRINE' | 'PA_MARKER' | 'SCORCH';
export interface MissionProp {
  dx: number;              // x offset from arena center
  dy: number;              // y offset from arena center
  kind: PropKind;
  rot?: number;            // optional rotation (radians) for placement variety
  scale?: number;          // optional size multiplier (default 1)
}

// ---------------------------------------------------------------------------
// ENCOUNTER SCRIPT LAYER (Build 4 — "My Bad Days", Slice 2)
// The final baseline-gate element: a mission is not a wave, it is an authored
// SEQUENCE. Each script is an ordered set of beats that fire at progression
// triggers (mission start, elapsed time, kill count, or survivors remaining).
// Beats reframe the moment — notebook-era intel whiplash, a scripted 1v1 at a
// duel anchor, or a tactile shake cue — so the same arena plays as a story,
// not a shooting gallery.
//
// Doctrine: intel must PUSH the player forward into aggression, never invite
// them to wait. Beats are pure orchestration layered on top of the existing
// wave; they never touch wave-clear accounting.
// ---------------------------------------------------------------------------

export type BeatTrigger =
  | { on: 'start' }               // the instant the mission begins
  | { on: 'time'; t: number }     // t seconds into the encounter
  | { on: 'kills'; n: number }    // after n confirmed kills this encounter
  | { on: 'remaining'; n: number }; // when n or fewer foes are left alive

export type IntelTone = 'CALM' | 'DREAD' | 'RAGE';

export type BeatEffect =
  | { kind: 'intel'; title: string; line: string; tone?: IntelTone }
  | { kind: 'duel' }              // stage a scripted mirror at the best anchor
  | { kind: 'shake'; power: number }; // tactile whiplash punctuation

export interface EncounterBeat {
  trigger: BeatTrigger;
  effect: BeatEffect;
}

export interface EncounterScript {
  objective: string;              // persistent mission framing line (notebook margin)
  beats: EncounterBeat[];
}

export interface ArenaTemplate {
  id: string;
  name: string;
  doctrine: string;        // Systems Intelligence one-liner (the intended problem)
  walls: WallSpec[];
  duelAnchors?: DuelAnchor[];  // authored 1v1 staging zones (mission blockout)
  props?: MissionProp[];       // narrative ground decals (mission blockout)
  encounter?: EncounterScript; // authored beat sequence (mission blockout, Slice 2)
}

const M = MaterialType;

// ---------------------------------------------------------------------------
// 1. THE CROSSROADS — structured rebuild (mobile/arena pass). Same core footprint
//    and materials as before, but every piece now has a job instead of scatter.
//    Sizing (verified from GAME_CONSTANTS): tank Ø40 (PLAYER_RADIUS 20), dash ≈163 px
//    (860 px/s × 0.19 s). Main mouths ≥200 px (dash + body), flank seams ≥106 px
//    (≥2.5 tank widths). No closed pockets — enemies steer straight and slide, so
//    every concave face opens toward the courtyard or a lane. (Layout PROPOSED.)
//    Backbone: a COURTYARD around spawn framed by four corner L-bastions → four
//    mouths (N/S 300 px, E/W 200 px) = the crossing. A RING road runs outside the
//    bastions. EXPOSED route = straight N–S through the courtyard. PROTECTED flank =
//    the north line (staggered concrete/metal) — longer, shielded from the yard.
//    EAST pocket = hard metal/concrete (holds). WEST pocket = wood (breaks → opens
//    the west mouth sightline). SOUTH = glass + wood + supported beam: breakable
//    cover that opens crossings when shot out; the ring stays connected regardless.
// ---------------------------------------------------------------------------
const CROSSROADS: ArenaTemplate = {
  id: 'CROSSROADS',
  name: 'THE CROSSROADS',
  doctrine: 'Four approach lanes; every flank is a knife’s edge.',
  walls: [
    // COURTYARD bastions — corner Ls frame the yard; concave side faces spawn.
    { dx: -300, dy: -210, w: 150, h: 24, material: M.CONCRETE },   // NW
    { dx: -300, dy: -210, w: 24, h: 110, material: M.CONCRETE },
    { dx: 150, dy: -210, w: 150, h: 24, material: M.CONCRETE },    // NE
    { dx: 276, dy: -210, w: 24, h: 110, material: M.CONCRETE },
    { dx: -300, dy: 186, w: 150, h: 24, material: M.CONCRETE },    // SW
    { dx: -300, dy: 100, w: 24, h: 110, material: M.CONCRETE },
    { dx: 150, dy: 186, w: 150, h: 24, material: M.CONCRETE },     // SE
    { dx: 276, dy: 100, w: 24, h: 110, material: M.CONCRETE },
    // NORTH protected flank — staggered line shields the lane from the yard.
    { dx: -400, dy: -340, w: 180, h: 24, material: M.CONCRETE },
    { dx: -60, dy: -370, w: 120, h: 24, material: M.METAL },        // caps the N mouth sightline
    { dx: 220, dy: -340, w: 200, h: 24, material: M.CONCRETE },
    // EAST pocket — hard cover. Staggered block protects the E-mouth crossing.
    { dx: 410, dy: -60, w: 56, h: 56, material: M.METAL },
    { dx: 560, dy: -250, w: 24, h: 140, material: M.CONCRETE },
    { dx: 560, dy: 110, w: 24, h: 110, material: M.CONCRETE },
    { dx: 420, dy: 120, w: 28, h: 28, material: M.EXPLOSIVE, explosive: true }, // pocket bait
    // WEST pocket — breakable. Wood screen guards the W mouth; break it to open the lane.
    { dx: -470, dy: -70, w: 24, h: 140, material: M.WOOD },
    { dx: -620, dy: -240, w: 140, h: 24, material: M.CONCRETE },
    { dx: -620, dy: 216, w: 140, h: 24, material: M.CONCRETE },
    { dx: -620, dy: 40, w: 28, h: 28, material: M.EXPLOSIVE, explosive: true }, // pocket bait
    // SOUTH exposed approach — breakable cover splits the S mouth into two crossings.
    { dx: -380, dy: 340, w: 140, h: 20, material: M.GLASS },
    { dx: -12, dy: 320, w: 24, h: 100, material: M.WOOD },
    { dx: 400, dy: 300, w: 30, h: 30, material: M.METAL, ref: 'pillarSE' },
    { dx: 260, dy: 330, w: 140, h: 22, material: M.CONCRETE, supportRef: 'pillarSE' },
  ],
  duelAnchors: [
    { dx: 510, dy: 30, r: 70, kind: 'CHOKE' },    // east pocket — bait into the hard cover
    { dx: 0, dy: -470, r: 100, kind: 'OPEN' },    // beyond the north flank line
  ],
  props: [
    { dx: -560, dy: -120, kind: 'WRECK', rot: 0.4 },
    { dx: 150, dy: 440, kind: 'BONES' },
    { dx: 40, dy: 40, kind: 'PA_MARKER' },
    { dx: 434, dy: 134, kind: 'SCORCH', scale: 1.1 },
    { dx: -606, dy: 54, kind: 'SCORCH', scale: 1.1 },
  ],
};

// ---------------------------------------------------------------------------
// 2. THE WARREN — dense, tight cover. Intimate close-quarters predation.
//    Short walls form narrow lanes; nowhere is far. Dash-through kills reign.
// ---------------------------------------------------------------------------
const WARREN: ArenaTemplate = {
  id: 'WARREN',
  name: 'THE WARREN',
  doctrine: 'Tight warrens reward the dash-through kill — nowhere far to run.',
  walls: [
    // Upper cluster
    { dx: -300, dy: -320, w: 120, h: 22, material: M.CONCRETE },
    { dx: 60, dy: -320, w: 140, h: 22, material: M.CONCRETE },
    { dx: -380, dy: -300, w: 22, h: 120, material: M.WOOD },
    { dx: 360, dy: -320, w: 22, h: 120, material: M.WOOD },
    // Mid pockets
    { dx: -260, dy: -120, w: 22, h: 120, material: M.CONCRETE },
    { dx: -160, dy: -120, w: 120, h: 22, material: M.CONCRETE },
    { dx: 180, dy: -120, w: 22, h: 120, material: M.CONCRETE },
    { dx: 60, dy: -160, w: 120, h: 22, material: M.WOOD },
    // Glass LOS breaks
    { dx: -120, dy: -40, w: 18, h: 90, material: M.GLASS },
    { dx: 260, dy: 140, w: 18, h: 90, material: M.GLASS },
    // Center-adjacent (spawn stays clear via clearSpawnArea)
    { dx: -200, dy: 80, w: 120, h: 22, material: M.CONCRETE },
    { dx: 120, dy: 60, w: 22, h: 120, material: M.CONCRETE },
    { dx: -40, dy: 180, w: 140, h: 22, material: M.WOOD },
    // Lower cluster
    { dx: -360, dy: 260, w: 22, h: 130, material: M.CONCRETE },
    { dx: -300, dy: 360, w: 140, h: 22, material: M.CONCRETE },
    { dx: 200, dy: 300, w: 22, h: 120, material: M.CONCRETE },
    { dx: 120, dy: 380, w: 150, h: 22, material: M.WOOD },
    // Corner explosive pocket
    { dx: 330, dy: -40, w: 28, h: 28, material: M.EXPLOSIVE, explosive: true },
  ],
  duelAnchors: [
    { dx: 0, dy: -40, r: 90, kind: 'CHOKE' },     // tight center pocket — forced knife-fight
    { dx: -30, dy: 250, r: 90, kind: 'CHOKE' },   // lower warren pocket
  ],
  props: [
    { dx: -340, dy: -290, kind: 'WRECK', rot: -0.6 },
    { dx: 300, dy: 340, kind: 'BONES', scale: 0.9 },
    { dx: -30, dy: -40, kind: 'PA_MARKER' },
    { dx: 250, dy: -180, kind: 'SCORCH' },
  ],
};

// ---------------------------------------------------------------------------
// 3. THE PIT — open killing floor, cover ringed at the perimeter.
//    Lure enemies into the open center; edges are for repositioning only.
// ---------------------------------------------------------------------------
const PIT: ArenaTemplate = {
  id: 'PIT',
  name: 'THE PIT',
  doctrine: 'An open killing floor ringed by cover — bring them into the light.',
  walls: [
    // Corner L-walls
    { dx: -560, dy: -360, w: 120, h: 22, material: M.CONCRETE },
    { dx: -560, dy: -360, w: 22, h: 120, material: M.CONCRETE },
    { dx: 440, dy: -360, w: 120, h: 22, material: M.CONCRETE },
    { dx: 538, dy: -360, w: 22, h: 120, material: M.CONCRETE },
    { dx: -560, dy: 240, w: 22, h: 120, material: M.CONCRETE },
    { dx: -560, dy: 340, w: 120, h: 22, material: M.CONCRETE },
    { dx: 440, dy: 340, w: 120, h: 22, material: M.CONCRETE },
    { dx: 538, dy: 240, w: 22, h: 120, material: M.CONCRETE },
    // Mid-edge cover slabs
    { dx: -30, dy: -360, w: 60, h: 24, material: M.METAL },
    { dx: -30, dy: 336, w: 60, h: 24, material: M.METAL },
    { dx: -560, dy: -30, w: 24, h: 60, material: M.CONCRETE },
    { dx: 536, dy: -30, w: 24, h: 60, material: M.CONCRETE },
    // Perimeter explosive barrels
    { dx: -500, dy: -300, w: 28, h: 28, material: M.EXPLOSIVE, explosive: true },
    { dx: 472, dy: 300, w: 28, h: 28, material: M.EXPLOSIVE, explosive: true },
    // Two lone pillars ringing the center (outside spawn-safe radius)
    { dx: -180, dy: -180, w: 28, h: 28, material: M.METAL },
    { dx: 160, dy: 150, w: 28, h: 28, material: M.METAL },
  ],
  duelAnchors: [
    { dx: 0, dy: 0, r: 160, kind: 'OPEN' },        // the killing floor itself
    { dx: 260, dy: -220, r: 110, kind: 'OPEN' },   // upper-right open quadrant
  ],
  props: [
    { dx: -500, dy: -300, kind: 'WRECK', rot: 0.9 },
    { dx: 470, dy: 300, kind: 'WRECK', rot: -0.3, scale: 0.85 },
    { dx: 0, dy: 0, kind: 'PA_MARKER', scale: 1.15 },
    { dx: -220, dy: 200, kind: 'BONES' },
    { dx: 220, dy: -60, kind: 'SCORCH', scale: 1.3 },
  ],
};

// ---------------------------------------------------------------------------
// 4. THE FOUNDRY — explosive/industrial. Chain-reaction risk & reward.
//    Let Hell’s own ordnance do the devouring; pillars gate the lanes.
// ---------------------------------------------------------------------------
const FOUNDRY: ArenaTemplate = {
  id: 'FOUNDRY',
  name: 'THE FOUNDRY',
  doctrine: 'Chain the barrels; let Hell’s own ordnance do the devouring.',
  walls: [
    // Barrel cluster A (upper-right)
    { dx: 300, dy: -120, w: 28, h: 28, material: M.EXPLOSIVE, explosive: true },
    { dx: 340, dy: -90, w: 28, h: 28, material: M.EXPLOSIVE, explosive: true },
    { dx: 310, dy: -60, w: 28, h: 28, material: M.EXPLOSIVE, explosive: true },
    // Barrel cluster B (lower-left)
    { dx: -360, dy: 120, w: 28, h: 28, material: M.EXPLOSIVE, explosive: true },
    { dx: -330, dy: 150, w: 28, h: 28, material: M.EXPLOSIVE, explosive: true },
    { dx: -380, dy: 170, w: 28, h: 28, material: M.EXPLOSIVE, explosive: true },
    // Barrel cluster C (lower-center)
    { dx: 120, dy: 300, w: 28, h: 28, material: M.EXPLOSIVE, explosive: true },
    { dx: 160, dy: 320, w: 28, h: 28, material: M.EXPLOSIVE, explosive: true },
    // Metal pillars with dependent concrete supports
    { dx: -200, dy: -260, w: 34, h: 34, material: M.METAL, ref: 'foundryP1' },
    { dx: -240, dy: -220, w: 120, h: 22, material: M.CONCRETE, supportRef: 'foundryP1' },
    { dx: 260, dy: 220, w: 34, h: 34, material: M.METAL, ref: 'foundryP2' },
    { dx: 230, dy: 260, w: 120, h: 22, material: M.CONCRETE, supportRef: 'foundryP2' },
    // Structural cover
    { dx: -420, dy: -300, w: 120, h: 22, material: M.CONCRETE },
    { dx: 360, dy: -300, w: 22, h: 120, material: M.METAL },
    { dx: -420, dy: 300, w: 22, h: 120, material: M.METAL },
    { dx: 380, dy: -40, w: 22, h: 120, material: M.CONCRETE },
    // Glass LOS breaks
    { dx: -100, dy: -160, w: 18, h: 90, material: M.GLASS },
    { dx: 80, dy: 120, w: 18, h: 90, material: M.GLASS },
  ],
  duelAnchors: [
    { dx: 0, dy: 40, r: 130, kind: 'OPEN' },       // central floor between barrel clusters
    { dx: -220, dy: -80, r: 100, kind: 'OPEN' },   // west open bay
  ],
  props: [
    { dx: -420, dy: -300, kind: 'WRECK', rot: 1.2 },
    { dx: 300, dy: -120, kind: 'SCORCH', scale: 1.4 },
    { dx: -360, dy: 150, kind: 'SCORCH', scale: 1.4 },
    { dx: 0, dy: 40, kind: 'PA_MARKER' },
    { dx: 140, dy: 300, kind: 'BONES', scale: 0.8 },
  ],
};

// ---------------------------------------------------------------------------
// 5. THE GAUNTLET — parallel corridors. Linear predation lanes.
//    Commit to the charge or be flanked; chicanes break the sightlines.
// ---------------------------------------------------------------------------
const GAUNTLET: ArenaTemplate = {
  id: 'GAUNTLET',
  name: 'THE GAUNTLET',
  doctrine: 'Linear predation lanes — commit to the charge or be flanked.',
  walls: [
    // Central corridor walls (upper + lower, spawn gap in the middle)
    { dx: -140, dy: -340, w: 24, h: 240, material: M.CONCRETE },
    { dx: 116, dy: -340, w: 24, h: 240, material: M.CONCRETE },
    { dx: -140, dy: 100, w: 24, h: 240, material: M.CONCRETE },
    { dx: 116, dy: 100, w: 24, h: 240, material: M.CONCRETE },
    // Outer lane walls
    { dx: -420, dy: -300, w: 24, h: 300, material: M.METAL },
    { dx: 396, dy: -300, w: 24, h: 300, material: M.METAL },
    // Horizontal caps (chicanes)
    { dx: -420, dy: -300, w: 160, h: 22, material: M.CONCRETE },
    { dx: 260, dy: -300, w: 160, h: 22, material: M.CONCRETE },
    { dx: -420, dy: 280, w: 160, h: 22, material: M.CONCRETE },
    { dx: 260, dy: 280, w: 160, h: 22, material: M.CONCRETE },
    // Glass sightline breaks inside the lanes
    { dx: -280, dy: -40, w: 18, h: 100, material: M.GLASS },
    { dx: 262, dy: -40, w: 18, h: 100, material: M.GLASS },
    // Explosives at corridor mouths
    { dx: -16, dy: -360, w: 28, h: 28, material: M.EXPLOSIVE, explosive: true },
    { dx: -16, dy: 332, w: 28, h: 28, material: M.EXPLOSIVE, explosive: true },
  ],
  duelAnchors: [
    { dx: -12, dy: -10, r: 90, kind: 'CHOKE' },    // spawn corridor mouth — head-on lane duel
    { dx: -280, dy: 0, r: 90, kind: 'CHOKE' },     // west lane
  ],
  props: [
    { dx: -420, dy: -300, kind: 'BONES' },
    { dx: 396, dy: 280, kind: 'WRECK', rot: -0.8 },
    { dx: -12, dy: -10, kind: 'PA_MARKER' },
    { dx: 262, dy: -40, kind: 'SCORCH', scale: 1.1 },
  ],
};

// ---------------------------------------------------------------------------
// 6. THE MAW — a converging funnel. Stepped walls form a giant jaw that channels
//    fodder into a central grinding throat. Chain-devour paradise; teeth explode.
// ---------------------------------------------------------------------------
const MAW: ArenaTemplate = {
  id: 'MAW',
  name: 'THE MAW',
  doctrine: 'The jaws converge — feed the horde into the grind and chain.',
  walls: [
    // Left upper mandible (stepping down toward the throat)
    { dx: -520, dy: -340, w: 150, h: 22, material: M.CONCRETE },
    { dx: -400, dy: -258, w: 120, h: 22, material: M.CONCRETE },
    { dx: -300, dy: -176, w: 110, h: 22, material: M.CONCRETE },
    { dx: -212, dy: -96, w: 100, h: 22, material: M.WOOD },
    // Right upper mandible (mirror)
    { dx: 370, dy: -340, w: 150, h: 22, material: M.CONCRETE },
    { dx: 280, dy: -258, w: 120, h: 22, material: M.CONCRETE },
    { dx: 190, dy: -176, w: 110, h: 22, material: M.CONCRETE },
    { dx: 112, dy: -96, w: 100, h: 22, material: M.WOOD },
    // The teeth — explosive charges at the funnel mouth
    { dx: -128, dy: -44, w: 28, h: 28, material: M.EXPLOSIVE, explosive: true },
    { dx: 100, dy: -44, w: 28, h: 28, material: M.EXPLOSIVE, explosive: true },
    // Lower holding pens (metal pillars gate the flanks; supports collapse on kill)
    { dx: -360, dy: 200, w: 32, h: 32, material: M.METAL, ref: 'mawP1' },
    { dx: -400, dy: 240, w: 120, h: 22, material: M.CONCRETE, supportRef: 'mawP1' },
    { dx: 320, dy: 200, w: 32, h: 32, material: M.METAL, ref: 'mawP2' },
    { dx: 288, dy: 240, w: 120, h: 22, material: M.CONCRETE, supportRef: 'mawP2' },
    // Glass LOS breaks flanking the throat
    { dx: -70, dy: 250, w: 18, h: 90, material: M.GLASS },
    { dx: 60, dy: 250, w: 18, h: 90, material: M.GLASS },
    // Lower cap sealing the grind
    { dx: -95, dy: 356, w: 190, h: 22, material: M.CONCRETE },
  ],
  duelAnchors: [
    { dx: -10, dy: 110, r: 100, kind: 'CHOKE' },   // the throat — forced grind duel
    { dx: 0, dy: 300, r: 120, kind: 'OPEN' },      // lower killing floor
  ],
  props: [
    { dx: -128, dy: -44, kind: 'SCORCH', scale: 1.3 },
    { dx: 100, dy: -44, kind: 'SCORCH', scale: 1.3 },
    { dx: 0, dy: 120, kind: 'BONES', scale: 1.15 },
    { dx: -360, dy: 200, kind: 'WRECK', rot: 0.5 },
    { dx: 0, dy: 300, kind: 'PA_MARKER' },
  ],
};

// ---------------------------------------------------------------------------
// 7. THE SPIRE — a broken orbit of unequal, offset barriers around an open
//    core. Deliberately asymmetric: no four cardinal spokes and no hooks all
//    curling the same way, so the layout can never read as a pinwheel symbol.
//    Orbit the offset cover; strike through the uneven gaps.
// ---------------------------------------------------------------------------
const SPIRE: ArenaTemplate = {
  id: 'SPIRE',
  name: 'THE SPIRE',
  doctrine: 'Orbit the broken ring; strike through the gaps — momentum is armor.',
  walls: [
    // Broken orbit — three unequal barrier groups, all offset from centre.
    // NW corner bastion (the only true corner L in the layout).
    { dx: -330, dy: -300, w: 190, h: 24, material: M.CONCRETE },
    { dx: -330, dy: -300, w: 24, h: 130, material: M.WOOD },
    // NE offset pillar with a westward chicane shelf.
    { dx: 210, dy: -330, w: 24, h: 170, material: M.METAL },
    { dx: 110, dy: -190, w: 124, h: 22, material: M.WOOD },
    // East shelf dropping south at its far end (hook turns against the orbit).
    { dx: 180, dy: 90, w: 230, h: 24, material: M.METAL },
    { dx: 386, dy: 90, w: 24, h: 120, material: M.CONCRETE },
    // SW long wall rising north at its west end.
    { dx: -430, dy: 250, w: 260, h: 24, material: M.CONCRETE },
    { dx: -430, dy: 130, w: 24, h: 144, material: M.WOOD },
    // Offset core pillars — spawn stays clear, sightlines stay broken.
    { dx: -150, dy: -90, w: 34, h: 34, material: M.METAL },
    { dx: 90, dy: 170, w: 34, h: 34, material: M.METAL },
    { dx: -80, dy: 300, w: 150, h: 20, material: M.WOOD },
    // Uneven glass LOS breaks.
    { dx: 330, dy: -250, w: 18, h: 110, material: M.GLASS },
    { dx: -520, dy: 20, w: 18, h: 100, material: M.GLASS },
    // Three explosive charges, deliberately not one per corner.
    { dx: -470, dy: -330, w: 28, h: 28, material: M.EXPLOSIVE, explosive: true },
    { dx: 442, dy: 302, w: 28, h: 28, material: M.EXPLOSIVE, explosive: true },
    { dx: 470, dy: -80, w: 28, h: 28, material: M.EXPLOSIVE, explosive: true },
  ],
  duelAnchors: [
    { dx: 250, dy: 250, r: 110, kind: 'OPEN' },    // SE orbit apron
    { dx: -250, dy: -250, r: 110, kind: 'OPEN' },  // NW orbit apron
  ],
  props: [
    { dx: 0, dy: -210, kind: 'PA_MARKER' },
    { dx: -470, dy: -330, kind: 'SCORCH', scale: 1.2 },
    { dx: 442, dy: 302, kind: 'BONES' },
    { dx: 250, dy: 250, kind: 'WRECK', rot: -0.5 },
    { dx: -250, dy: 200, kind: 'BONES', scale: 0.85 },
  ],
};

// ---------------------------------------------------------------------------
// 8. THE KENNEL — asymmetric. Caged pens on the west bank hoard fodder behind
//    glass; smash them open to release the meat. Open dueling ground to the east.
// ---------------------------------------------------------------------------
const KENNEL: ArenaTemplate = {
  id: 'KENNEL',
  name: 'THE KENNEL',
  doctrine: 'Break the pens — the banked meat behind the glass is yours to reap.',
  walls: [
    // West pen A (upper) — wood frame, glass gates
    { dx: -520, dy: -260, w: 160, h: 20, material: M.WOOD },
    { dx: -520, dy: -160, w: 160, h: 20, material: M.WOOD },
    { dx: -520, dy: -260, w: 20, h: 120, material: M.GLASS },
    { dx: -380, dy: -260, w: 20, h: 120, material: M.GLASS },
    // West pen B (lower)
    { dx: -520, dy: 20, w: 160, h: 20, material: M.WOOD },
    { dx: -520, dy: 140, w: 160, h: 20, material: M.WOOD },
    { dx: -520, dy: 20, w: 20, h: 140, material: M.GLASS },
    { dx: -380, dy: 20, w: 20, h: 140, material: M.GLASS },
    // Explosive charges wired to the pens (chain-breach the cages)
    { dx: -454, dy: -100, w: 28, h: 28, material: M.EXPLOSIVE, explosive: true },
    { dx: -454, dy: 172, w: 28, h: 28, material: M.EXPLOSIVE, explosive: true },
    // Central divider (spawn gap in the middle)
    { dx: -16, dy: -340, w: 24, h: 180, material: M.CONCRETE },
    { dx: -16, dy: 160, w: 24, h: 180, material: M.CONCRETE },
    // East open ground — sparse cover, room to duel
    { dx: 300, dy: -260, w: 120, h: 22, material: M.CONCRETE },
    { dx: 360, dy: -160, w: 22, h: 120, material: M.METAL, ref: 'kennelP1' },
    { dx: 300, dy: -60, w: 120, h: 22, material: M.CONCRETE, supportRef: 'kennelP1' },
    { dx: 320, dy: 200, w: 22, h: 120, material: M.CONCRETE },
    { dx: 240, dy: 280, w: 140, h: 22, material: M.WOOD },
    { dx: 200, dy: -40, w: 18, h: 100, material: M.GLASS },
  ],
  duelAnchors: [
    { dx: 280, dy: 40, r: 140, kind: 'OPEN' },     // east dueling ground
    { dx: -450, dy: -40, r: 90, kind: 'CHOKE' },   // gap between the pens
  ],
  props: [
    { dx: -450, dy: -200, kind: 'BONES', scale: 1.1 },
    { dx: -450, dy: 80, kind: 'BONES', scale: 0.9 },
    { dx: 280, dy: 40, kind: 'PA_MARKER' },
    { dx: 360, dy: -160, kind: 'WRECK', rot: 0.7 },
    { dx: -454, dy: -100, kind: 'SCORCH', scale: 1.1 },
  ],
};

// ---------------------------------------------------------------------------
// 9. THE CHOKE YARD — a pinched scrap-throat between two junk bays. The horde
//    must squeeze through the narrow gullet; bottleneck them, then feast. Open
//    flank yards give the predator room to reload the charge and re-enter.
// ---------------------------------------------------------------------------
const CHOKE_YARD: ArenaTemplate = {
  id: 'CHOKE_YARD',
  name: 'THE CHOKE YARD',
  doctrine: 'Pinch the throat — the horde squeezes through single-file into your teeth.',
  walls: [
    // The gullet — two long stacked-scrap walls forming a vertical throat,
    // spawn gap kept clear in the middle band.
    { dx: -110, dy: -360, w: 26, h: 250, material: M.METAL },
    { dx: 84, dy: -360, w: 26, h: 250, material: M.METAL },
    { dx: -110, dy: 130, w: 26, h: 250, material: M.METAL },
    { dx: 84, dy: 130, w: 26, h: 250, material: M.METAL },
    // Throat teeth — explosive drums flanking both mouths of the gullet.
    { dx: -16, dy: -352, w: 28, h: 28, material: M.EXPLOSIVE, explosive: true },
    { dx: -16, dy: 336, w: 28, h: 28, material: M.EXPLOSIVE, explosive: true },
    // West junk bay — stacked wrecks + a supported crane footing.
    { dx: -520, dy: -300, w: 130, h: 22, material: M.WOOD },
    { dx: -540, dy: -240, w: 22, h: 130, material: M.WOOD },
    { dx: -460, dy: 60, w: 40, h: 40, material: M.METAL, ref: 'craneW' },
    { dx: -500, dy: 100, w: 130, h: 22, material: M.CONCRETE, supportRef: 'craneW' },
    { dx: -300, dy: 220, w: 110, h: 22, material: M.CONCRETE },
    { dx: -420, dy: -60, w: 18, h: 100, material: M.GLASS },
    // East junk bay — mirror, heavier metal.
    { dx: 380, dy: -300, w: 130, h: 22, material: M.CONCRETE },
    { dx: 500, dy: -240, w: 22, h: 130, material: M.METAL },
    { dx: 420, dy: 60, w: 40, h: 40, material: M.METAL, ref: 'craneE' },
    { dx: 380, dy: 100, w: 130, h: 22, material: M.CONCRETE, supportRef: 'craneE' },
    { dx: 240, dy: 240, w: 110, h: 22, material: M.WOOD },
    { dx: 400, dy: -60, w: 18, h: 100, material: M.GLASS },
    // Bay-mouth explosives — chain a bay when the pressure builds.
    { dx: -470, dy: -300, w: 28, h: 28, material: M.EXPLOSIVE, explosive: true },
    { dx: 442, dy: 260, w: 28, h: 28, material: M.EXPLOSIVE, explosive: true },
  ],
  duelAnchors: [
    { dx: -14, dy: -20, r: 88, kind: 'CHOKE' },     // the gullet itself — forced single-file duel
    { dx: 320, dy: 40, r: 130, kind: 'OPEN' },      // east yard open floor
  ],
  props: [
    { dx: -520, dy: -300, kind: 'WRECK', rot: 0.5 },
    { dx: 460, dy: 60, kind: 'WRECK', rot: -0.7 },
    { dx: -14, dy: -20, kind: 'PA_MARKER' },
    { dx: -16, dy: -352, kind: 'SCORCH', scale: 1.2 },
    { dx: -300, dy: 220, kind: 'BONES', scale: 0.9 },
  ],
};

// ---------------------------------------------------------------------------
// 10. THE RUINED GARAGE — a collapsed service workshop. Rows of support pillars
//     and shattered bay glass carve a tight interior maze. Knife-fight through
//     the wreck; the roof is gone but the columns still bite the sightlines.
// ---------------------------------------------------------------------------
const GARAGE: ArenaTemplate = {
  id: 'GARAGE',
  name: 'THE RUINED GARAGE',
  doctrine: 'Columns and broken glass — hunt the maze; every sightline is short.',
  walls: [
    // Two rows of roof-support pillars (metal columns, load-bearing lintels).
    { dx: -280, dy: -220, w: 34, h: 34, material: M.METAL, ref: 'colA' },
    { dx: -260, dy: -180, w: 120, h: 20, material: M.CONCRETE, supportRef: 'colA' },
    { dx: 20, dy: -220, w: 34, h: 34, material: M.METAL, ref: 'colB' },
    { dx: 0, dy: -180, w: 120, h: 20, material: M.CONCRETE, supportRef: 'colB' },
    { dx: 300, dy: -220, w: 34, h: 34, material: M.METAL, ref: 'colC' },
    { dx: 210, dy: -180, w: 120, h: 20, material: M.CONCRETE, supportRef: 'colC' },
    { dx: -280, dy: 180, w: 34, h: 34, material: M.METAL, ref: 'colD' },
    { dx: -260, dy: 200, w: 120, h: 20, material: M.CONCRETE, supportRef: 'colD' },
    { dx: 300, dy: 180, w: 34, h: 34, material: M.METAL, ref: 'colE' },
    { dx: 210, dy: 200, w: 120, h: 20, material: M.CONCRETE, supportRef: 'colE' },
    // Shattered service-bay glass (long panes that break for LOS + a cue).
    { dx: -140, dy: -40, w: 18, h: 140, material: M.GLASS },
    { dx: 160, dy: -40, w: 18, h: 140, material: M.GLASS },
    { dx: 0, dy: 60, w: 160, h: 18, material: M.GLASS },
    // Collapsed outer walls (concrete rubble frame).
    { dx: -540, dy: -320, w: 150, h: 22, material: M.CONCRETE },
    { dx: -560, dy: -280, w: 22, h: 150, material: M.CONCRETE },
    { dx: 410, dy: -320, w: 150, h: 22, material: M.CONCRETE },
    { dx: 538, dy: -280, w: 22, h: 150, material: M.CONCRETE },
    { dx: -560, dy: 200, w: 22, h: 150, material: M.CONCRETE },
    { dx: 380, dy: 320, w: 180, h: 22, material: M.CONCRETE },
    // Fuel-store explosives in the back corners (workshop supplies).
    { dx: -500, dy: 260, w: 28, h: 28, material: M.EXPLOSIVE, explosive: true },
    { dx: 480, dy: -280, w: 28, h: 28, material: M.EXPLOSIVE, explosive: true },
    // A tipped-over workbench (wood) mid-floor.
    { dx: -60, dy: 260, w: 150, h: 22, material: M.WOOD },
  ],
  duelAnchors: [
    { dx: 0, dy: -40, r: 96, kind: 'CHOKE' },        // center of the pillar maze
    { dx: -300, dy: 40, r: 100, kind: 'OPEN' },      // west bay clearing
  ],
  props: [
    { dx: -540, dy: -320, kind: 'WRECK', rot: 0.3 },
    { dx: 300, dy: 180, kind: 'WRECK', rot: -0.5, scale: 0.9 },
    { dx: 0, dy: -40, kind: 'PA_MARKER' },
    { dx: -60, dy: 260, kind: 'SCORCH', scale: 1.0 },
    { dx: 320, dy: -40, kind: 'BONES', scale: 0.85 },
  ],
};

// ---------------------------------------------------------------------------
// 11. THE SCRAP FIELD — a wide dust flat scattered with lonely scrap heaps.
//     Long sightlines and almost no cover: nowhere to hide, so hunt in the
//     open. Momentum and nerve win here; the heaps are only brief shade.
// ---------------------------------------------------------------------------
const SCRAPFIELD: ArenaTemplate = {
  id: 'SCRAPFIELD',
  name: 'THE SCRAP FIELD',
  doctrine: 'Open dust, long sight — no cover to hide the coward in either of us.',
  walls: [
    // Sparse, isolated scrap heaps (single blocks, wide gaps between).
    { dx: -360, dy: -260, w: 90, h: 30, material: M.WOOD },
    { dx: 320, dy: -300, w: 34, h: 34, material: M.METAL },
    { dx: -60, dy: -180, w: 30, h: 90, material: M.CONCRETE },
    { dx: 220, dy: -60, w: 90, h: 26, material: M.WOOD },
    { dx: -300, dy: 80, w: 34, h: 34, material: M.METAL },
    { dx: 60, dy: 160, w: 30, h: 90, material: M.CONCRETE },
    { dx: -160, dy: 280, w: 100, h: 28, material: M.WOOD },
    { dx: 360, dy: 240, w: 34, h: 34, material: M.METAL },
    // A couple of glass wrecks for a shatterable LOS break.
    { dx: -420, dy: 200, w: 18, h: 90, material: M.GLASS },
    { dx: 420, dy: -40, w: 18, h: 90, material: M.GLASS },
    // Fuel dumps scattered wide — the only real drama on the flat.
    { dx: -220, dy: -40, w: 28, h: 28, material: M.EXPLOSIVE, explosive: true },
    { dx: 160, dy: 60, w: 28, h: 28, material: M.EXPLOSIVE, explosive: true },
    { dx: -80, dy: -320, w: 28, h: 28, material: M.EXPLOSIVE, explosive: true },
    { dx: 300, dy: 320, w: 28, h: 28, material: M.EXPLOSIVE, explosive: true },
  ],
  duelAnchors: [
    { dx: 0, dy: 0, r: 180, kind: 'OPEN' },          // the open flat — pure mirror duel
    { dx: -280, dy: -180, r: 120, kind: 'OPEN' },    // NW quadrant
  ],
  props: [
    { dx: -360, dy: -260, kind: 'WRECK', rot: 0.6 },
    { dx: 360, dy: 240, kind: 'WRECK', rot: -0.4, scale: 0.85 },
    { dx: 0, dy: 0, kind: 'PA_MARKER', scale: 1.1 },
    { dx: -220, dy: -40, kind: 'SCORCH', scale: 1.3 },
    { dx: 300, dy: 320, kind: 'SCORCH', scale: 1.2 },
    { dx: 220, dy: -180, kind: 'BONES' },
  ],
};

// ---------------------------------------------------------------------------
// 12. THE COMBAT ARENA — built from the studio's "New Combat Arena" handover
//     (24×16 tile map, 49 props, industrial metal). Tile coords are converted
//     to center offsets at CA_T px per tile so the 24×16 grid fills the same
//     footprint as the other arenas.
//     Handover rules preserved:
//       • Hard cover is perfectly 180° symmetric (tile (x,y) ↔ (23-x, 15-y)):
//         8 wood barricades, 8 concrete barriers, 2 metal cover blocks mid-field,
//         2 explosive bait crates at (5,4) and (18,11).
//       • Soft clutter is deliberately asymmetric: 23 debris piles + 6 fuel
//         containers (incl. the off-mirror fuel pair at (2,6) / (21,10)).
//       • Open N–S sniper lane down columns 11–13 — nothing is placed there.
// ---------------------------------------------------------------------------
const CA_T = 46;
/** Wall centred on tile (tx, ty) of the 24×16 handover grid. */
const caTile = (tx: number, ty: number, w: number, h: number, material: MaterialType, explosive = false): WallSpec => ({
  dx: Math.round((tx - 11.5) * CA_T - w / 2),
  dy: Math.round((ty - 7.5) * CA_T - h / 2),
  w, h, material, ...(explosive ? { explosive: true } : {}),
});
/** Hard-cover pair: the tile plus its 180° mirror (23-tx, 15-ty). */
const caPair = (tx: number, ty: number, w: number, h: number, material: MaterialType, explosive = false): WallSpec[] => [
  caTile(tx, ty, w, h, material, explosive),
  caTile(23 - tx, 15 - ty, w, h, material, explosive),
];
const CA_H = { w: 92, h: 22 };   // horizontal barrier footprint (2 tiles)
const CA_V = { w: 22, h: 92 };   // vertical barrier footprint
const CA_DEBRIS: Array<[number, number]> = [
  [1, 1], [3, 4], [6, 5], [2, 13], [5, 12], [7, 14], [9, 1], [10, 11], [9, 14], [14, 1], [16, 2], [18, 4],
  [20, 2], [22, 5], [17, 7], [19, 6], [22, 12], [20, 13], [16, 10], [15, 14], [4, 9], [6, 8], [1, 10],
];
const CA_FUEL: Array<[number, number]> = [[2, 6], [21, 10], [10, 2], [8, 13], [17, 1], [15, 6]];

const COMBAT_ARENA: ArenaTemplate = {
  id: 'COMBAT_ARENA',
  name: 'THE COMBAT ARENA',
  doctrine: 'Mirrored steel, bait crates and one long lane — read the map or feed it.',
  walls: [
    // --- HARD COVER (symmetric) ---
    ...caPair(5, 4, 28, 28, M.EXPLOSIVE, true),        // bait crates (5,4) ↔ (18,11)
    ...caPair(8, 7, 56, 56, M.METAL),                  // mid-field cover blocks
    ...caPair(4, 1, CA_H.w, CA_H.h, M.CONCRETE),       // concrete barriers ×8
    ...caPair(8, 3, CA_V.w, CA_V.h, M.CONCRETE),
    ...caPair(1, 7, CA_V.w, CA_V.h, M.CONCRETE),
    ...caPair(8, 12, CA_H.w, CA_H.h, M.CONCRETE),
    ...caPair(6, 2, CA_H.w, CA_H.h, M.WOOD),           // wood barricades ×8
    ...caPair(4, 6, CA_V.w, CA_V.h, M.WOOD),
    ...caPair(7, 10, CA_H.w, CA_H.h, M.WOOD),
    ...caPair(9, 9, CA_V.w, CA_V.h, M.WOOD),
    // --- SOFT CLUTTER (asymmetric by design) ---
    ...CA_DEBRIS.map(([x, y]) => caTile(x, y, 30, 30, M.WOOD)),
    ...CA_FUEL.map(([x, y]) => caTile(x, y, 26, 26, M.EXPLOSIVE, true)),
  ],
  duelAnchors: [
    { dx: 23, dy: -280, r: 110, kind: 'CHOKE' },     // north mouth of the sniper lane
    { dx: 23, dy: 280, r: 110, kind: 'CHOKE' },      // south mouth of the sniper lane
    { dx: -400, dy: 210, r: 110, kind: 'OPEN' },     // SW clutter flat
  ],
  props: [
    { dx: 23, dy: -330, kind: 'PA_MARKER' },
    { dx: -299, dy: -161, kind: 'SCORCH', scale: 1.1 }, // under bait crate (5,4)
    { dx: 299, dy: 161, kind: 'SCORCH', scale: 1.1 },   // under bait crate (18,11)
    { dx: -460, dy: -300, kind: 'WRECK', rot: 0.4 },
    { dx: 440, dy: 300, kind: 'WRECK', rot: -2.6, scale: 0.9 },
    { dx: 380, dy: -40, kind: 'BONES', scale: 0.85 },
  ],
};

// ---------------------------------------------------------------------------
// 13. THE JAWLINE — an original layout for the pool. Interlocking fangs hang
//     from the north wall and rise from the south, carving a zig-zag throat
//     across the arena. Each fang is a stacked tooth: metal ROOT → concrete
//     body → glass TIP, every segment supported by the one nearer the gum. Chip the
//     glass tips to open sightlines, or crack the root and the whole fang
//     collapses. Two "rotten" teeth carry an explosive cavity. The south-centre
//     incisor is broken short, leaving an open TONGUE plaza below spawn.
// ---------------------------------------------------------------------------
const jawFang = (key: string, cx: number, dir: 1 | -1, segs: number): WallSpec[] => {
  // dir 1 = hangs down from the north wall, -1 = rises from the south wall.
  const profile: Array<{ w: number; h: number; m: MaterialType }> = [
    { w: 80, h: 70, m: M.METAL },
    { w: 60, h: 70, m: M.CONCRETE },
    { w: 40, h: 70, m: M.CONCRETE },
    { w: 22, h: 60, m: M.GLASS },
  ].slice(0, segs);
  const out: WallSpec[] = [];
  let edge = dir === 1 ? -350 : 350; // the gum line
  profile.forEach((s, i) => {
    const dy = dir === 1 ? edge : edge - s.h;
    out.push({
      dx: Math.round(cx - s.w / 2), dy, w: s.w, h: s.h, material: s.m,
      ref: `${key}${i}`, ...(i > 0 ? { supportRef: `${key}${i - 1}` } : {}),
    });
    edge += dir * s.h;
  });
  return out;
};

const JAWLINE: ArenaTemplate = {
  id: 'JAWLINE',
  name: 'THE JAWLINE',
  doctrine: 'Interlocking fangs carve a zig-zag throat — bite through or be chewed.',
  walls: [
    // Upper jaw — four full fangs.
    ...jawFang('uA', -450, 1, 4),
    ...jawFang('uB', -150, 1, 4),
    ...jawFang('uC', 150, 1, 4),
    ...jawFang('uD', 450, 1, 4),
    // Lower jaw — two full fangs and a broken incisor (keeps spawn + tongue open).
    ...jawFang('lA', -300, -1, 4),
    ...jawFang('lB', 300, -1, 4),
    ...jawFang('lC', 0, -1, 2),
    // Rotten teeth — explosive cavities beside two roots.
    { dx: -514, dy: -330, w: 26, h: 26, material: M.EXPLOSIVE, explosive: true },
    { dx: 340, dy: 304, w: 26, h: 26, material: M.EXPLOSIVE, explosive: true },
    // Molars — squat metal blocks guarding the four corners.
    { dx: -560, dy: 260, w: 54, h: 54, material: M.METAL },
    { dx: 506, dy: 260, w: 54, h: 54, material: M.METAL },
    { dx: -300, dy: -350, w: 54, h: 40, material: M.METAL },
    { dx: 246, dy: -350, w: 54, h: 40, material: M.METAL },
    // Plaque — thin wood scraps in the throat for quick chip-cover.
    { dx: -330, dy: -60, w: 70, h: 20, material: M.WOOD },
    { dx: 260, dy: 40, w: 70, h: 20, material: M.WOOD },
  ],
  duelAnchors: [
    { dx: 0, dy: 250, r: 110, kind: 'OPEN' },        // the tongue plaza
    { dx: 0, dy: -230, r: 100, kind: 'CHOKE' },      // gap between the front fangs
    { dx: -450, dy: 200, r: 100, kind: 'OPEN' },     // SW cheek pocket
  ],
  props: [
    { dx: 0, dy: 270, kind: 'SHRINE', scale: 1.1 },
    { dx: -450, dy: 160, kind: 'BONES', scale: 1.2 },
    { dx: 450, dy: 170, kind: 'BONES', scale: 1.0 },
    { dx: -150, dy: 120, kind: 'BONES', scale: 0.8 },
    { dx: 150, dy: -40, kind: 'SCORCH', scale: 1.1 },
    { dx: -501, dy: -317, kind: 'SCORCH', scale: 1.0 },
    { dx: 520, dy: -60, kind: 'WRECK', rot: 1.2, scale: 0.85 },
  ],
};

// ---------------------------------------------------------------------------
// ✦ THE SEALWORKS — BOSS ARENA (SC-6, MOLOCH — THE FOURFOLD MAW).
//    Not part of the random rotation. A four-fold-symmetric furnace altar: the
//    idol phases through walls, so cover here is PLAYER refuge from the bullet-
//    hell + ember rain, never a boss blocker. Center altar kept open for the
//    spawn tile and dodge room; a broken iron seal-ring gives close cover with
//    cardinal escape gaps; four brazier columns anchor the corners; explosive
//    censers sit on the diagonals as kite-bait hazards away from spawn.
// ---------------------------------------------------------------------------
export const MOLOCH_SEAL: ArenaTemplate = {
  id: 'MOLOCH_SEAL',
  name: 'THE SEALWORKS',
  doctrine: 'The idol walks through iron — the walls are your shade, not its cage.',
  walls: [
    // Broken iron seal-ring hugging the altar (four corner brackets, cardinal
    // gaps left open so the player can always break contact N/S/E/W).
    { dx: -140, dy: -140, w: 72, h: 18, material: M.METAL },
    { dx: -140, dy: -140, w: 18, h: 72, material: M.METAL },
    { dx: 68, dy: -140, w: 72, h: 18, material: M.METAL },
    { dx: 122, dy: -140, w: 18, h: 72, material: M.METAL },
    { dx: -140, dy: 122, w: 72, h: 18, material: M.METAL },
    { dx: -140, dy: 68, w: 18, h: 72, material: M.METAL },
    { dx: 68, dy: 122, w: 72, h: 18, material: M.METAL },
    { dx: 122, dy: 68, w: 18, h: 72, material: M.METAL },
    // Four brazier columns (heavy metal) at the diagonals — mid-range pillars
    // to break line of fire while circling the idol. Supports drop a lintel.
    { dx: -320, dy: -256, w: 48, h: 48, material: M.METAL, ref: 'brazNW' },
    { dx: -300, dy: -300, w: 120, h: 20, material: M.CONCRETE, supportRef: 'brazNW' },
    { dx: 272, dy: -256, w: 48, h: 48, material: M.METAL, ref: 'brazNE' },
    { dx: 180, dy: -300, w: 120, h: 20, material: M.CONCRETE, supportRef: 'brazNE' },
    { dx: -320, dy: 208, w: 48, h: 48, material: M.METAL, ref: 'brazSW' },
    { dx: -300, dy: 280, w: 120, h: 20, material: M.CONCRETE, supportRef: 'brazSW' },
    { dx: 272, dy: 208, w: 48, h: 48, material: M.METAL, ref: 'brazSE' },
    { dx: 180, dy: 280, w: 120, h: 20, material: M.CONCRETE, supportRef: 'brazSE' },
    // Corner retreat nooks (concrete L-cover) — last-ditch shade from a nova.
    { dx: -500, dy: -340, w: 130, h: 22, material: M.CONCRETE },
    { dx: -500, dy: -340, w: 22, h: 110, material: M.CONCRETE },
    { dx: 370, dy: -340, w: 130, h: 22, material: M.CONCRETE },
    { dx: 478, dy: -340, w: 22, h: 110, material: M.CONCRETE },
    { dx: -500, dy: 318, w: 130, h: 22, material: M.CONCRETE },
    { dx: -500, dy: 230, w: 22, h: 110, material: M.CONCRETE },
    { dx: 370, dy: 318, w: 130, h: 22, material: M.CONCRETE },
    { dx: 478, dy: 230, w: 22, h: 110, material: M.CONCRETE },
    // Glass censer-screens on the cardinal edges (see-through, shatter for cue).
    { dx: -50, dy: -352, w: 100, h: 16, material: M.GLASS },
    { dx: -50, dy: 336, w: 100, h: 16, material: M.GLASS },
    { dx: -502, dy: -50, w: 16, h: 100, material: M.GLASS },
    { dx: 486, dy: -50, w: 16, h: 100, material: M.GLASS },
    // Explosive censers on the diagonals — kite the idol across one for a burst.
    // Deliberately far from the center spawn tile.
    { dx: -394, dy: -334, w: 28, h: 28, material: M.EXPLOSIVE, explosive: true },
    { dx: 366, dy: -334, w: 28, h: 28, material: M.EXPLOSIVE, explosive: true },
    { dx: -394, dy: 306, w: 28, h: 28, material: M.EXPLOSIVE, explosive: true },
    { dx: 366, dy: 306, w: 28, h: 28, material: M.EXPLOSIVE, explosive: true },
  ],
  duelAnchors: [
    { dx: 0, dy: 40, r: 130, kind: 'OPEN' },
    { dx: 0, dy: 250, r: 120, kind: 'OPEN' },
  ],
  props: [
    { dx: 0, dy: -30, kind: 'SHRINE', scale: 1.5 },
    { dx: -320, dy: -256, kind: 'SCORCH', scale: 1.2 },
    { dx: 272, dy: -256, kind: 'SCORCH', scale: 1.2 },
    { dx: -320, dy: 208, kind: 'SCORCH', scale: 1.2 },
    { dx: 272, dy: 208, kind: 'SCORCH', scale: 1.2 },
    { dx: -60, dy: 180, kind: 'BONES', scale: 1.1 },
    { dx: 80, dy: -170, kind: 'BONES', scale: 0.9 },
  ],
};

export const ARENA_TEMPLATES: ArenaTemplate[] = [
  CROSSROADS,
  WARREN,
  PIT,
  FOUNDRY,
  GAUNTLET,
  MAW,
  SPIRE,
  KENNEL,
  CHOKE_YARD,
  GARAGE,
  SCRAPFIELD,
  COMBAT_ARENA,
  JAWLINE,
];

// ---------------------------------------------------------------------------
// AUTHORED ENCOUNTER SCRIPTS
// One per template. Voiced as Bailey's private notebook — clipped, present-tense,
// escalating. Every beat is engineered to convert a lull into forward pressure.
// ---------------------------------------------------------------------------
const ENCOUNTER_SCRIPTS: Record<string, EncounterScript> = {
  CROSSROADS: {
    objective: 'Hold the crossing. Own every lane.',
    beats: [
      { trigger: { on: 'start' }, effect: { kind: 'intel', title: 'THE CROSSING', line: 'Four ways in. I only need one way through them.', tone: 'CALM' } },
      { trigger: { on: 'kills', n: 4 }, effect: { kind: 'intel', title: 'THEY FUNNEL', line: 'The lanes are chewing them up. Keep them coming.', tone: 'RAGE' } },
      { trigger: { on: 'remaining', n: 3 }, effect: { kind: 'duel' } },
      { trigger: { on: 'remaining', n: 3 }, effect: { kind: 'intel', title: 'A MIRROR ARRIVES', line: 'One of them wears my face. Only one of us leaves.', tone: 'DREAD' } },
    ],
  },
  WARREN: {
    objective: 'No room to run. Dash through the walls.',
    beats: [
      { trigger: { on: 'start' }, effect: { kind: 'intel', title: 'THE WARREN', line: 'Tight in here. Good. Nowhere for them to hide.', tone: 'CALM' } },
      { trigger: { on: 'time', t: 14 }, effect: { kind: 'shake', power: 5 } },
      { trigger: { on: 'time', t: 14 }, effect: { kind: 'intel', title: 'WALLS CLOSE', line: 'Stop circling. Punch a hole and eat what’s behind it.', tone: 'RAGE' } },
      { trigger: { on: 'remaining', n: 2 }, effect: { kind: 'duel' } },
    ],
  },
  PIT: {
    objective: 'Drag them into the light and finish it.',
    beats: [
      { trigger: { on: 'start' }, effect: { kind: 'intel', title: 'THE PIT', line: 'Open floor. No cover for the coward in me.', tone: 'CALM' } },
      { trigger: { on: 'kills', n: 6 }, effect: { kind: 'intel', title: 'CENTER STAGE', line: 'Out here there’s only forward. So go forward.', tone: 'RAGE' } },
      { trigger: { on: 'remaining', n: 3 }, effect: { kind: 'duel' } },
      { trigger: { on: 'remaining', n: 3 }, effect: { kind: 'intel', title: 'IN THE LIGHT', line: 'Nowhere to look away. Neither of us blinks.', tone: 'DREAD' } },
    ],
  },
  FOUNDRY: {
    objective: 'Chain the barrels. Let Hell do the work.',
    beats: [
      { trigger: { on: 'start' }, effect: { kind: 'intel', title: 'THE FOUNDRY', line: 'Powder everywhere. One spark and the room devours itself.', tone: 'CALM' } },
      { trigger: { on: 'time', t: 10 }, effect: { kind: 'intel', title: 'LIGHT IT', line: 'Stop shooting them. Shoot the barrels. Watch it bloom.', tone: 'RAGE' } },
      { trigger: { on: 'kills', n: 8 }, effect: { kind: 'shake', power: 7 } },
      { trigger: { on: 'remaining', n: 2 }, effect: { kind: 'duel' } },
    ],
  },
  GAUNTLET: {
    objective: 'Commit to the charge or be flanked.',
    beats: [
      { trigger: { on: 'start' }, effect: { kind: 'intel', title: 'THE GAUNTLET', line: 'One direction. Full throttle. Hesitation is a wound.', tone: 'CALM' } },
      { trigger: { on: 'kills', n: 5 }, effect: { kind: 'intel', title: 'DON’T STALL', line: 'The lane only forgives momentum. Keep charging.', tone: 'RAGE' } },
      { trigger: { on: 'time', t: 22 }, effect: { kind: 'duel' } },
      { trigger: { on: 'remaining', n: 2 }, effect: { kind: 'intel', title: 'END OF THE LANE', line: 'Last one standing at the end of the run. Make it me.', tone: 'DREAD' } },
    ],
  },
  MAW: {
    objective: 'Feed the throat. Chain until nothing is left.',
    beats: [
      { trigger: { on: 'start' }, effect: { kind: 'intel', title: 'THE MAW', line: 'The walls funnel them right into my teeth. Let them come.', tone: 'CALM' } },
      { trigger: { on: 'kills', n: 6 }, effect: { kind: 'intel', title: 'THE GRIND', line: 'They pile up in the throat. Don’t stop chewing.', tone: 'RAGE' } },
      { trigger: { on: 'time', t: 12 }, effect: { kind: 'shake', power: 6 } },
      { trigger: { on: 'remaining', n: 2 }, effect: { kind: 'duel' } },
    ],
  },
  SPIRE: {
    objective: 'Keep orbiting. Never plant your feet.',
    beats: [
      { trigger: { on: 'start' }, effect: { kind: 'intel', title: 'THE SPIRE', line: 'Stand still and I die. So I don’t stand still.', tone: 'CALM' } },
      { trigger: { on: 'kills', n: 5 }, effect: { kind: 'intel', title: 'CENTRIFUGE', line: 'Ride the circle. Cut through the gaps and take a head each pass.', tone: 'RAGE' } },
      { trigger: { on: 'remaining', n: 3 }, effect: { kind: 'duel' } },
      { trigger: { on: 'remaining', n: 3 }, effect: { kind: 'intel', title: 'SAME ORBIT', line: 'It circles the way I do. It learned that from me.', tone: 'DREAD' } },
    ],
  },
  KENNEL: {
    objective: 'Crack the pens. Devour what spills out.',
    beats: [
      { trigger: { on: 'start' }, effect: { kind: 'intel', title: 'THE KENNEL', line: 'They keep the meat penned behind glass. Rude of them.', tone: 'CALM' } },
      { trigger: { on: 'time', t: 9 }, effect: { kind: 'intel', title: 'BREAK GLASS', line: 'Smash the cages. Bank the bodies. Heal on the way through.', tone: 'RAGE' } },
      { trigger: { on: 'kills', n: 7 }, effect: { kind: 'shake', power: 6 } },
      { trigger: { on: 'remaining', n: 2 }, effect: { kind: 'duel' } },
    ],
  },
  CHOKE_YARD: {
    objective: 'Own the throat. Nothing passes the gap.',
    beats: [
      { trigger: { on: 'start' }, effect: { kind: 'intel', title: 'THE CHOKE YARD', line: 'Two junk bays, one narrow throat between them. Whoever holds the gap holds the yard.', tone: 'CALM' } },
      { trigger: { on: 'kills', n: 5 }, effect: { kind: 'intel', title: 'THROTTLE POINT', line: 'They bottleneck at the mouth. The barrels are right there. Do the math.', tone: 'RAGE' } },
      { trigger: { on: 'time', t: 16 }, effect: { kind: 'shake', power: 6 } },
      { trigger: { on: 'remaining', n: 2 }, effect: { kind: 'duel' } },
    ],
  },
  GARAGE: {
    objective: 'Drop the pillars. Bury them in the collapse.',
    beats: [
      { trigger: { on: 'start' }, effect: { kind: 'intel', title: 'THE RUINED GARAGE', line: 'Roof already half gone. Every pillar in here is load-bearing and flammable.', tone: 'CALM' } },
      { trigger: { on: 'kills', n: 6 }, effect: { kind: 'intel', title: 'BRING IT DOWN', line: 'Shoot the fuel store. Let the ceiling do half my work.', tone: 'RAGE' } },
      { trigger: { on: 'time', t: 18 }, effect: { kind: 'shake', power: 7 } },
      { trigger: { on: 'remaining', n: 2 }, effect: { kind: 'duel' } },
    ],
  },
  SCRAPFIELD: {
    objective: 'Nowhere to hide. Rule the open ground.',
    beats: [
      { trigger: { on: 'start' }, effect: { kind: 'intel', title: 'THE SCRAP FIELD', line: 'Flat, open, dead. Long sightlines both ways. No cover means no cowards.', tone: 'CALM' } },
      { trigger: { on: 'kills', n: 6 }, effect: { kind: 'intel', title: 'NO WALLS', line: 'Out here it is speed and teeth. Close the distance before they line me up.', tone: 'RAGE' } },
      { trigger: { on: 'remaining', n: 3 }, effect: { kind: 'duel' } },
      { trigger: { on: 'remaining', n: 3 }, effect: { kind: 'intel', title: 'DUST AND MIRRORS', line: 'It crosses the flat the same way I would. Of course it does.', tone: 'DREAD' } },
    ],
  },
  COMBAT_ARENA: {
    objective: 'Mirror steel. Bait the crates. Own the lane.',
    beats: [
      { trigger: { on: 'start' }, effect: { kind: 'intel', title: 'THE COMBAT ARENA', line: 'Every wall has a twin across the floor. Whatever I hide behind, they can too.', tone: 'CALM' } },
      { trigger: { on: 'time', t: 8 }, effect: { kind: 'intel', title: 'BAIT CRATES', line: 'Red crates by the cover. Let them huddle there, then light it.', tone: 'RAGE' } },
      { trigger: { on: 'kills', n: 6 }, effect: { kind: 'intel', title: 'THE LONG LANE', line: 'Dead centre is open top to bottom. Cross it fast or get lined up.', tone: 'RAGE' } },
      { trigger: { on: 'remaining', n: 2 }, effect: { kind: 'duel' } },
    ],
  },
  JAWLINE: {
    objective: 'Bite through the fangs. Crack the roots.',
    beats: [
      { trigger: { on: 'start' }, effect: { kind: 'intel', title: 'THE JAWLINE', line: 'I parked between the teeth of something enormous. Fitting.', tone: 'CALM' } },
      { trigger: { on: 'time', t: 10 }, effect: { kind: 'intel', title: 'ROOT CANAL', line: 'Break the metal root and the whole fang comes down. Bring it down on them.', tone: 'RAGE' } },
      { trigger: { on: 'kills', n: 7 }, effect: { kind: 'shake', power: 6 } },
      { trigger: { on: 'remaining', n: 3 }, effect: { kind: 'duel' } },
      { trigger: { on: 'remaining', n: 3 }, effect: { kind: 'intel', title: 'ON THE TONGUE', line: 'It is waiting on the tongue. One of us gets swallowed.', tone: 'DREAD' } },
    ],
  },
};

// Attach each authored script to its template (kept separate above for clarity).
for (const t of ARENA_TEMPLATES) {
  t.encounter = ENCOUNTER_SCRIPTS[t.id];
}

// Boss-only arenas: reachable via getArenaTemplate(id) but excluded from the
// random rotation pool so they never appear in endless / node runs.
const BOSS_ARENA_TEMPLATES: ArenaTemplate[] = [MOLOCH_SEAL];

/** Pick a template by id (searches both the rotation pool and boss arenas), or null. */
export function getArenaTemplate(id: string): ArenaTemplate | null {
  return (
    ARENA_TEMPLATES.find((t) => t.id === id) ??
    BOSS_ARENA_TEMPLATES.find((t) => t.id === id) ??
    null
  );
}

/**
 * Select an arena template. Randomness is confined to selection only.
 * Optionally avoid repeating the previous template so back-to-back runs feel
 * distinct.
 */
export function pickArenaTemplate(previousId?: string): ArenaTemplate {
  let pool = ARENA_TEMPLATES;
  if (previousId && ARENA_TEMPLATES.length > 1) {
    pool = ARENA_TEMPLATES.filter((t) => t.id !== previousId);
  }
  return pool[Math.floor(Math.random() * pool.length)];
}
