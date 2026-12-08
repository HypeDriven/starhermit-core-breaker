import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';

const require = createRequire(import.meta.url);
const Rewards = require('../js/run-rewards.js');
const { CONTENT_VERSION, SCORE_CHASE } = require('../js/content.js');
const Rules = require('../js/rules.js');
const utc = time => new Date(time).getTime();
const saturday = utc('2026-12-05T00:00:00Z');
const monday = utc('2026-12-07T00:00:00Z');

function ended(cfg, depth, overdrives, reason = 'armor-impact', won = false) {
  return { cfg, depth, terminal: { reason, won }, score: { overdrives } };
}

test('the weekend opens at Saturday UTC and closes at Monday UTC', () => {
  const closed = Rewards.weekendWindow(saturday - 1);
  assert.deepEqual(closed, { date: '2026-12-05', active: false, opensAt: saturday, closesAt: monday });
  assert.equal(Rewards.weekendConfig(saturday - 1, CONTENT_VERSION), null);
  const open = Rewards.weekendConfig(saturday, CONTENT_VERSION);
  assert.deepEqual(open, Rewards.weekendConfig(monday - 1, CONTENT_VERSION));
  assert.equal(Rewards.weekendConfig(monday, CONTENT_VERSION), null);
  assert.notEqual(open.seed, Rewards.weekendConfig(saturday + 7 * 86400000, CONTENT_VERSION).seed);
});

test('solving the canonical weekend shaft grants a permanent facet only for an event entry', () => {
  const cfg = Rewards.weekendConfig(saturday, CONTENT_VERSION);
  let state = Rules.createGame(cfg);
  for (let step = 0; step < 5000 && !state.terminal; step++) {
    const hint = Rules.hint(state);
    if (hint.action === 'press' || hint.action === 'release') {
      state = Rules.applyCommand(state, { type: hint.action }).state;
    } else {
      const ticks = hint.action === 'wait' ? 1 : hint.peek.ticksToLand;
      state = Rules.applyCommand(state, { type: 'wait', atTick: state.tick + ticks }).state;
    }
  }
  assert.equal(state.terminal?.won, true);
  assert.equal(state.depth, cfg.layers);
  assert.equal(Rewards.finishedRun(undefined, state).rewards.weekendWon, false);
  const entered = Rewards.finishedRun(undefined, state, { weekendEntered: true });
  assert.equal(entered.rewards.weekendWon, true);
  assert.ok(entered.newFacets.includes('comet'));
  assert.equal(Rewards.selectedFacet('comet', entered.rewards), 'comet');
  assert.deepEqual(Rewards.finishedRun(entered.rewards, state, { weekendEntered: true }).newFacets, []);
});

test('overdrive milestones keep the best completed dive and do not grant locked selections', () => {
  assert.equal(Rewards.selectedFacet('kite'), 'classic');
  const beginner = Rewards.finishedRun(undefined, ended(SCORE_CHASE, 8, 1));
  assert.deepEqual(beginner.newFacets, ['kite']);
  assert.equal(Rewards.selectedFacet('kite', beginner.rewards), 'kite');
  const resigned = Rewards.finishedRun(beginner.rewards, ended(SCORE_CHASE, 12, 3, 'resigned'));
  assert.equal(resigned.rewards.overdrivesInDive, 1);
  const tutorial = Rewards.finishedRun(beginner.rewards, ended({ ...SCORE_CHASE, kind: 'tutorial' }, 14, 5));
  assert.deepEqual(tutorial.newFacets, []);
  const master = Rewards.finishedRun(beginner.rewards, ended(SCORE_CHASE, 36, 5));
  assert.deepEqual(master.newFacets, ['prism', 'crown']);
  assert.deepEqual(Rewards.finishedRun(master.rewards, ended(SCORE_CHASE, 36, 5)).newFacets, []);
});

test('endless depth merges across devices without mixing distinct gameplay rules', () => {
  const classic = { ...SCORE_CHASE, seed: 1 };
  const variantA = { ...SCORE_CHASE, advanced: { counterSpin: true, parked: true } };
  const variantB = { ...SCORE_CHASE, advanced: { parked: true, counterSpin: true }, seed: 9, theme: 'ember' };
  assert.equal(Rewards.depthKey(classic), Rewards.depthKey({ ...classic, seed: 4, theme: 'solar', name: 'New title' }));
  assert.equal(Rewards.depthKey(variantA), Rewards.depthKey(variantB));
  assert.notEqual(Rewards.depthKey(classic), Rewards.depthKey(variantA));
  const old = Rewards.finishedRun(undefined, ended(classic, 8, 2), { knownLegacyDepth: 12 });
  const newGame = Rewards.finishedRun(undefined, ended(variantA, 15, 4));
  const merged = Rewards.merge({ ...old.rewards, weekendWon: true }, newGame.rewards);
  assert.equal(Rewards.bestDepth(merged, classic), 12);
  assert.equal(Rewards.bestDepth(merged, variantB), 15);
  assert.equal(Rewards.bestDepth(merged, { ...classic, endless: false }), 0);
  assert.equal(merged.weekendWon, true);
  assert.equal(merged.overdrivesInDive, 4);
});
