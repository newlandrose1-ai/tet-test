// Player exhaust plume + particle improvements — pooled, bounded, behind hull.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JuiceFX, PlayerExhaust, type ExhaustSource } from './juice-fx';
import { JUICE } from './juice-config';

const idle: ExhaustSource = { x: 100, y: 100, vx: 0, vy: 0, angle: 0, radius: 16, throttle: 0, heat: 0, alive: true };
const moving: ExhaustSource = { ...idle, vx: 240, throttle: 1 };
const dashing: ExhaustSource = { ...moving, vx: 520, isDashing: true, heat: 0.9 };

function run(ex: PlayerExhaust, src: ExhaustSource, seconds: number, rateMult = 1) {
  const dt = 1 / 60;
  for (let t = 0; t < seconds; t += dt) ex.update(dt, src, rateMult);
}

test('idle tank still breathes a small wisp', () => {
  const ex = new PlayerExhaust();
  run(ex, idle, 2);
  assert.ok(ex.liveCount > 0, 'idle plume should emit');
  assert.ok(ex.liveCount <= JUICE.exhaust.pool);
});

test('emission scales with speed/throttle and surges on dash', () => {
  const ex = new PlayerExhaust();
  assert.ok(ex.emissionRate(moving) > ex.emissionRate(idle) * 3);
  assert.ok(ex.emissionRate(dashing) > ex.emissionRate(moving));
  assert.equal(ex.emissionRate({ ...moving, alive: false }), 0);
});

test('quality rateMult trims emission', () => {
  const full = new PlayerExhaust(); run(full, moving, 1, 1);
  const low = new PlayerExhaust(); run(low, moving, 1, 0.4);
  assert.ok(low.liveCount < full.liveCount);
});

test('pool is hard-capped and puffs expire', () => {
  const ex = new PlayerExhaust();
  run(ex, dashing, 5);
  assert.ok(ex.liveCount <= JUICE.exhaust.pool);
  run(ex, { ...idle, alive: false }, 3);
  assert.equal(ex.liveCount, 0);
});

test('plume spawns behind the hull and drifts backwards', () => {
  const ex = new PlayerExhaust();
  // angle 0 = facing +X, so exhaust must appear at x < player.x.
  run(ex, { ...idle, throttle: 1 }, 0.5);
  const drawn: number[] = [];
  const ctx = fakeCtx((x) => drawn.push(x));
  ex.draw(ctx as never, 1, (wx, wy) => [wx, wy]);
  assert.ok(drawn.length > 0);
  assert.ok(Math.max(...drawn) < idle.x, `puffs should trail behind, got max x ${Math.max(...drawn)}`);
});

test('reset clears the plume', () => {
  const ex = new PlayerExhaust();
  run(ex, moving, 1);
  ex.reset();
  assert.equal(ex.liveCount, 0);
});

test('juice particle systems still update + draw (smoke/sparks/puffs)', () => {
  const fx = new JuiceFX();
  fx.blast(50, 50, 20, [255, 120, 60], true);
  fx.sparkBurst(50, 50, 6, 0, 300, 0.2, [255, 214, 130]);
  fx.burst(50, 50, 8, 260, 0.9, [70, 64, 60], 5);
  fx.puff(50, 50);
  let calls = 0;
  const ctx = fakeCtx(() => { calls++; });
  const view = {
    juiceCtx: () => ctx as never,
    juiceZoom: () => 1,
    juiceToScreen: (wx: number, wy: number): [number, number] => [wx, wy],
    isOnScreen: () => true,
  };
  for (let i = 0; i < 90; i++) { fx.update(1 / 60); fx.drawTop(view); }
  assert.ok(calls > 0, 'drawTop should paint particles');
});

/** Minimal canvas stub: records arc centres, no-ops everything else. */
function fakeCtx(onArc: (x: number, y: number) => void) {
  const noop = () => {};
  return {
    save: noop, restore: noop, translate: noop, rotate: noop,
    beginPath: noop, closePath: noop, moveTo: noop, lineTo: noop,
    fill: noop, stroke: noop, fillRect: noop, drawImage: noop,
    arc: (x: number, y: number) => onArc(x, y),
    createRadialGradient: () => ({ addColorStop: noop }),
    globalAlpha: 1, globalCompositeOperation: 'source-over',
    fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: 'butt',
  };
}

import { ObjectDestructionFX } from './juice-fx';
test('object destruction spawns material debris and expires', () => {
  for (const kind of ['CONCRETE','WOOD','GLASS','METAL','EXPLOSIVE','CRATE','BARREL','TIRE_STACK','CONTAINER']) {
    const fx = new ObjectDestructionFX();
    fx.spawn(100, 100, 48, 48, kind, 1);
    assert.ok(fx.liveCount > 10, kind);
    for (let i = 0; i < 60 * 10; i++) fx.update(1 / 60);
    assert.equal(fx.liveCount, 0, kind + ' should expire');
  }
});
test('destruction quality trims and pool caps hold', () => {
  const full = new ObjectDestructionFX(); full.spawn(0,0,80,80,'EXPLOSIVE',1);
  const low = new ObjectDestructionFX(); low.spawn(0,0,80,80,'EXPLOSIVE',0.4);
  assert.ok(low.liveCount < full.liveCount);
  const fx = new ObjectDestructionFX();
  for (let i=0;i<40;i++) fx.spawn(i*10,0,90,90,'GLASS',1);
  assert.ok(fx.liveCount <= 220+80+90+90);
  let calls=0; const ctx=fakeCtx(()=>{calls++;});
  fx.draw({juiceCtx:()=>ctx as never,juiceZoom:()=>1,juiceToScreen:(x:number,y:number):[number,number]=>[x,y],isOnScreen:()=>true});
  assert.ok(calls>0);
});
test('enemy death blast throws embers + debris and expires', () => {
  const fx = new JuiceFX();
  fx.blast(50, 50, 20, [255, 120, 60], true);
  let calls = 0; const ctx = fakeCtx(() => { calls++; });
  const view = { juiceCtx: () => ctx as never, juiceZoom: () => 1,
    juiceToScreen: (x: number, y: number): [number, number] => [x, y], isOnScreen: () => true };
  fx.drawTop(view);
  assert.ok(calls > 20, `death should paint many particles, got ${calls}`);
  for (let i = 0; i < 60 * 4; i++) fx.update(1 / 60);
});
