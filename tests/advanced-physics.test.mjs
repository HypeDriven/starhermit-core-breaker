import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';

const require = createRequire(import.meta.url);
const rules = require('../js/rules.js');
const content = require('../js/content.js');
const { SAFE, ARMOR, BOUNCE, GAP } = rules.SEG;
const safe = [SAFE, SAFE, SAFE, SAFE];
const armored = [ARMOR, ARMOR, ARMOR, ARMOR];

function create(forceLayers, overrides = {}) {
  return rules.createGame({
    id: 'test-shaft', seed: 0, sectors: 4, layers: forceLayers.length, forceLayers,
    rotSpeed: 0, fallSpeed: 100, chargeMax: 1, timeLimitSec: 0, mechanics: {}, advanced: {},
    ...overrides,
  });
}

function command(state, type, ticks = 0) {
  const result = rules.applyCommand(state, { type, atTick: state.tick + ticks });
  assert.ok(result.ok, result.reason);
  return result.state;
}

test('a late release parks on crystal while the ring turns, and pressing resumes the dive', () => {
  const start = create([safe], { rotSpeed: 17 });
  const falling = command(command(start, 'press'), 'release', 6);
  assert.equal(falling.coasting, true);
  const parked = command(falling, 'wait', 10);
  assert.equal(parked.events.some(event => event.type === 'park'), true);
  assert.equal(parked.parked, true);
  assert.equal(parked.depth, 0);
  const rotating = command(parked, 'wait', 30);
  assert.equal(rotating.fall, parked.fall);
  assert.equal(rotating.depth, 0);
  assert.equal(rotating.score.total, 0);
  assert.notEqual(rotating.angle, parked.angle);
  const resumed = command(rotating, 'press');
  assert.equal(resumed.parked, undefined);
  assert.equal(command(resumed, 'wait', 1).terminal.won, true);

  const classic = create([safe], { advanced: undefined });
  const released = command(command(classic, 'press'), 'release', 6);
  assert.equal(command(released, 'wait', 20).fall, 0);
});

test('late releases rebound at an exposed armor edge, while the middle still crashes', () => {
  const layer = [SAFE, ARMOR, GAP, SAFE];
  for (const startAngle of [1100, 1900]) {
    const released = command(command(create([layer, safe], { startAngle }), 'press'), 'release', 6);
    const rebound = command(released, 'wait', 10);
    assert.equal(rebound.events.some(event => event.type === 'rebound'), true);
    assert.equal(rebound.depth, 1);
    assert.equal(rebound.mult, 0);
    assert.equal(rebound.score.breaks, 0);
    assert.equal(rebound.terminal, null);
  }
  const middle = command(command(create([layer], { startAngle: 1500 }), 'press'), 'release', 6);
  assert.equal(command(middle, 'wait', 10).terminal.reason, 'armor-impact');
});

test('a bounce-only plate refuses full charge, while explicitly sealed armor consumes it', () => {
  const bounceLayer = [BOUNCE, BOUNCE, BOUNCE, BOUNCE];
  const bounce = command(command(create([safe, bounceLayer]), 'press'), 'wait', 16);
  assert.equal(bounce.charge, 1);
  assert.equal(rules.peek(bounce).willCrash, true);
  assert.equal(command(bounce, 'wait', 20).terminal.reason, 'armor-impact');
  const bounced = command(command(bounce, 'release'), 'wait', 20);
  assert.equal(bounced.events.some(event => event.type === 'rebound'), true);
  assert.equal(bounced.terminal.won, true);
  assert.equal(bounced.charge, 1);
  assert.equal(bounced.score.overdrives, 0);

  const sealed = command(create([safe, armored], { advanced: { sealedLayers: [1] } }), 'press');
  const broken = command(sealed, 'wait', 30);
  assert.equal(broken.terminal.won, true);
  assert.equal(broken.score.overdrives, 1);
  assert.equal(broken.charge, 0);
  const premature = command(create([armored], { advanced: { sealedLayers: [0] } }), 'press');
  assert.equal(command(premature, 'wait', 20).terminal.reason, 'armor-impact');
  assert.throws(() => create([armored], { advanced: undefined }), /fully armored/);
});

test('counter-spin predicts and lands on the mirrored segment', () => {
  const layer = [SAFE, ARMOR, GAP, SAFE];
  const forward = command(create([layer], { startAngle: 1100, rotSpeed: 11 }), 'press');
  const counter = command(create([layer], { startAngle: 1100, rotSpeed: 11, advanced: { counterSpinLayers: [0] } }), 'press');
  assert.equal(rules.peek(forward).segment, ARMOR);
  assert.equal(rules.peek(counter).sector, 2);
  assert.equal(rules.peek(counter).segment, GAP);
  assert.equal(command(forward, 'wait', 20).terminal.reason, 'armor-impact');
  const opposite = command(counter, 'wait', 20);
  assert.equal(opposite.events.find(event => event.type === 'pass').sector, 2);
  assert.equal(opposite.terminal.won, true);
});

test('the authored gauntlet preserves the score and streak when its gates clear', () => {
  const cfg = content.PRACTICE.find(stage => stage.id === 'shaft-gauntlet');
  const livePoints = score => score.breakPoints + score.passPoints + score.overdrivePoints;
  let state = command(rules.createGame(cfg), 'press');
  const gates = [];
  for (let t = 0; t < 300 && !state.terminal; t++) {
    const previous = state;
    state = command(state, 'wait', 1);
    const gate = state.events.find(event => event.type === 'shaft-cleared');
    if (gate) {
      gates.push([gate.shaft, gate.shafts, state.depth]);
      assert.ok(state.mult >= previous.mult);
      assert.ok(livePoints(state.score) > livePoints(previous.score));
      if (gate.shaft === 1) assert.equal(state.charge, cfg.chargeMax);
      if (gate.shaft === 2) assert.equal(state.score.overdrives, 1);
    }
  }
  assert.deepEqual(gates, [[1, 3, 4], [2, 3, 8]]);
  assert.equal(state.terminal.won, true);
});
