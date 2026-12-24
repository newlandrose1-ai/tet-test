/**
 * HELLSHOCK — Persistent Player Profile
 * localStorage-backed save system for meta-progression, sigil tracking, and weapon mods.
 */
import type { PlayerProfile, SigilMetric, SigilLevelProgress, WeaponSlot, OrdnanceModifier, ProfileEquipmentUsage } from './types';
import { PowerWeaponType, GadgetType, DEFAULT_KEY_BINDINGS, KEY_FRAGMENT_ORDER } from './types';
import { ORDNANCE_CATALOG, GADGET_CATALOG, SKIRMISH_TIERS, DISABLED_RIG_IDS } from './asset-config';
import {
  addLifetimePlaytime,
  legacyProgressToPlaytime,
  operatorProgressFromPlaytime,
  operatorSecondsToNextLevel,
  operatorXpToNextLevel,
} from './profile-progression';

const STORAGE_KEY = 'hellshock_profile';
export const PROFILE_SCHEMA_VERSION = 3;

let pendingLegacyProfileBackup: { raw: string; version: number } | null = null;

function defaultProfile(): PlayerProfile {
  return {
    schemaVersion: PROFILE_SCHEMA_VERSION,
    commanderName: null,
    completedRuns: 0,
    operatorLevel: 1,
    lifetimePlaytimeSeconds: 0,
    equipmentUsage: { rigs: {}, gadgets: {} },
    ordnanceKills: {},
    lifetimeMetrics: {
      dashKills: 0,
      totalDevours: 0,
      enemiesKilled: 0,
      wavesCleared: 0,
      pitScore: 0,
      timeSurvived: 0,
      // HELLSTORM shotgun-pellet kills — feeds the THORN achievement unlock (500).
      shotgunKills: 0,
    },
    sigilProgress: {},
    completedSigils: [],
    rewards: [],
    selectedMods: { MALICE: null, HELLSTORM: null },
    activeTitle: null,
    unlockedMods: [],
    // MICRO_WARHEAD is the free starter ordnance, always owned + equipped.
    unlockedPowerWeapons: [PowerWeaponType.MICRO_WARHEAD],
    equippedPowerWeapon: PowerWeaponType.MICRO_WARHEAD,
    // Per-ordnance firing modifier (Phase 5) — all STANDARD until toggled.
    ordnanceModifiers: {},
    // No bite doctrine chosen yet — player picks one on first launch.
    equippedBiteDoctrine: null,
    // Field gadget — DRIFT is the default (BULWARK gadget removed).
    equippedGadget: GadgetType.DRIFT,
    // Rig identity — none chosen (neutral balance) until armed.
    equippedRig: null,
    // Bundle ownership is reconciled from Google Play on every native app start.
    paidRigBundleOwned: false,
    // Rig unlocks (RIG_UNLOCKS) — only the base rigs on a fresh profile; counters at zero.
    unlockedRigs: [],
    rigStats: defaultRigStats(),
    // Deploy Map economy — no Warbonds banked, boss meter empty, boss sealed.
    warbonds: 0,
    warbondsEarnedTotal: 0,
    bossMeter: 0,
    bossUnlocked: false,
    bossDefeated: false,
    bossProgress: { everDefeated: {}, clearedThisCycle: {}, killCount: {} },
    // Boss sigil slot — empty until the player unlocks + equips an artifact.
    equippedSigil: null,
    // Cannon tuning — tier 1, neutral sliders, no attachment.
    cannonTuning: { tier: 1, arc: 0.5, velocity: 0.5, impact: 0.5, attachment: null },
    // Shotgun ammo — STANDARD always owned + loaded; variants unlock with warbonds.
    unlockedShotgunAmmo: ['BUCK', 'SLUG', 'INCENDIARY'],
    equippedShotgunAmmo: 'BUCK',
    // Cannon attachments — none unlocked yet.
    unlockedAttachments: [],
    // Combat assist — never chosen yet (null), so the device default applies:
    // ON for touch-first mobile/tablet, OFF for desktop. Flipping the
    // Settings toggle stores an explicit boolean that always wins.
    assistAutoFire: null,
    assistAutoFireChosen: false,
    // Persistent skill progression (Phase 4) — earned by playing, spent on the
    // SKILLS screen for account-wide combat upgrades. Fresh profiles start empty.
    skillPoints: 0,
    skillPointsEarnedTotal: 0,
    skills: {},
    keyBindings: { ...DEFAULT_KEY_BINDINGS },
    // First-deployment combat primer — unseen on a fresh profile so the very
    // first live run shows the one-time control doctrine overlay.
    combatPrimerSeen: false,
    skirmishNextRunBoon: null,
    // SECOND COURSE — the SEAL. No key fragments collected, MOLOCH sealed.
    keyFragments: [],
    expansionBossUnlocked: false,
    expansionBossDefeated: false,
    // SLICE G — skirmish core loop meta.
    veteranXp: 0,
    veteranXpEarnedTotal: 0,
    skirmishHighestTier: 1,
    skirmishBestWaves: 0,
    skirmishBeastKills: 0,
    skirmishRuns: 0,
    skirmishKillsTotal: 0,
    apexSpecs: {},
  };
}

export const RIG_STAT_KEYS: readonly string[] = [
  'totalKills', 'primaryKills', 'secondaryKills', 'dashKills', 'combatDeaths', 'pitBestScore',
  'pitBossDefeated', 'skirmishBestTier', 'blackHoleDeaths', 'maxTeethWin',
  'molochDefeated', 'basilCode', 'supporterCode',
];
export function defaultRigStats(): Record<string, number> {
  const s: Record<string, number> = {};
  for (const k of RIG_STAT_KEYS) s[k] = 0;
  return s;
}
/** Saved counters, or (older saves) counters seeded from events the save already recorded. */
function parseRigStats(parsed: any): Record<string, number> {
  const s = defaultRigStats();
  const n = (v: unknown) => (Number.isFinite(Number(v)) ? Math.max(0, Math.floor(Number(v))) : 0);
  if (parsed.rigStats && typeof parsed.rigStats === 'object') {
    for (const k of RIG_STAT_KEYS) s[k] = n(parsed.rigStats[k]);
    return s;
  }
  const m = parsed.lifetimeMetrics || {};
  s.totalKills = n(m.enemiesKilled);
  s.dashKills = n(m.dashKills);
  s.secondaryKills = n(m.shotgunKills);
  s.skirmishBestTier = n(parsed.skirmishHighestTier);
  s.molochDefeated = parsed.expansionBossDefeated ? 1 : 0;
  s.blackHoleDeaths = parsed.typhonUnlocked ? 1 : 0;
  return s;
}

const VALID_BITE_DOCTRINES = ['SABRE', 'TIGER', 'SHARK', 'CROC'];
const VALID_RIGS = ['BLUE', 'YELLOW', 'RED', 'BLACK', 'PACKHUNTER', 'REVENANT', 'BEHEMOTH', 'DEATHBLOSSOM', 'THORN', 'TEMPEST', 'JACKAL', 'HYDRA', 'MONSOON', 'TYPHON', 'WULF', 'FROST', 'BASELINE', 'SCRAPHEAP', 'BRUISER', 'SARGE', 'MASTODON'];

function legacyRankFromSavedData(parsed: any): { level: number; progress: number } {
  const m = parsed?.lifetimeMetrics || {};
  let remaining = Math.max(0,
    (Number(m.enemiesKilled) || 0) + (Number(m.totalDevours) || 0) * 3
    + (Number(m.dashKills) || 0) * 2 + (Number(m.wavesCleared) || 0) * 20
    + (Number(parsed.completedRuns) || 0) * 40);
  let level = 1;
  let need = 100;
  while (remaining >= need && level < 99) {
    remaining -= need;
    level++;
    need = Math.floor(need * 1.18);
  }
  return { level, progress: need > 0 ? Math.max(0, Math.min(1, remaining / need)) : 0 };
}

function resolveLifetimePlaytime(parsed: any): number {
  const savedTime = Number(parsed?.lifetimePlaytimeSeconds);
  if (Number.isFinite(savedTime) && savedTime >= 0) return Math.floor(Math.min(Number.MAX_SAFE_INTEGER, savedTime));

  const historicalTime = Number(parsed?.lifetimeMetrics?.timeSurvived);
  const savedLevel = Number(parsed?.operatorLevel);
  const savedXp = Number(parsed?.operatorXp);
  let convertedProgress = 0;
  if (Number.isFinite(savedLevel) && savedLevel >= 1) {
    convertedProgress = legacyProgressToPlaytime(savedLevel, savedXp);
  } else {
    const legacy = legacyRankFromSavedData(parsed);
    const legacyXp = Math.floor(legacy.progress * operatorXpToNextLevel(legacy.level));
    convertedProgress = legacyProgressToPlaytime(legacy.level, legacyXp);
  }
  return Math.floor(Math.min(Number.MAX_SAFE_INTEGER, Math.max(
    Number.isFinite(historicalTime) ? Math.max(0, historicalTime) : 0,
    convertedProgress,
  )));
}

function normalizeEquipmentUsage(parsed: any): ProfileEquipmentUsage {
  const source = parsed?.equipmentUsage && typeof parsed.equipmentUsage === 'object' ? parsed.equipmentUsage : {};
  const normalize = (value: any, allowed: Set<string>): Record<string, number> => {
    const result: Record<string, number> = {};
    if (!value || typeof value !== 'object') return result;
    for (const [id, count] of Object.entries(value)) {
      const n = Number(count);
      if (allowed.has(id) && Number.isFinite(n) && n > 0) result[id] = Math.floor(n);
    }
    return result;
  };
  return {
    rigs: normalize(source.rigs, new Set(VALID_RIGS)),
    gadgets: normalize(source.gadgets, new Set([...Object.values(GadgetType), ...GADGET_CATALOG.map((g) => String(g.type))])),
  };
}

function normalizeLifetimeMetrics(parsed: any): PlayerProfile['lifetimeMetrics'] {
  const defaults = defaultProfile().lifetimeMetrics;
  const source = parsed?.lifetimeMetrics && typeof parsed.lifetimeMetrics === 'object' ? parsed.lifetimeMetrics : {};
  const normalized = { ...defaults };
  for (const key of Object.keys(defaults) as SigilMetric[]) {
    const value = Number(source[key]);
    if (Number.isFinite(value) && value >= 0) normalized[key] = value;
  }
  return normalized;
}

function normalizeOrdnanceKills(parsed: any): Partial<Record<PowerWeaponType, number>> {
  const source = parsed?.ordnanceKills && typeof parsed.ordnanceKills === 'object' ? parsed.ordnanceKills : {};
  const normalized: Partial<Record<PowerWeaponType, number>> = {};
  for (const type of Object.values(PowerWeaponType)) {
    const value = Number(source[type]);
    if (Number.isFinite(value) && value > 0) normalized[type] = Math.floor(value);
  }
  return normalized;
}

function normalizedBossProgress(parsed: any): PlayerProfile['bossProgress'] {
  const source = parsed?.bossProgress && typeof parsed.bossProgress === 'object' ? parsed.bossProgress : {};
  const killCount: Record<string, number> = {};
  const legacyKills = source.killCount && typeof source.killCount === 'object' ? source.killCount : {};
  const legacyNgKills = source.ngPlusKillCount && typeof source.ngPlusKillCount === 'object' ? source.ngPlusKillCount : {};
  for (const boss of ['BASTION', 'TRIAD', 'UMBRA']) {
    const kills = Math.max(0, Math.floor(Number(legacyKills[boss]) || 0));
    // Preserve already-earned T3 sigils while retiring NG+ state.
    killCount[boss] = Math.max(kills, Number(legacyNgKills[boss]) > 0 ? 3 : 0);
  }
  return {
    everDefeated: source.everDefeated && typeof source.everDefeated === 'object' ? { ...source.everDefeated } : {},
    clearedThisCycle: source.clearedThisCycle && typeof source.clearedThisCycle === 'object' ? { ...source.clearedThisCycle } : {},
    killCount,
  };
}

function backupLegacyProfile(raw: string, version: number): boolean {
  try {
    const backupBaseKey = `${STORAGE_KEY}_backup_v${version}`;
    let backupKey = backupBaseKey;
    let existing = localStorage.getItem(backupKey);
    if (existing === raw) return true;
    let suffix = 2;
    while (existing !== null) {
      backupKey = `${backupBaseKey}_${suffix++}`;
      existing = localStorage.getItem(backupKey);
      if (existing === raw) return true;
    }
    localStorage.setItem(backupKey, raw);
    return localStorage.getItem(backupKey) === raw;
  } catch {
    return false;
  }
}

function clearPendingLegacyBackup(raw: string, version: number): void {
  if (pendingLegacyProfileBackup?.raw === raw && pendingLegacyProfileBackup.version === version) {
    pendingLegacyProfileBackup = null;
  }
}

export function loadProfile(): PlayerProfile {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultProfile();
    let parsed: any;
    try {
      parsed = JSON.parse(raw);
    } catch {
      const backedUp = backupLegacyProfile(raw, 0);
      if (backedUp) clearPendingLegacyBackup(raw, 0);
      else pendingLegacyProfileBackup = { raw, version: 0 };
      return defaultProfile();
    }
    const savedSchemaVersion = Math.max(0, Math.floor(Number(parsed?.schemaVersion) || 0));
    if (savedSchemaVersion !== PROFILE_SCHEMA_VERSION) {
      const backupVersion = savedSchemaVersion || 1;
      if (backupLegacyProfile(raw, backupVersion)) clearPendingLegacyBackup(raw, backupVersion);
      else pendingLegacyProfileBackup = { raw, version: backupVersion };
    }
    // Merge with defaults to handle schema upgrades
    const def = defaultProfile();
    const legacyRank = legacyRankFromSavedData(parsed);
    const lifetimePlaytimeSeconds = resolveLifetimePlaytime(parsed);
    const operatorLevel = operatorProgressFromPlaytime(lifetimePlaytimeSeconds).level;
    const rigStats = parseRigStats(parsed);
    const isLegacyProgressSave = parsed.operatorLevel === undefined || parsed.operatorLevel === null;
    const unlockedRigs = Array.isArray(parsed.unlockedRigs)
      ? parsed.unlockedRigs.filter((r: any) => VALID_RIGS.includes(r))
      : [...def.unlockedRigs];
    // MONSOON used to unlock at legacy Predator Rank 20; preserve that access
    // while replacing the rank gate with a normal-play kill milestone.
    if (isLegacyProgressSave && (legacyRank.level >= 20 || Number(parsed.rigStats?.playerLevel) >= 20)
      && !unlockedRigs.includes('MONSOON')) {
      unlockedRigs.push('MONSOON');
    }
    // Migration: legacy profiles that "completed" a sigil are seeded at level 1.
    const sigilProgress: Record<string, SigilLevelProgress> = { ...(parsed.sigilProgress || {}) };
    if (Array.isArray(parsed.completedSigils)) {
      for (const id of parsed.completedSigils) {
        // Skip milestone bookkeeping keys ("sigilId:rewardId"); only seed real sigil ids.
        if (typeof id === 'string' && !id.includes(':') && !sigilProgress[id]) {
          sigilProgress[id] = { level: 1, progress: 0 };
        }
      }
    }
    const validKeyFragments = new Set<string>(KEY_FRAGMENT_ORDER);
    const keyFragments: string[] = Array.isArray(parsed.keyFragments)
      ? Array.from(new Set((parsed.keyFragments as unknown[]).filter(
        (fragment): fragment is string => typeof fragment === 'string' && validKeyFragments.has(fragment),
      )))
      : [];
    const allKeyFragmentsCollected = KEY_FRAGMENT_ORDER.every((fragment) => keyFragments.includes(fragment));
    const profile: PlayerProfile = {
      schemaVersion: PROFILE_SCHEMA_VERSION,
      commanderName: typeof parsed.commanderName === 'string' ? parsed.commanderName : def.commanderName,
      completedRuns: parsed.completedRuns ?? def.completedRuns,
      operatorLevel,
      lifetimePlaytimeSeconds,
      equipmentUsage: normalizeEquipmentUsage(parsed),
      ordnanceKills: normalizeOrdnanceKills(parsed),
      lifetimeMetrics: normalizeLifetimeMetrics(parsed),
      sigilProgress,
      completedSigils: parsed.completedSigils ?? def.completedSigils,
      rewards: parsed.rewards ?? def.rewards,
      selectedMods: { ...def.selectedMods, ...(parsed.selectedMods || {}) },
      activeTitle: parsed.activeTitle ?? def.activeTitle,
      unlockedMods: Array.isArray(parsed.unlockedMods) ? parsed.unlockedMods : def.unlockedMods,
      // Ordnance loadout — always guarantee MICRO_WARHEAD is owned so the player
      // is never left with an empty heavy slot after a migration.
      unlockedPowerWeapons: (() => {
        const list = Array.isArray(parsed.unlockedPowerWeapons)
          ? parsed.unlockedPowerWeapons.filter((w: any): w is PowerWeaponType =>
              Object.values(PowerWeaponType).includes(w))
          : [];
        if (!list.includes(PowerWeaponType.MICRO_WARHEAD)) list.unshift(PowerWeaponType.MICRO_WARHEAD);
        return list;
      })(),
      equippedPowerWeapon: ORDNANCE_CATALOG.some((e) => e.type === parsed.equippedPowerWeapon)
        ? parsed.equippedPowerWeapon
        : def.equippedPowerWeapon,
      // Per-ordnance firing modifier — keep only valid STANDARD/ALT values.
      ordnanceModifiers: (() => {
        const out: Record<string, OrdnanceModifier> = {};
        const src = (parsed.ordnanceModifiers && typeof parsed.ordnanceModifiers === 'object')
          ? parsed.ordnanceModifiers : {};
        for (const k of Object.keys(src)) {
          if (src[k] === 'ALT' || src[k] === 'STANDARD') out[k] = src[k];
        }
        return out;
      })(),
      // Bite doctrine — validate against known ids; unknown/legacy → null (unpicked).
      equippedBiteDoctrine: VALID_BITE_DOCTRINES.includes(parsed.equippedBiteDoctrine)
        ? parsed.equippedBiteDoctrine
        : def.equippedBiteDoctrine,
      // Field gadget — validate against known ids; unknown/legacy → BULWARK default.
      equippedGadget: (Object.values(GadgetType).includes(parsed.equippedGadget)
        && ![GadgetType.BULWARK, GadgetType.SKIFF, GadgetType.WIRE_TRACK].includes(parsed.equippedGadget))
        ? parsed.equippedGadget
        : def.equippedGadget,
      // Rig identity — validate; unknown/legacy → null (neutral). A temporarily
      // disabled rig (DISABLED_RIG_IDS) is unequipped on load, never restored.
      equippedRig: VALID_RIGS.includes(parsed.equippedRig)
        && !(DISABLED_RIG_IDS as readonly string[]).includes(parsed.equippedRig)
        ? parsed.equippedRig
        : def.equippedRig,
      // Never restore paid access from a client-editable localStorage value.
      // Native purchase ownership is reconciled with Google Play at startup.
      paidRigBundleOwned: false,
      unlockedRigs: Array.from(new Set(unlockedRigs)),
      rigStats,
      // Deploy Map economy — carry forward with safe fallbacks for old saves.
      warbonds: parsed.warbonds ?? def.warbonds,
      warbondsEarnedTotal: parsed.warbondsEarnedTotal ?? parsed.warbonds ?? def.warbondsEarnedTotal,
      bossMeter: parsed.bossMeter ?? def.bossMeter,
      bossUnlocked: parsed.bossUnlocked ?? def.bossUnlocked,
      bossDefeated: parsed.bossDefeated ?? def.bossDefeated,
      bossProgress: normalizedBossProgress(parsed),
      equippedSigil: (['RESOLVE', 'INTEGRITY', 'CONVICTION'].includes(parsed.equippedSigil)
        ? parsed.equippedSigil : def.equippedSigil),
      cannonTuning: {
        tier: parsed.cannonTuning?.tier ?? def.cannonTuning.tier,
        arc: parsed.cannonTuning?.arc ?? def.cannonTuning.arc,
        velocity: parsed.cannonTuning?.velocity ?? def.cannonTuning.velocity,
        impact: parsed.cannonTuning?.impact ?? def.cannonTuning.impact,
        attachment: (['RATE', 'VELOCITY', 'DAMAGE'].includes(parsed.cannonTuning?.attachment)
          ? parsed.cannonTuning.attachment : def.cannonTuning.attachment),
      },
      // Menu rework: every shotgun buff is free from the start.
      unlockedShotgunAmmo: [...def.unlockedShotgunAmmo],
      equippedShotgunAmmo: (['BUCK', 'SLUG', 'INCENDIARY'].includes(parsed.equippedShotgunAmmo)
        ? parsed.equippedShotgunAmmo : def.equippedShotgunAmmo),
      unlockedAttachments: Array.isArray(parsed.unlockedAttachments) ? parsed.unlockedAttachments : def.unlockedAttachments,
      // Legacy saves stored a plain boolean (default false) while mobile
      // auto-fire overrode the toggle, so a legacy value cannot tell an
      // explicit choice from the old default. Only honour the stored value
      // when the player chose it under the tri-state scheme; otherwise reset
      // to null = device default (mobile/tablet touch ON, desktop OFF).
      assistAutoFireChosen: parsed.assistAutoFireChosen === true,
      assistAutoFire: parsed.assistAutoFireChosen === true && typeof parsed.assistAutoFire === 'boolean'
        ? parsed.assistAutoFire
        : def.assistAutoFire,
      skillPoints: parsed.skillPoints ?? def.skillPoints,
      skillPointsEarnedTotal: parsed.skillPointsEarnedTotal ?? parsed.skillPoints ?? def.skillPointsEarnedTotal,
      skills: (parsed.skills && typeof parsed.skills === 'object') ? { ...parsed.skills } : { ...def.skills },
      keyBindings: (() => {
        const merged = { ...DEFAULT_KEY_BINDINGS };
        if (parsed.keyBindings && typeof parsed.keyBindings === 'object') {
          for (const [k, v] of Object.entries(parsed.keyBindings)) {
            if (typeof v === 'string' && k in DEFAULT_KEY_BINDINGS) merged[k] = v;
          }
        }
        return merged;
      })(),
      combatPrimerSeen: parsed.combatPrimerSeen ?? def.combatPrimerSeen,
      skirmishNextRunBoon: parsed.skirmishNextRunBoon ?? def.skirmishNextRunBoon,
      // SECOND COURSE — normalized above; a complete key set always opens the seal.
      keyFragments,
      expansionBossUnlocked: parsed.expansionBossUnlocked === true || allKeyFragmentsCollected,
      expansionBossDefeated: parsed.expansionBossDefeated ?? def.expansionBossDefeated,
      veteranXp: Math.max(0, Math.floor(Number(parsed.veteranXp) || 0)),
      veteranXpEarnedTotal: Math.max(0, Math.floor(Number(parsed.veteranXpEarnedTotal ?? parsed.veteranXp) || 0)),
      skirmishHighestTier: Math.min(SKIRMISH_TIERS.MAX_TIER, Math.max(1, Math.floor(Number(parsed.skirmishHighestTier) || 1))),
      skirmishBestWaves: Math.max(0, Math.floor(Number(parsed.skirmishBestWaves) || 0)),
      skirmishBeastKills: Math.max(0, Math.floor(Number(parsed.skirmishBeastKills) || 0)),
      skirmishRuns: Math.max(0, Math.floor(Number(parsed.skirmishRuns) || 0)),
      skirmishKillsTotal: Math.max(0, Math.floor(Number(parsed.skirmishKillsTotal) || 0)),
      apexSpecs: (parsed.apexSpecs && typeof parsed.apexSpecs === 'object') ? { ...parsed.apexSpecs } : {},
    };
    // Commit migration only after a verified backup; saveProfile retries a failed
    // backup later and refuses to replace the original profile until it succeeds.
    if (savedSchemaVersion < PROFILE_SCHEMA_VERSION
      && !pendingLegacyProfileBackup) saveProfile(profile);
    return profile;
  } catch {
    if (raw) {
      if (backupLegacyProfile(raw, 0)) clearPendingLegacyBackup(raw, 0);
      else pendingLegacyProfileBackup = { raw, version: 0 };
    }
    return defaultProfile();
  }
}

/** SLICE G — bank a finished skirmish run: Veteran XP (balance + lifetime) and
 *  the new tier floor. Pure — returns a new profile; caller saves. */
export function bankSkirmishRun(profile: PlayerProfile, xp: number, tierReached: number, maxTier: number, waves: number = 0, beasts: number = 0, kills: number = 0): PlayerProfile {
  const n = (v: unknown) => (Number.isFinite(Number(v)) ? Math.max(0, Math.floor(Number(v))) : 0);
  const gain = n(xp);
  return {
    ...profile,
    skirmishBestWaves: Math.max(n(profile.skirmishBestWaves), n(waves)),
    skirmishBeastKills: n(profile.skirmishBeastKills) + n(beasts),
    skirmishRuns: n(profile.skirmishRuns) + 1,
    skirmishKillsTotal: n(profile.skirmishKillsTotal) + n(kills),
    veteranXp: n(profile.veteranXp) + gain,
    veteranXpEarnedTotal: n(profile.veteranXpEarnedTotal) + gain,
    skirmishHighestTier: Math.min(maxTier, Math.max(n(profile.skirmishHighestTier) || 1, n(tierReached))),
  };
}

/** SLICE H — buy the next rank of an Apex Spec with Veteran XP. Pure. */
export function investApexSpec(
  profile: PlayerProfile, specId: string, maxRank: number, cost: number,
): { profile: PlayerProfile; invested: boolean } {
  const cur = profile.apexSpecs?.[specId] ?? 0;
  if (!Number.isFinite(cost) || cost <= 0) return { profile, invested: false };
  if (cur >= maxRank || profile.veteranXp < cost) return { profile, invested: false };
  return {
    profile: {
      ...profile,
      veteranXp: profile.veteranXp - cost,
      apexSpecs: { ...(profile.apexSpecs ?? {}), [specId]: cur + 1 },
    },
    invested: true,
  };
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    if (pendingLegacyProfileBackup) {
      if (!backupLegacyProfile(pendingLegacyProfileBackup.raw, pendingLegacyProfileBackup.version)) return;
      pendingLegacyProfileBackup = null;
    }
    // Google Play owns the entitlement; do not serialize even the live in-memory
    // mirror into the user-editable profile save.
    const { paidRigBundleOwned: _runtimeOnly, ...persistedProfile } = {
      ...profile,
      schemaVersion: PROFILE_SCHEMA_VERSION,
      operatorLevel: operatorProgressFromPlaytime(profile.lifetimePlaytimeSeconds).level,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(persistedProfile));
  } catch {
    // Storage full or unavailable — silently fail
  }
}

/** Increment completed run count */
export function recordRunCompletion(profile: PlayerProfile): PlayerProfile {
  return { ...profile, completedRuns: profile.completedRuns + 1 };
}

/** Accumulate lifetime metrics from a single run */
export function accumulateMetrics(
  profile: PlayerProfile,
  runMetrics: Partial<Record<SigilMetric, number>>
): PlayerProfile {
  const updated = { ...profile.lifetimeMetrics };
  for (const [key, val] of Object.entries(runMetrics)) {
    if (val != null && key in updated) {
      updated[key as SigilMetric] += val;
    }
  }
  return { ...profile, lifetimeMetrics: updated };
}

/** Mark a sigil as completed and inject its reward */
export function completeSigil(
  profile: PlayerProfile,
  sigilId: string,
  rewardId: string
): PlayerProfile {
  return {
    ...profile,
    completedSigils: profile.completedSigils.includes(sigilId)
      ? profile.completedSigils
      : [...profile.completedSigils, sigilId],
    rewards: profile.rewards.includes(rewardId)
      ? profile.rewards
      : [...profile.rewards, rewardId],
  };
}

/** Current mastery level of a sigil (0 if never leveled). */
export function getSigilLevel(profile: PlayerProfile, sigilId: string): number {
  return profile.sigilProgress[sigilId]?.level ?? 0;
}

/** Read (level, progress) for a sigil, defaulting to a fresh level-0 record. */
export function getSigilProgress(profile: PlayerProfile, sigilId: string): SigilLevelProgress {
  return profile.sigilProgress[sigilId] ?? { level: 0, progress: 0 };
}

/** Persist updated (level, progress) for a sigil. */
export function setSigilProgress(
  profile: PlayerProfile,
  sigilId: string,
  level: number,
  progress: number
): PlayerProfile {
  return {
    ...profile,
    sigilProgress: { ...profile.sigilProgress, [sigilId]: { level, progress } },
  };
}

// ===== SKILL POINTS — persistent, rig-agnostic progression (Phase 4) =====

/** Skill points earned from a completed run. A participation floor of 1 means
 *  every finished mission advances progression; deeper waves and a boss kill
 *  pay more so aggression and endurance are both rewarded. */
export function computeSkillPointAward(run: { wavesCleared: number; bossKill: boolean }): number {
  return 1 + Math.floor(run.wavesCleared / 4) + (run.bossKill ? 2 : 0);
}

/** Bank skill points (returns new profile). Tracks the lifetime earned total. */
export function awardSkillPoints(profile: PlayerProfile, amount: number): PlayerProfile {
  if (amount <= 0) return profile;
  return {
    ...profile,
    skillPoints: profile.skillPoints + amount,
    skillPointsEarnedTotal: profile.skillPointsEarnedTotal + amount,
  };
}

/** Invest one point into a skill. No-ops if the player has no points to spend
 *  or the skill is already at max rank. Returns the (possibly unchanged)
 *  profile plus whether an investment actually happened (for SFX/telemetry). */
export function investSkill(
  profile: PlayerProfile,
  skillId: string,
  maxRank: number
): { profile: PlayerProfile; invested: boolean } {
  const cur = profile.skills[skillId] ?? 0;
  if (profile.skillPoints <= 0 || cur >= maxRank) return { profile, invested: false };
  return {
    profile: {
      ...profile,
      skillPoints: profile.skillPoints - 1,
      skills: { ...profile.skills, [skillId]: cur + 1 },
    },
    invested: true,
  };
}

// ===== DEPLOY MAP ECONOMY — Warbonds currency & Boss Meter progression =====

/** Bank Warbonds from a completed mission (returns new profile). Tracks the
 *  lifetime earned total alongside the spendable balance. */
export function awardWarbonds(profile: PlayerProfile, amount: number): PlayerProfile {
  if (amount <= 0) return profile;
  return {
    ...profile,
    warbonds: profile.warbonds + amount,
    warbondsEarnedTotal: profile.warbondsEarnedTotal + amount,
  };
}

/** Advance the Boss Meter by a mission's contribution. Clamps to [0, max] and
 *  flips bossUnlocked to true the moment the meter fills. Returns new profile. */
export function addBossMeter(profile: PlayerProfile, amount: number, max: number): PlayerProfile {
  if (amount <= 0 || profile.bossUnlocked) return profile;
  const next = Math.min(profile.bossMeter + amount, max);
  return {
    ...profile,
    bossMeter: next,
    bossUnlocked: next >= max ? true : profile.bossUnlocked,
  };
}

/** Mark the boss as defeated (replayable — idempotent). */
export function markBossDefeated(profile: PlayerProfile): PlayerProfile {
  if (profile.bossDefeated) return profile;
  return { ...profile, bossDefeated: true };
}

// ===== BOSS SIGILS =====
import type { BossId, BossSigilId } from './types';

/** Record a boss defeat, preserving hierarchy progress and lifetime sigil tiers. */
export function recordBossKill(profile: PlayerProfile, boss: BossId): PlayerProfile {
  const bp = profile.bossProgress;
  const killCount = { ...(bp.killCount || {}) };
  killCount[boss] = (killCount[boss] || 0) + 1;
  return {
    ...profile,
    bossProgress: {
      everDefeated: { ...bp.everDefeated, [boss]: true },
      clearedThisCycle: { ...bp.clearedThisCycle, [boss]: true },
      killCount,
    },
    bossDefeated: true,
  };
}

/** Equip a boss sigil into the single slot (null clears it). Only sigils the
 *  player owns (tier >= 1) can be equipped. */
export function setEquippedSigil(profile: PlayerProfile, id: BossSigilId | null): PlayerProfile {
  return { ...profile, equippedSigil: id };
}

// ===== CANNON TUNING + SHOTGUN AMMO =====

/** Update the cannon tuning sliders/attachment (tier is raised only via unlock). */
export function setCannonTuning(
  profile: PlayerProfile,
  patch: Partial<PlayerProfile['cannonTuning']>,
): PlayerProfile {
  const t = { ...profile.cannonTuning, ...patch };
  t.arc = Math.max(0, Math.min(1, t.arc));
  t.velocity = Math.max(0, Math.min(1, t.velocity));
  t.impact = Math.max(0, Math.min(1, t.impact));
  t.tier = Math.max(1, Math.min(3, t.tier));
  return { ...profile, cannonTuning: t };
}

/** Spend warbonds to raise the cannon tuning tier by one (max 3). */
export function unlockCannonTier(profile: PlayerProfile, cost: number): PlayerProfile {
  if (profile.cannonTuning.tier >= 3) return profile;
  if (profile.warbonds < cost) return profile;
  return {
    ...profile,
    warbonds: profile.warbonds - cost,
    cannonTuning: { ...profile.cannonTuning, tier: profile.cannonTuning.tier + 1 },
  };
}

/** Spend warbonds to unlock a shotgun ammo variant. */
export function unlockShotgunAmmo(
  profile: PlayerProfile,
  entry: { id: import('./types').ShotgunAmmoId; warbondCost: number },
): PlayerProfile {
  if (profile.unlockedShotgunAmmo.includes(entry.id)) return profile;
  if (entry.warbondCost > 0 && profile.warbonds < entry.warbondCost) return profile;
  return {
    ...profile,
    warbonds: profile.warbonds - Math.max(0, entry.warbondCost),
    unlockedShotgunAmmo: [...profile.unlockedShotgunAmmo, entry.id],
  };
}

/** Load an owned shotgun ammo variant. */
export function setShotgunAmmo(profile: PlayerProfile, id: import('./types').ShotgunAmmoId): PlayerProfile {
  return { ...profile, equippedShotgunAmmo: id };
}

/** Spend warbonds to unlock a cannon attachment. */
export function unlockAttachment(
  profile: PlayerProfile,
  entry: { id: string; warbondCost: number },
): PlayerProfile {
  if (profile.unlockedAttachments.includes(entry.id)) return profile;
  if (entry.warbondCost > 0 && profile.warbonds < entry.warbondCost) return profile;
  return {
    ...profile,
    warbonds: profile.warbonds - Math.max(0, entry.warbondCost),
    unlockedAttachments: [...profile.unlockedAttachments, entry.id],
  };
}

/** Legacy mods remain available without a removed currency gate. */
export function isModUnlocked(profile: PlayerProfile, mod: { id: string }): boolean {
  void profile;
  void mod;
  return true;
}

/** Preserve prior mod ownership; new mod unlocks do not consume a currency. */
export function unlockMod(profile: PlayerProfile, mod: { id: string }): PlayerProfile {
  return profile.unlockedMods.includes(mod.id)
    ? profile
    : { ...profile, unlockedMods: [...profile.unlockedMods, mod.id] };
}

// ===== HEAVY ORDNANCE — Workbench crafting & loadout (Phase 33 / Chunk 3) =====

/** An ordnance variant is available to equip if free or already purchased. */
export function isPowerWeaponUnlocked(
  profile: PlayerProfile,
  entry: { type: PowerWeaponType; warbondCost: number }
): boolean {
  // Menu rework: all ordnance is unlocked from the start.
  void profile; void entry;
  return true;
}

/** Spend Warbonds to permanently unlock an ordnance variant. Returns the
 *  same profile unchanged if already owned or unaffordable. */
export function unlockPowerWeapon(
  profile: PlayerProfile,
  entry: { type: PowerWeaponType; warbondCost: number }
): PlayerProfile {
  if (isPowerWeaponUnlocked(profile, entry)) return profile;
  if (profile.warbonds < entry.warbondCost) return profile;
  return {
    ...profile,
    warbonds: profile.warbonds - entry.warbondCost,
    unlockedPowerWeapons: [...profile.unlockedPowerWeapons, entry.type],
  };
}

/** Set the carried heavy-ordnance loadout.
 *  Free ordnance (warbondCost <= 0) is always equippable; paid variants must be
 *  purchased first. Endgame-locked ordnance can never be equipped. */
export function setPowerWeaponLoadout(
  profile: PlayerProfile,
  type: PowerWeaponType
): PlayerProfile {
  // Menu rework: any catalog ordnance can be equipped.
  if (!ORDNANCE_CATALOG.some((e) => e.type === type)) return profile;
  return { ...profile, equippedPowerWeapon: type };
}

/** Cycle a single ordnance's firing MODIFIER (Phase 5): STANDARD <-> ALT.
 *  Called when the player re-clicks the already-equipped ordnance card in the
 *  Arsenal. Returns the new profile plus the resulting modifier so the caller
 *  can toast the mode. */
export function cycleOrdnanceModifier(
  profile: PlayerProfile,
  type: PowerWeaponType
): { profile: PlayerProfile; modifier: OrdnanceModifier } {
  const cur: OrdnanceModifier = profile.ordnanceModifiers?.[type] === 'ALT' ? 'ALT' : 'STANDARD';
  const next: OrdnanceModifier = cur === 'ALT' ? 'STANDARD' : 'ALT';
  const ordnanceModifiers = { ...(profile.ordnanceModifiers ?? {}), [type]: next };
  return { profile: { ...profile, ordnanceModifiers }, modifier: next };
}

/** Set the active weapon mod for a slot */
export function setWeaponMod(
  profile: PlayerProfile,
  slot: WeaponSlot,
  modId: string | null
): PlayerProfile {
  return {
    ...profile,
    selectedMods: { ...profile.selectedMods, [slot]: modId },
  };
}

/** Set the equipped field gadget (SHIFT-key ability). */
export function setGadget(
  profile: PlayerProfile,
  gadget: GadgetType
): PlayerProfile {
  if (!Object.values(GadgetType).includes(gadget)) return profile;
  return { ...profile, equippedGadget: gadget };
}

/** Arm a rig identity (or clear it with null). Validated against known ids. */
export function setRig(
  profile: PlayerProfile,
  id: string | null,
): PlayerProfile {
  if (id !== null && !VALID_RIGS.includes(id)) return profile;
  if (id !== null && (DISABLED_RIG_IDS as readonly string[]).includes(id)) return profile;
  return { ...profile, equippedRig: id };
}

/** Set the chosen Bite Doctrine (God-aligned tooth archetype). Pass null to reset. */
export function setBiteDoctrine(
  profile: PlayerProfile,
  id: string | null
): PlayerProfile {
  if (id !== null && !VALID_BITE_DOCTRINES.includes(id)) return profile;
  return { ...profile, equippedBiteDoctrine: id };
}

// ============================================================
// OPERATOR LEVEL — uncapped lifetime playtime progression.
// ============================================================
export { operatorSecondsToNextLevel, operatorXpToNextLevel };

export function recordPlaytime(profile: PlayerProfile, deltaSeconds: number): PlayerProfile {
  const lifetimePlaytimeSeconds = addLifetimePlaytime(profile.lifetimePlaytimeSeconds, deltaSeconds);
  return {
    ...profile,
    lifetimePlaytimeSeconds,
    operatorLevel: operatorProgressFromPlaytime(lifetimePlaytimeSeconds).level,
  };
}

export function getOperatorProgress(profile: PlayerProfile) {
  return operatorProgressFromPlaytime(profile.lifetimePlaytimeSeconds);
}

export type EquipmentUsageCategory = keyof ProfileEquipmentUsage | 'ordnance';

export function recordEquipmentUse(
  profile: PlayerProfile, category: Exclude<EquipmentUsageCategory, 'ordnance'>, id: string | null | undefined,
): PlayerProfile {
  if (!id) return profile;
  const usage = profile.equipmentUsage ?? { rigs: {}, gadgets: {} };
  const bucket = usage[category] ?? {};
  return {
    ...profile,
    equipmentUsage: {
      ...usage,
      [category]: { ...bucket, [id]: (Number(bucket[id]) || 0) + 1 },
    },
  };
}

export function getFavoriteEquipment(
  profile: PlayerProfile, category: EquipmentUsageCategory,
): { id: string; uses: number } | null {
  const bucket = category === 'ordnance'
    ? profile.ordnanceKills ?? {}
    : profile.equipmentUsage?.[category] ?? {};
  const favorite = Object.entries(bucket)
    .filter(([, uses]) => Number.isFinite(Number(uses)) && Number(uses) > 0)
    .sort(([idA, usesA], [idB, usesB]) => Number(usesB) - Number(usesA) || idA.localeCompare(idB))[0];
  return favorite ? { id: favorite[0], uses: Number(favorite[1]) } : null;
}

export function recordOrdnanceKill(profile: PlayerProfile, type: PowerWeaponType): PlayerProfile {
  if (!Object.values(PowerWeaponType).includes(type)) return profile;
  return {
    ...profile,
    ordnanceKills: {
      ...(profile.ordnanceKills ?? {}),
      [type]: (Number(profile.ordnanceKills?.[type]) || 0) + 1,
    },
  };
}

export type OperatorProfileProgress = ReturnType<typeof operatorProgressFromPlaytime>;
