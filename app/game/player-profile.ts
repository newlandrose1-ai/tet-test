/**
 * HELLSHOCK — Persistent Player Profile
 * localStorage-backed save system for meta-progression, sigil tracking, and weapon mods.
 */
import type { PlayerProfile, SigilMetric, SigilLevelProgress, WeaponSlot, OrdnanceModifier, ProfileEquipmentUsage } from './types';
import { PowerWeaponType, GadgetType, DEFAULT_KEY_BINDINGS, KEY_FRAGMENT_ORDER } from './types';
import { ORDNANCE_CATALOG, GADGET_CATALOG, SKIRMISH_TIERS } from './asset-config';

const STORAGE_KEY = 'hellshock_profile';

function defaultProfile(): PlayerProfile {
  return {
    commanderName: null,
    completedRuns: 0,
    operatorLevel: 1,
    operatorXp: 0,
    equipmentUsage: { rigs: {}, gadgets: {}, ordnance: {} },
    lifetimeMetrics: {
      dashKills: 0,
      totalDevours: 0,
      enemiesKilled: 0,
      wavesCleared: 0,
      score: 0,
      timeSurvived: 0,
      // HELLSTORM shotgun-pellet kills — feeds the THORN achievement unlock (500).
      shotgunKills: 0,
    },
    sigilProgress: {},
    completedSigils: [],
    rewards: [],
    selectedMods: { MALICE: null, HELLSTORM: null },
    activeTitle: null,
    goldenStars: 0,
    goldenStarsEarnedTotal: 0,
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
    bossProgress: { everDefeated: {}, clearedThisCycle: {}, killCount: {}, ngPlusKillCount: {} },
    // Boss sigil slot — empty until the player unlocks + equips an artifact.
    equippedSigil: null,
    // Cannon tuning — tier 1, neutral sliders, no attachment.
    cannonTuning: { tier: 1, arc: 0.5, velocity: 0.5, impact: 0.5, attachment: null },
    // Shotgun ammo — STANDARD always owned + loaded; variants unlock with warbonds.
    unlockedShotgunAmmo: ['BUCK', 'SLUG', 'INCENDIARY'],
    equippedShotgunAmmo: 'BUCK',
    // Cannon attachments — none unlocked yet.
    unlockedAttachments: [],
    ngPlusUnlocked: false,
    ngPlusActive: false,
    // Combat assist — auto-cannon proximity fire is opt-in, off by default so
    // the desktop skill experience is unchanged unless the player enables it.
    assistAutoFire: false,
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
  'molochDefeated', 'basilCode',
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
    + (Number(parsed.goldenStarsEarnedTotal) || 0) * 15 + (Number(parsed.completedRuns) || 0) * 40);
  let level = 1;
  let need = 100;
  while (remaining >= need && level < 99) {
    remaining -= need;
    level++;
    need = Math.floor(need * 1.18);
  }
  return { level, progress: need > 0 ? Math.max(0, Math.min(1, remaining / need)) : 0 };
}

function normalizeOperatorProgress(parsed: any): { level: number; xp: number } {
  const savedLevel = Number(parsed?.operatorLevel);
  const levelWasSaved = parsed?.operatorLevel !== undefined && parsed?.operatorLevel !== null && Number.isFinite(savedLevel);
  const level = Math.max(1, Math.min(50, Math.floor(levelWasSaved ? savedLevel : legacyRankFromSavedData(parsed).level)));
  if (level >= 50) return { level: 50, xp: 0 };
  const need = operatorXpToNextLevel(level);
  const savedXp = Number(parsed?.operatorXp);
  const xp = levelWasSaved && Number.isFinite(savedXp)
    ? Math.max(0, Math.min(need - 1, Math.floor(savedXp)))
    : Math.floor(legacyRankFromSavedData(parsed).progress * need);
  return { level, xp };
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
    ordnance: normalize(source.ordnance, new Set(Object.values(PowerWeaponType))),
  };
}

export function loadProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultProfile();
    const parsed = JSON.parse(raw);
    // Merge with defaults to handle schema upgrades
    const def = defaultProfile();
    const legacyRank = legacyRankFromSavedData(parsed);
    const operatorProgress = normalizeOperatorProgress(parsed);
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
    return {
      commanderName: typeof parsed.commanderName === 'string' ? parsed.commanderName : def.commanderName,
      completedRuns: parsed.completedRuns ?? def.completedRuns,
      operatorLevel: operatorProgress.level,
      operatorXp: operatorProgress.xp,
      equipmentUsage: normalizeEquipmentUsage(parsed),
      lifetimeMetrics: { ...def.lifetimeMetrics, ...(parsed.lifetimeMetrics || {}) },
      sigilProgress,
      completedSigils: parsed.completedSigils ?? def.completedSigils,
      rewards: parsed.rewards ?? def.rewards,
      selectedMods: { ...def.selectedMods, ...(parsed.selectedMods || {}) },
      activeTitle: parsed.activeTitle ?? def.activeTitle,
      // Migration: legacy "ichor" balances carry over 1:1 as Golden Stars so no
      // player loses their earned currency in the rename.
      goldenStars: parsed.goldenStars ?? parsed.ichor ?? def.goldenStars,
      goldenStarsEarnedTotal: parsed.goldenStarsEarnedTotal
        ?? parsed.goldenStars ?? parsed.ichor ?? def.goldenStarsEarnedTotal,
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
      // Rig identity — validate; unknown/legacy → null (neutral).
      equippedRig: VALID_RIGS.includes(parsed.equippedRig)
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
      bossProgress: {
        everDefeated: parsed.bossProgress?.everDefeated ?? {},
        clearedThisCycle: parsed.bossProgress?.clearedThisCycle ?? {},
        killCount: parsed.bossProgress?.killCount ?? {},
        ngPlusKillCount: parsed.bossProgress?.ngPlusKillCount ?? {},
      },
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
      ngPlusUnlocked: parsed.ngPlusUnlocked ?? def.ngPlusUnlocked,
      ngPlusActive: parsed.ngPlusActive ?? def.ngPlusActive,
      assistAutoFire: parsed.assistAutoFire ?? def.assistAutoFire,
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
  } catch {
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
    // Google Play owns the entitlement; do not serialize even the live in-memory
    // mirror into the user-editable profile save.
    const { paidRigBundleOwned: _runtimeOnly, ...persistedProfile } = profile;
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

/**
 * GOLDEN STAR award formula — aggression-weighted ONLY. Time survived is
 * deliberately excluded so the economy itself rewards predation, never passive
 * camping. Performance stars stack on top of the flat per-mission baseline
 * (see GC.STAR_MISSION_BASELINE, awarded separately on mission complete).
 */
export function computeStarAward(run: {
  totalDevours: number; dashKills: number; maxChain: number; wavesCleared: number;
}): number {
  return Math.round(
    run.totalDevours * 2 +
    run.dashKills * 6 +
    run.maxChain * 4 +
    run.wavesCleared * 15
  );
}

/**
 * Add Golden Stars to the profile (returns new profile). Tracks lifetime earned
 * total and clamps the live balance to the (currently uncapped) economy cap so
 * the architecture is cap-ready without locking a Phase 1 value.
 */
export function awardStars(profile: PlayerProfile, amount: number, cap: number | null = null): PlayerProfile {
  if (amount <= 0) return profile;
  const nextBalance = cap != null ? Math.min(profile.goldenStars + amount, cap) : profile.goldenStars + amount;
  return {
    ...profile,
    goldenStars: nextBalance,
    goldenStarsEarnedTotal: profile.goldenStarsEarnedTotal + amount,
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

// ===== BOSS SIGILS + NG+ progression =====
import type { BossId, BossSigilId } from './types';

/** Record a boss defeat: bump the lifetime kill count (and NG+ count when NG+
 *  is engaged), flip NG+ availability after the first UMBRA kill, and unlock the
 *  REVENANT rig on the second UMBRA kill. Also flips everDefeated/clearedThisCycle. */
export function recordBossKill(profile: PlayerProfile, boss: BossId): PlayerProfile {
  const bp = profile.bossProgress;
  const killCount = { ...(bp.killCount || {}) };
  const ngPlusKillCount = { ...(bp.ngPlusKillCount || {}) };
  killCount[boss] = (killCount[boss] || 0) + 1;
  if (profile.ngPlusActive) ngPlusKillCount[boss] = (ngPlusKillCount[boss] || 0) + 1;
  const umbraKills = killCount['UMBRA'] || 0;
  return {
    ...profile,
    bossProgress: {
      everDefeated: { ...bp.everDefeated, [boss]: true },
      clearedThisCycle: { ...bp.clearedThisCycle, [boss]: true },
      killCount,
      ngPlusKillCount,
    },
    bossDefeated: true,
    ngPlusUnlocked: profile.ngPlusUnlocked || umbraKills >= 1,
  };
}

/** Equip a boss sigil into the single slot (null clears it). Only sigils the
 *  player owns (tier >= 1) can be equipped. */
export function setEquippedSigil(profile: PlayerProfile, id: BossSigilId | null): PlayerProfile {
  return { ...profile, equippedSigil: id };
}

/** Toggle NG+ on/off (only meaningful once ngPlusUnlocked). */
export function setNgPlus(profile: PlayerProfile, active: boolean): PlayerProfile {
  // Menu rework: NG+ is available from the start.
  return { ...profile, ngPlusActive: active };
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

/** A mod is available to equip if it is free (cost 0) or has been unlocked. */
export function isModUnlocked(profile: PlayerProfile, mod: { id: string; starCost: number }): boolean {
  return mod.starCost <= 0 || profile.unlockedMods.includes(mod.id);
}

/** Spend Golden Stars to permanently unlock a mod. Returns the same profile if unaffordable. */
export function unlockMod(profile: PlayerProfile, mod: { id: string; starCost: number }): PlayerProfile {
  if (isModUnlocked(profile, mod)) return profile;
  if (profile.goldenStars < mod.starCost) return profile;
  return {
    ...profile,
    goldenStars: profile.goldenStars - mod.starCost,
    unlockedMods: [...profile.unlockedMods, mod.id],
  };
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
// OPERATOR LEVEL — persistent 1–50 prestige progression. Equipment unlocks
// remain independent; XP is awarded at match end, primarily for kills.
// ============================================================
export const OPERATOR_MAX_LEVEL = 50;

export function operatorXpToNextLevel(level: number): number {
  const current = Math.max(1, Math.min(OPERATOR_MAX_LEVEL, Math.floor(Number(level) || 1)));
  if (current >= OPERATOR_MAX_LEVEL) return 0;
  return Math.round(60 + current * 16 + current * current * 0.3);
}

export function operatorRankStage(level: number): string {
  if (level >= 50) return 'COLONEL';
  if (level >= 45) return 'MAJOR';
  if (level >= 35) return 'CAPTAIN';
  if (level >= 25) return 'LIEUTENANT';
  if (level >= 15) return 'SERGEANT';
  if (level >= 10) return 'CORPORAL';
  if (level >= 5) return 'PRIVATE';
  return 'RECRUIT';
}

export function computeOperatorXpAward(metrics: {
  enemiesKilled?: number; totalDevours?: number; dashKills?: number; wavesCleared?: number;
}): number {
  const whole = (n: unknown) => Number.isFinite(Number(n)) ? Math.max(0, Math.floor(Number(n))) : 0;
  return whole(metrics.enemiesKilled) * 2 + whole(metrics.totalDevours)
    + whole(metrics.dashKills) + whole(metrics.wavesCleared) * 5;
}

export function awardOperatorXp(profile: PlayerProfile, amount: number): PlayerProfile {
  let level = Math.max(1, Math.min(OPERATOR_MAX_LEVEL, Math.floor(Number(profile.operatorLevel) || 1)));
  let xp = Math.max(0, Math.floor(Number(profile.operatorXp) || 0)) + Math.max(0, Math.floor(Number(amount) || 0));
  while (level < OPERATOR_MAX_LEVEL) {
    const need = operatorXpToNextLevel(level);
    if (xp < need) break;
    xp -= need;
    level++;
  }
  if (level >= OPERATOR_MAX_LEVEL) xp = 0;
  return { ...profile, operatorLevel: level, operatorXp: xp };
}

export type EquipmentUsageCategory = keyof ProfileEquipmentUsage;

export function recordEquipmentUse(
  profile: PlayerProfile, category: EquipmentUsageCategory, id: string | null | undefined,
): PlayerProfile {
  if (!id) return profile;
  const usage = profile.equipmentUsage ?? { rigs: {}, gadgets: {}, ordnance: {} };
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
  const bucket = profile.equipmentUsage?.[category] ?? {};
  const favorite = Object.entries(bucket)
    .filter(([, uses]) => Number.isFinite(Number(uses)) && Number(uses) > 0)
    .sort(([idA, usesA], [idB, usesB]) => Number(usesB) - Number(usesA) || idA.localeCompare(idB))[0];
  return favorite ? { id: favorite[0], uses: Number(favorite[1]) } : null;
}

export interface PredatorRank {
  level: number;
  title: string;
  xp: number;
  curLevelXp: number;   // xp accumulated within the current level
  nextLevelXp: number;  // xp needed to reach the next level
  progress: number;     // 0..1 toward the next level
}

export function getPredatorRank(profile: PlayerProfile): PredatorRank {
  const level = Math.max(1, Math.min(OPERATOR_MAX_LEVEL, Math.floor(Number(profile.operatorLevel) || 1)));
  const need = operatorXpToNextLevel(level);
  const rem = level >= OPERATOR_MAX_LEVEL ? 0 : Math.max(0, Math.min(need - 1, Math.floor(Number(profile.operatorXp) || 0)));
  return {
    level,
    title: operatorRankStage(level),
    xp: rem,
    curLevelXp: rem,
    nextLevelXp: need,
    progress: need > 0 ? Math.max(0, Math.min(1, rem / need)) : 0,
  };
}
