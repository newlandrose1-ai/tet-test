import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ARENA_TEMPLATES, type WallSpec } from './arena-templates';

/**
 * Fraction of a template's wall area that has an exact 90-degree rotational
 * counterpart around the arena centre. A pinwheel layout (four spokes with
 * hooks all curling the same way) scores ~0.73 and reads as a swastika-like
 * symbol from above; every legitimate template in the rotation pool scores
 * <= 0.02. The boss arena is intentionally excluded: it is a reflection-
 * symmetric square seal-ring, not a chiral pinwheel, and is not in the
 * random mission rotation.
 */
function rotationalMatchRatio(walls: WallSpec[]): number {
  const keys = new Set(walls.map((w) => `${w.dx},${w.dy},${w.w},${w.h}`));
  let total = 0;
  let matched = 0;
  for (const w of walls) {
    const area = w.w * w.h;
    total += area;
    // Rotate the rect 90 degrees around the centre: (dx, dy, w, h) ->
    // (-dy - h, dx, h, w).
    if (keys.has(`${-w.dy - w.h},${w.dx},${w.h},${w.w}`)) matched += area;
  }
  return total === 0 ? 0 : matched / total;
}

test('no arena template is a rotational pinwheel', () => {
  for (const template of ARENA_TEMPLATES) {
    const ratio = rotationalMatchRatio(template.walls);
    assert.ok(
      ratio < 0.25,
      `${template.id} has ${(ratio * 100).toFixed(0)}% 90-degree rotational ` +
        'wall symmetry — redesign it asymmetric so it cannot read as a ' +
        'pinwheel symbol',
    );
  }
});
