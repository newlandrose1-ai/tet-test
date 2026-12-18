import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  advanceFirePatch,
  claimFireBarrelBurst,
  createFirePatch,
  FIRE_BARREL_FIRE_PATCH_DURATION,
  FIRE_BARREL_FIRE_TICK_INTERVAL,
  getFireBarrelTargets,
  retainActiveFirePatches,
  shouldSpawnFireBarrel,
} from './fire-barrel';

test('Fire Barrel spawns only when a match explicitly uses NGX mode', () => {
  assert.equal(shouldSpawnFireBarrel('STANDARD'), false);
  assert.equal(shouldSpawnFireBarrel('NGX'), true);
});

test('destroying a Fire Barrel can claim exactly one burst', () => {
  const barrel = { burstTriggered: false };
  assert.equal(claimFireBarrelBurst(barrel), true);
  assert.equal(claimFireBarrelBurst(barrel), false);
  assert.equal(barrel.burstTriggered, true);
});

test('many repeated destruction callbacks remain idempotent', () => {
  const barrel = { burstTriggered: false };
  let bursts = 0;
  for (let i = 0; i < 100_000; i++) {
    if (claimFireBarrelBurst(barrel)) bursts++;
  }
  assert.equal(bursts, 1);
});

test('blast-zone selection includes every living tank and excludes dead/out-of-zone tanks', () => {
  const player = { id: 'player', x: 0, y: 0, radius: 12, alive: true };
  const fodder = { id: 'fodder', x: 100, y: 0, radius: 18, alive: true };
  const heavy = { id: 'heavy', x: 127, y: 0, radius: 20, alive: true };
  const dead = { id: 'dead', x: 10, y: 0, radius: 10, alive: false };
  const outside = { id: 'outside', x: 200, y: 0, radius: 10, alive: true };
  const targets = getFireBarrelTargets(0, 0, 108, [player, fodder, heavy, dead, outside]);
  assert.deepEqual(targets.map((tank) => tank.id), ['player', 'fodder', 'heavy']);
});

test('fire damage starts on the tick deadline and repeats at the configured cadence', () => {
  const patch = createFirePatch(10, 20);
  assert.equal(advanceFirePatch(patch, FIRE_BARREL_FIRE_TICK_INTERVAL - 0.01), 0);
  assert.equal(advanceFirePatch(patch, 0.01), 1);
  assert.equal(advanceFirePatch(patch, FIRE_BARREL_FIRE_TICK_INTERVAL * 2), 2);
});

test('fire patch expires at its configured duration and cleanup removes it', () => {
  const patch = createFirePatch(0, 0);
  let ticks = 0;
  for (let i = 0; i < FIRE_BARREL_FIRE_PATCH_DURATION * 4; i++) {
    ticks += advanceFirePatch(patch, FIRE_BARREL_FIRE_TICK_INTERVAL / 2);
  }
  assert.equal(patch.remaining, 0);
  assert.equal(ticks, FIRE_BARREL_FIRE_PATCH_DURATION / FIRE_BARREL_FIRE_TICK_INTERVAL);
  assert.deepEqual(retainActiveFirePatches([patch]), []);
  assert.equal(advanceFirePatch(patch, 1), 0);
});

test('cleanup preserves active patches while removing expired patches', () => {
  const live = createFirePatch(1, 2);
  const expired = createFirePatch(3, 4);
  expired.remaining = 0;
  assert.deepEqual(retainActiveFirePatches([live, expired]), [live]);
});
