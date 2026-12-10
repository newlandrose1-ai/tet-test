// Rig unlock evaluation. The rules themselves live in asset-config.ts → RIG_UNLOCKS / BASE_RIGS.
import { RIG_UNLOCKS, BASE_RIGS, PAID_BUNDLE_RIG_IDS, RigId } from './asset-config';
import type { PlayerProfile } from './types';

export function isRigUnlocked(profile: PlayerProfile | null | undefined, id: string): boolean {
  // Both premium tanks are granted by one Play non-consumable bundle only.
  if ((PAID_BUNDLE_RIG_IDS as readonly string[]).includes(id)) return profile?.paidRigBundleOwned === true;
  if ((BASE_RIGS as string[]).includes(id)) return true;
  if (!RIG_UNLOCKS[id as RigId]) return true;
  return !!profile?.unlockedRigs?.includes(id);
}

/** Hidden rigs are not listed anywhere until unlocked. */
export function isRigListed(profile: PlayerProfile | null | undefined, id: string): boolean {
  return !RIG_UNLOCKS[id as RigId]?.hiddenRig || isRigUnlocked(profile, id);
}

/** Rig-select text for a locked rig: "REQUIREMENT · 312 / 500". Null when unlocked or hidden. */
export function rigRequirementText(profile: PlayerProfile | null | undefined, id: string): string | null {
  if (isRigUnlocked(profile, id)) return null;
  const r = RIG_UNLOCKS[id as RigId];
  if (!r || r.hiddenRig) return null;
  if (r.hiddenReq) return 'REQUIREMENT CLASSIFIED';
  if (!r.progress) return r.label;
  const cur = Math.min(r.target, Math.floor(profile?.rigStats?.[r.stat] ?? 0));
  return `${r.label} · ${cur.toLocaleString('en-US')} / ${r.target.toLocaleString('en-US')}`;
}

/** Unlock every rig whose condition is now met. Mutates profile.unlockedRigs; returns new ids. */
export function evaluateRigUnlocks(profile: PlayerProfile): RigId[] {
  if (!Array.isArray(profile.unlockedRigs)) profile.unlockedRigs = [];
  const out: RigId[] = [];
  for (const id of Object.keys(RIG_UNLOCKS) as RigId[]) {
    if ((PAID_BUNDLE_RIG_IDS as readonly string[]).includes(id)) continue;
    if (profile.unlockedRigs.includes(id)) continue;
    const r = RIG_UNLOCKS[id]!;
    if ((profile.rigStats?.[r.stat] ?? 0) >= r.target) { profile.unlockedRigs.push(id); out.push(id); }
  }
  return out;
}
