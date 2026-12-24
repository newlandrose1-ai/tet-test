import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GadgetType, PowerWeaponType, sigilTier } from './types';
import { SIGIL_DEFS } from './asset-config';
import { isRigUnlocked, isRigListed, evaluateRigUnlocks } from './rig-unlocks';
import {
  claimRunFinalization,
  operatorProgressFromPlaytime,
  operatorSecondsToNextLevel,
  recordUniqueEnemyKill,
  settleUniqueEnemyKill,
} from './profile-progression';
import {
  getFavoriteEquipment,
  loadProfile,
  recordEquipmentUse,
  recordOrdnanceKill,
  recordPlaytime,
  saveProfile,
  setRig,
} from './player-profile';

class MemoryStorage {
  private readonly values = new Map<string, string>();
  readonly failedWriteKeys = new Set<string>();
  getItem(key: string): string | null { return this.values.get(key) ?? null; }
  setItem(key: string, value: string): void {
    if (this.failedWriteKeys.has(key)) throw new Error('simulated storage write failure');
    this.values.set(key, String(value));
  }
  removeItem(key: string): void { this.values.delete(key); }
  clear(): void { this.values.clear(); }
}

const storage = new MemoryStorage();
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });

function timeAtStartOfLevel(level: number): number {
  let seconds = 0;
  for (let current = 1; current < level; current++) seconds += operatorSecondsToNextLevel(current);
  return seconds;
}

test('Level advances exactly at the time threshold and the meter stays below full just before it', () => {
  const threshold = operatorSecondsToNextLevel(1);
  const before = operatorProgressFromPlaytime(threshold - 1);
  const after = operatorProgressFromPlaytime(threshold);
  assert.equal(before.level, 1);
  assert.ok(before.progress < 1);
  assert.equal(after.level, 2);
  assert.equal(after.secondsIntoLevel, 0);
  assert.equal(after.progress, 0);
});

test('one playtime value can cross multiple levels', () => {
  const threshold = operatorSecondsToNextLevel(1) + operatorSecondsToNextLevel(2) + 5;
  const progress = operatorProgressFromPlaytime(threshold);
  assert.equal(progress.level, 3);
  assert.equal(progress.secondsIntoLevel, 5);
});

test('Levels continue beyond the retired Level 50 direction', () => {
  const progress = operatorProgressFromPlaytime(timeAtStartOfLevel(76) + 17);
  assert.equal(progress.level, 76);
  assert.equal(progress.secondsIntoLevel, 17);
});

test('extreme finite playtime stays finite and does not impose a design Level cap', () => {
  const progress = operatorProgressFromPlaytime(Number.MAX_VALUE);
  assert.ok(progress.level > 50);
  assert.ok(Number.isSafeInteger(progress.level));
  assert.ok(Number.isFinite(progress.progress));
  assert.ok(progress.progress >= 0 && progress.progress <= 1);
});

test('invalid and negative playtime safely map to Level 1', () => {
  for (const value of [-1, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
    const progress = operatorProgressFromPlaytime(value);
    assert.equal(progress.level, 1);
    assert.equal(progress.secondsIntoLevel, 0);
  }
});

test('each enemy ID is credited at most once during a run', () => {
  const killedIds = new Set<number>();
  assert.equal(recordUniqueEnemyKill(killedIds, 41), true);
  assert.equal(recordUniqueEnemyKill(killedIds, 41), false);
  assert.equal(recordUniqueEnemyKill(killedIds, Number.NaN), false);
  assert.equal(killedIds.size, 1);
});

test('kill-based profile awards settle exactly once for each unique defeat', () => {
  const killedIds = new Set<number>();
  let killAwards = 0;
  assert.equal(settleUniqueEnemyKill(killedIds, 7, () => { killAwards++; }), true);
  assert.equal(settleUniqueEnemyKill(killedIds, 7, () => { killAwards++; }), false);
  assert.equal(killAwards, 1);
});

test('run finalization can be claimed exactly once', () => {
  const state = { finalized: false };
  assert.equal(claimRunFinalization(state), true);
  assert.equal(claimRunFinalization(state), false);
  state.finalized = false;
  assert.equal(claimRunFinalization(state), true);
});

test('ordnance favorite kill awards settle once even when defeat routes repeat', () => {
  storage.clear();
  const killedIds = new Set<number>();
  let profile = loadProfile();
  const settleOrdnanceKill = () => { profile = recordOrdnanceKill(profile, PowerWeaponType.STORM_CORE); };
  assert.equal(settleUniqueEnemyKill(killedIds, 88, settleOrdnanceKill), true);
  assert.equal(settleUniqueEnemyKill(killedIds, 88, settleOrdnanceKill), false);
  assert.equal(profile.ordnanceKills?.[PowerWeaponType.STORM_CORE], 1);
  assert.equal(getFavoriteEquipment(profile, 'ordnance')?.id, PowerWeaponType.STORM_CORE);
});

test('profile save and reload preserve playtime, kills, usage, and derived favorites', () => {
  storage.clear();
  let profile = loadProfile();
  profile = recordPlaytime(profile, operatorSecondsToNextLevel(1) + 22);
  profile.lifetimeMetrics.enemiesKilled = 17;
  profile = recordEquipmentUse(profile, 'rigs', 'BLUE');
  profile = recordEquipmentUse(profile, 'rigs', 'BLUE');
  profile = recordEquipmentUse(profile, 'rigs', 'RED');
  profile = recordEquipmentUse(profile, 'gadgets', GadgetType.DRIFT);
  profile = recordEquipmentUse(profile, 'gadgets', GadgetType.SONAR);
  profile = recordEquipmentUse(profile, 'gadgets', GadgetType.SONAR);
  profile = recordOrdnanceKill(profile, PowerWeaponType.MICRO_WARHEAD);
  profile = recordOrdnanceKill(profile, PowerWeaponType.CALAMITY);
  profile = recordOrdnanceKill(profile, PowerWeaponType.CALAMITY);

  saveProfile(profile);
  const reloaded = loadProfile();
  assert.equal(reloaded.lifetimePlaytimeSeconds, profile.lifetimePlaytimeSeconds);
  assert.equal(reloaded.operatorLevel, 2);
  assert.equal(reloaded.lifetimeMetrics.enemiesKilled, 17);
  assert.equal(getFavoriteEquipment(reloaded, 'rigs')?.id, 'BLUE');
  assert.equal(getFavoriteEquipment(reloaded, 'gadgets')?.id, GadgetType.SONAR);
  assert.equal(getFavoriteEquipment(reloaded, 'ordnance')?.id, PowerWeaponType.CALAMITY);
  assert.equal(getFavoriteEquipment(reloaded, 'ordnance')?.uses, 2);
});

test('legacy profile migration backs up source, drops NG+/stars, preserves progress and earned T3', () => {
  storage.clear();
  const legacy = {
    schemaVersion: 1,
    commanderName: 'HAMISH',
    completedRuns: 9,
    operatorLevel: 4,
    operatorXp: 15,
    lifetimeMetrics: {
      dashKills: 7,
      totalDevours: 14,
      enemiesKilled: 123,
      wavesCleared: 8,
      score: 5500,
      timeSurvived: 240,
      shotgunKills: 3,
    },
    unlockedRigs: ['SARGE', 'BASELINE'],
    rigStats: { pitBestScore: 500000, pitBossDefeated: 1, totalKills: 123 },
    warbonds: 245,
    warbondsEarnedTotal: 400,
    bossProgress: {
      everDefeated: { UMBRA: true },
      clearedThisCycle: { BASTION: true },
      killCount: { BASTION: 2 },
      ngPlusKillCount: { UMBRA: 1 },
    },
    ngPlusActive: true,
    goldenStars: 999,
    sigilProgress: { AVARICE: { level: 2, progress: 350 } },
  };
  const raw = JSON.stringify(legacy);
  storage.setItem('hellshock_profile', raw);

  const migrated = loadProfile();
  assert.equal(storage.getItem('hellshock_profile_backup_v1'), raw);
  assert.equal(migrated.commanderName, 'HAMISH');
  assert.equal(migrated.completedRuns, 9);
  assert.ok(migrated.lifetimePlaytimeSeconds > 0);
  assert.equal(migrated.operatorLevel, 4);
  assert.equal(migrated.lifetimeMetrics.enemiesKilled, 123);
  // A legacy generic score may include non-Pit modes, so it is not safe to
  // migrate it into the Pit-only metric. Existing Avarice mastery is retained.
  assert.equal(migrated.lifetimeMetrics.pitScore, 0);
  assert.equal(migrated.warbonds, 245);
  assert.equal(migrated.rigStats.pitBestScore, 500000);
  assert.ok(migrated.unlockedRigs.includes('SARGE'));
  assert.ok(migrated.unlockedRigs.includes('BASELINE'));
  assert.equal(migrated.bossProgress.clearedThisCycle.BASTION, true);
  assert.equal(sigilTier('RESOLVE', migrated.bossProgress), 2);
  assert.equal(sigilTier('CONVICTION', migrated.bossProgress), 3);
  assert.equal((migrated as any).ngPlusActive, undefined);
  assert.equal((migrated as any).goldenStars, undefined);
  assert.equal(migrated.sigilProgress.AVARICE.level, 2);

  saveProfile(migrated);
  const saved = JSON.parse(storage.getItem('hellshock_profile')!);
  assert.equal(saved.ngPlusActive, undefined);
  assert.equal(saved.goldenStars, undefined);
  assert.equal(saved.operatorLevel, migrated.operatorLevel);
  assert.equal(saved.schemaVersion, 3);
});

test('corrupted profile data is retained in a versioned recovery backup', () => {
  storage.clear();
  const corrupt = '{\"schemaVersion\":';
  storage.setItem('hellshock_profile', corrupt);
  const recovered = loadProfile();
  assert.equal(storage.getItem('hellshock_profile_backup_v0'), corrupt);
  assert.equal(recovered.operatorLevel, 1);
  assert.equal(recovered.lifetimeMetrics.enemiesKilled, 0);
});

test('failed migration backup leaves the legacy save untouched until backup succeeds', () => {
  storage.clear();
  const raw = JSON.stringify({ schemaVersion: 1, commanderName: 'HAMISH', unlockedRigs: ['SARGE'] });
  storage.setItem('hellshock_profile', raw);
  storage.failedWriteKeys.add('hellshock_profile_backup_v1');

  const migrated = loadProfile();
  assert.equal(storage.getItem('hellshock_profile'), raw);
  assert.equal(storage.getItem('hellshock_profile_backup_v1'), null);

  saveProfile(migrated);
  assert.equal(storage.getItem('hellshock_profile'), raw);

  storage.failedWriteKeys.clear();
  saveProfile(migrated);
  assert.equal(storage.getItem('hellshock_profile_backup_v1'), raw);
  assert.equal(JSON.parse(storage.getItem('hellshock_profile')!).schemaVersion, 3);
});

test('boss sigils reach Tier 3 after three lifetime defeats in standard play', () => {
  const progress = (kills: number) => ({
    everDefeated: {},
    clearedThisCycle: {},
    killCount: { BASTION: kills },
  });

  assert.equal(sigilTier('RESOLVE', progress(0)), 1);
  assert.equal(sigilTier('RESOLVE', progress(1)), 1);
  assert.equal(sigilTier('RESOLVE', progress(2)), 2);
  assert.equal(sigilTier('RESOLVE', progress(3)), 3);
});

test('Avarice mastery remains tied to Pit-only score', () => {
  const avarice = SIGIL_DEFS.find((def) => def.id === 'SIGIL_AVARICE');
  assert.ok(avarice);
  assert.equal(avarice.metric, 'pitScore');
  assert.equal(avarice.penalty.key, 'scoreMult');
  assert.equal(avarice.boon.key, 'scoreMult');
});

test('Sarge stays disabled; Mastodon is the supporter-code rig', () => {
  const previous = process.env.NEXT_PUBLIC_PLAYTEST_UNLOCK_PAID_RIGS;
  delete process.env.NEXT_PUBLIC_PLAYTEST_UNLOCK_PAID_RIGS;
  try {
    const profile = loadProfile();
    profile.paidRigBundleOwned = false;
    assert.equal(isRigUnlocked(profile, 'SARGE'), false);
    // Mastodon: listed locked until the supporter code stat lands.
    assert.equal(isRigListed(profile, 'MASTODON'), true);
    assert.equal(isRigUnlocked(profile, 'MASTODON'), false);
    profile.rigStats = { ...(profile.rigStats || {}), supporterCode: 1 };
    evaluateRigUnlocks(profile);
    assert.equal(isRigUnlocked(profile, 'MASTODON'), true);
    assert.equal(setRig(profile, 'MASTODON').equippedRig, 'MASTODON');

    // SIR ROBOTKILLER (BLACK): completely secret — not listed in rig select
    // at all (not even locked) until the code stat unlocks it on the profile.
    profile.unlockedRigs = (profile.unlockedRigs || []).filter((id) => id !== 'BLACK');
    profile.rigStats = { ...(profile.rigStats || {}), basilCode: 0 };
    assert.equal(isRigListed(profile, 'BLACK'), false);
    assert.equal(isRigUnlocked(profile, 'BLACK'), false);
    profile.rigStats = { ...(profile.rigStats || {}), basilCode: 1 };
    evaluateRigUnlocks(profile);
    assert.equal(isRigUnlocked(profile, 'BLACK'), true);
    assert.equal(isRigListed(profile, 'BLACK'), true);
    assert.equal(setRig(profile, 'BLACK').equippedRig, 'BLACK');

    // Neither the playtest override nor owning the bundle re-enables Sarge.
    process.env.NEXT_PUBLIC_PLAYTEST_UNLOCK_PAID_RIGS = 'true';
    profile.paidRigBundleOwned = true;
    assert.equal(isRigUnlocked(profile, 'SARGE'), false);
    assert.equal(isRigListed(profile, 'SARGE'), false);
    assert.equal(setRig(profile, 'SARGE').equippedRig, profile.equippedRig);
  } finally {
    if (previous === undefined) delete process.env.NEXT_PUBLIC_PLAYTEST_UNLOCK_PAID_RIGS;
    else process.env.NEXT_PUBLIC_PLAYTEST_UNLOCK_PAID_RIGS = previous;
  }
});
