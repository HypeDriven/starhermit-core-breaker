/* Opt-in shaft rules. Classic runs keep their original layers and motion. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CBAdvancedPhysics = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var BOUNCE = 3;
  var LAYER = 1000;
  var SECTOR = 1000;
  var COAST_FLOOR = 540;
  var EDGE = 230;

  function rules(cfg) { return cfg.advanced || null; }

  function marked(indices, depth) { return Array.isArray(indices) && indices.indexOf(depth) !== -1; }

  function isSealed(cfg, depth) {
    var r = rules(cfg);
    return !!r && marked(r.sealedLayers, depth);
  }

  function isCounterSpin(cfg, depth) {
    var r = rules(cfg);
    return !!r && (marked(r.counterSpinLayers, depth)
      || Number.isInteger(r.counterSpinEvery) && r.counterSpinEvery > 1 && (depth + 1) % r.counterSpinEvery === 0);
  }

  function angleAt(cfg, depth, angle) {
    if (!isCounterSpin(cfg, depth)) return angle;
    var span = cfg.sectors * SECTOR;
    return (span - angle % span) % span;
  }

  function regionAt(cfg, depth, angle) {
    var resolved = angleAt(cfg, depth, angle);
    return { sector: Math.floor(resolved / SECTOR) % cfg.sectors, offset: resolved % SECTOR };
  }

  function prepareLayer(layer, cfg, depth, armor) {
    var r = rules(cfg);
    if (!r) return layer;
    if (isSealed(cfg, depth)) return layer.fill(armor);
    var periodic = Number.isInteger(r.bounceEvery) && r.bounceEvery > 1 && (depth + 1) % r.bounceEvery === 0;
    if (periodic) {
      var plate = layer.indexOf(armor);
      if (plate >= 0) layer[plate] = BOUNCE;
    }
    return layer;
  }

  function release(state) {
    if (rules(state.cfg) && state.fall >= COAST_FLOOR && !state.parked) state.coasting = true;
  }

  function press(state) {
    if (state.parked) delete state.parked;
    if (state.coasting) delete state.coasting;
  }

  function coastSpeed(cfg) { return Math.max(12, Math.floor(cfg.fallSpeed * 0.55)); }

  function outcome(state, layer, position, seg) {
    if (!state.coasting) return null;
    var current = layer[position.sector];
    if (current === seg.SAFE) return 'park';
    if (current === BOUNCE) return 'rebound';
    if (current === seg.ARMOR && !isSealed(state.cfg, state.depth)) {
      var n = layer.length;
      var neighbor = position.offset <= EDGE ? layer[(position.sector + n - 1) % n]
        : position.offset >= SECTOR - EDGE ? layer[(position.sector + 1) % n] : null;
      if (neighbor === seg.SAFE || neighbor === seg.GAP) return 'rebound';
    }
    return null;
  }

  function stopCoasting(state) { if (state.coasting) delete state.coasting; }

  function checkpoint(state) {
    var r = rules(state.cfg);
    if (!r || !Array.isArray(r.checkpoints)) return;
    var index = r.checkpoints.indexOf(state.depth);
    if (index >= 0) state.events.push({ type: 'shaft-cleared', shaft: index + 1, shafts: r.checkpoints.length + 1 });
  }

  return {
    BOUNCE: BOUNCE, LAYER: LAYER, isSealed: isSealed, isCounterSpin: isCounterSpin, angleAt: angleAt, regionAt: regionAt,
    prepareLayer: prepareLayer, release: release, press: press, coastSpeed: coastSpeed, outcome: outcome,
    stopCoasting: stopCoasting, checkpoint: checkpoint
  };
});
