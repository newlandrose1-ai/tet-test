// ============================================================================
// SLICE G — MAP LOADER (skirmish finite map)
// ----------------------------------------------------------------------------
// Parses an authored arena template (offset-from-centre WallSpecs) into a
// world-space prop list for the skirmish map. The Combat Arena 24×16 seed is
// stamped CELLS_X × CELLS_Y; odd columns mirror on X and odd rows mirror on Y
// so neighbouring cells meet edge-to-edge as one continuous battlefield. The
// centre plaza is cleared for the deploy. Also emits the map-edge spawn ring.
// Pure data — the engine turns each prop into a DestructibleWall.
// ============================================================================

import { MaterialType } from './types';
import { SKIRMISH_TIERS as ST } from './asset-config';
import { getArenaTemplate, type WallSpec } from './arena-templates';

export interface MapProp {
  x: number; y: number; w: number; h: number;
  material: MaterialType;
  explosive: boolean;
  ref?: string;
  supportRef?: string;
}

export interface LoadedMap {
  seedId: string;
  width: number;
  height: number;
  props: MapProp[];
  /** Map-edge spawn ring (world px) — data addition for enemy spawning. */
  edgeSpawns: Array<{ x: number; y: number }>;
  /** Deploy point (plaza centre). */
  spawn: { x: number; y: number };
}

/** World size of the stamped skirmish map (grid + solid border). */
export function skirmishMapSize(): { width: number; height: number; cellW: number; cellH: number } {
  const cellW = ST.SEED_COLS * ST.TILE_PX;
  const cellH = ST.SEED_ROWS * ST.TILE_PX;
  return {
    width: cellW * ST.CELLS_X + ST.BORDER_PX * 2,
    height: cellH * ST.CELLS_Y + ST.BORDER_PX * 2,
    cellW, cellH,
  };
}

export function loadSkirmishMap(seedId = 'COMBAT_ARENA'): LoadedMap {
  const seed = getArenaTemplate(seedId);
  const { width, height, cellW, cellH } = skirmishMapSize();
  const cx = width / 2, cy = height / 2;
  const plaza2 = ST.PLAZA_CLEAR_RADIUS * ST.PLAZA_CLEAR_RADIUS;
  const props: MapProp[] = [];
  const walls: WallSpec[] = seed ? seed.walls : [];

  for (let gy = 0; gy < ST.CELLS_Y; gy++) {
    for (let gx = 0; gx < ST.CELLS_X; gx++) {
      const ccx = ST.BORDER_PX + (gx + 0.5) * cellW;
      const ccy = ST.BORDER_PX + (gy + 0.5) * cellH;
      const mx = gx % 2 === 1, my = gy % 2 === 1;
      const tag = `c${gx}_${gy}:`;
      for (const s of walls) {
        const dx = mx ? -(s.dx + s.w) : s.dx;
        const dy = my ? -(s.dy + s.h) : s.dy;
        const x = ccx + dx, y = ccy + dy;
        const mcx = x + s.w / 2 - cx, mcy = y + s.h / 2 - cy;
        if (mcx * mcx + mcy * mcy < plaza2) continue; // keep the deploy plaza open
        props.push({
          x, y, w: s.w, h: s.h, material: s.material,
          explosive: !!s.explosive,
          ref: s.ref ? tag + s.ref : undefined,
          supportRef: s.supportRef ? tag + s.supportRef : undefined,
        });
      }
    }
  }

  // Edge spawn ring: evenly spaced points around the inset perimeter.
  const inset = ST.BORDER_PX + ST.EDGE_SPAWN_INSET;
  const iw = width - inset * 2, ih = height - inset * 2;
  const perim = 2 * (iw + ih);
  const edgeSpawns: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < ST.EDGE_SPAWN_POINTS; i++) {
    let d = (i + 0.5) * (perim / ST.EDGE_SPAWN_POINTS);
    if (d < iw) { edgeSpawns.push({ x: inset + d, y: inset }); continue; }
    d -= iw;
    if (d < ih) { edgeSpawns.push({ x: inset + iw, y: inset + d }); continue; }
    d -= ih;
    if (d < iw) { edgeSpawns.push({ x: inset + iw - d, y: inset + ih }); continue; }
    d -= iw;
    edgeSpawns.push({ x: inset, y: inset + ih - d });
  }

  return { seedId, width, height, props, edgeSpawns, spawn: { x: cx, y: cy } };
}
