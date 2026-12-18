/**
 * New Game Extra Fire Barrel slice.
 * This module deliberately contains only the explicit mode gate and the hazard's
 * isolated lifecycle helpers; it does not inspect or modify purchase entitlements.
 */
export type MatchMode = 'STANDARD' | 'NGX';

export interface FireBarrelBurstGuard {
  burstTriggered?: boolean;
}

export interface FirePatch {
  x: number;
  y: number;
  radius: number;
  remaining: number;
  tickAccumulator: number;
}

export interface FireBarrelTank {
  x: number;
  y: number;
  radius?: number;
  alive?: boolean;
}

// Starter balance values only; all values below are provisional pending playtest.
export const FIRE_BARREL_BLAST_RADIUS = 126;
export const FIRE_BARREL_BLAST_DAMAGE = 34;
export const FIRE_BARREL_FIRE_PATCH_RADIUS = 108;
export const FIRE_BARREL_FIRE_PATCH_DURATION = 4;
export const FIRE_BARREL_FIRE_TICK_INTERVAL = 0.5;
export const FIRE_BARREL_FIRE_TICK_DAMAGE = 4;

export function shouldSpawnFireBarrel(mode: MatchMode): boolean {
  return mode === 'NGX';
}

/** Claim the detonation once, even if multiple destruction routes reach the prop. */
export function claimFireBarrelBurst(barrel: FireBarrelBurstGuard): boolean {
  if (barrel.burstTriggered) return false;
  barrel.burstTriggered = true;
  return true;
}

export function createFirePatch(x: number, y: number): FirePatch {
  return {
    x,
    y,
    radius: FIRE_BARREL_FIRE_PATCH_RADIUS,
    remaining: FIRE_BARREL_FIRE_PATCH_DURATION,
    tickAccumulator: 0,
  };
}

/** Advance a patch and return the number of damage ticks whose deadlines elapsed. */
export function advanceFirePatch(patch: FirePatch, dt: number): number {
  if (!Number.isFinite(dt) || dt <= 0 || patch.remaining <= 0) return 0;
  const activeDt = Math.min(dt, patch.remaining);
  patch.remaining = Math.max(0, patch.remaining - dt);
  patch.tickAccumulator += activeDt;

  let ticks = 0;
  while (patch.tickAccumulator + 1e-9 >= FIRE_BARREL_FIRE_TICK_INTERVAL) {
    patch.tickAccumulator -= FIRE_BARREL_FIRE_TICK_INTERVAL;
    ticks++;
  }
  return ticks;
}

export function retainActiveFirePatches(patches: FirePatch[]): FirePatch[] {
  let writeIndex = 0;
  for (const patch of patches) {
    if (patch.remaining > 0) patches[writeIndex++] = patch;
  }
  patches.length = writeIndex;
  return patches;
}

/** Return every living tank whose collider overlaps the circular hazard zone. */
export function getFireBarrelTargets<T extends FireBarrelTank>(
  x: number,
  y: number,
  radius: number,
  tanks: readonly T[],
): T[] {
  const radiusSq = radius * radius;
  return tanks.filter((tank) => {
    if (tank.alive === false) return false;
    const dx = tank.x - x;
    const dy = tank.y - y;
    const reach = radius + Math.max(0, tank.radius ?? 0);
    return dx * dx + dy * dy <= Math.max(radiusSq, reach * reach);
  });
}
