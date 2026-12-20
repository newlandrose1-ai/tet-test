import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultAutoAssist, resolveAutoAssist, toggleAutoAssist } from './auto-assist';

test('desktop default is OFF, including touch-screen laptops and narrow windows', () => {
  assert.equal(defaultAutoAssist('desktop', false), false);
  assert.equal(defaultAutoAssist('desktop', true), false);
  // Narrow desktop window classified mobile but fine pointer (mouse) -> OFF.
  assert.equal(defaultAutoAssist('mobile', false), false);
  assert.equal(resolveAutoAssist(null, 'desktop', false), false);
  assert.equal(resolveAutoAssist(undefined, 'desktop', true), false);
});

test('mobile/tablet touch default is ON', () => {
  assert.equal(defaultAutoAssist('mobile', true), true);
  assert.equal(defaultAutoAssist('tablet', true), true);
  assert.equal(resolveAutoAssist(null, 'mobile', true), true);
  assert.equal(resolveAutoAssist(null, 'tablet', true), true);
});

test('explicit OFF is truly off on every device', () => {
  assert.equal(resolveAutoAssist(false, 'mobile', true), false);
  assert.equal(resolveAutoAssist(false, 'tablet', true), false);
  assert.equal(resolveAutoAssist(false, 'desktop', false), false);
});

test('explicit ON stays on on desktop (opt-in)', () => {
  assert.equal(resolveAutoAssist(true, 'desktop', false), true);
  assert.equal(resolveAutoAssist(true, 'mobile', true), true);
});

test('toggle flips the effective state, not the raw stored value', () => {
  // Mobile never-chosen: effective ON, first toggle must turn it OFF.
  assert.equal(toggleAutoAssist(null, 'mobile', true), false);
  // Desktop never-chosen: effective OFF, first toggle turns it ON.
  assert.equal(toggleAutoAssist(null, 'desktop', false), true);
  assert.equal(toggleAutoAssist(false, 'mobile', true), true);
  assert.equal(toggleAutoAssist(true, 'desktop', false), false);
});
