/* Striker cosmetics and per-ruleset records live outside the shaft timeline. */
(function (root, factory) {
  var common = typeof module === 'object' && module.exports;
  var api = factory(common ? require('./rng.js') : root.CBRNG);
  if (common) module.exports = api;
  else root.CBRunRewards = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (RNG) {
  'use strict';

  var DAY_MS = 86400000;
  var FACETS = [
    { id: 'classic', name: 'Classic Crystal', geometry: 'icosahedron' },
    { id: 'kite', name: 'Crystal Kite', geometry: 'octahedron', overdrives: 1 },
    { id: 'prism', name: 'Triangular Prism', geometry: 'prism', overdrives: 3 },
    { id: 'crown', name: 'Crystal Crown', geometry: 'dodecahedron', overdrives: 5 },
    { id: 'comet', name: 'Weekend Comet', geometry: 'comet', weekend: true }
  ];
  var NON_RULE_FIELDS = ['id', 'seed', 'name', 'intro', 'theme', 'index', 'date', 'practiceName', 'mastery', 'par'];

  function weekendWindow(nowMs) {
    var weekday = new Date(nowMs).getUTCDay();
    if (isNaN(weekday)) return null;
    var startOfToday = Math.floor(nowMs / DAY_MS) * DAY_MS;
    var active = weekday === 6 || weekday === 0;
    var opensAt = startOfToday + (weekday === 0 ? -1 : 6 - weekday) * DAY_MS;
    return { date: new Date(opensAt).toISOString().slice(0, 10), active: active, opensAt: opensAt, closesAt: opensAt + 2 * DAY_MS };
  }

  function weekendConfig(nowMs, contentVersion) {
    var event = weekendWindow(nowMs);
    if (!event || !event.active) return null;
    var seed = RNG.hashString('corebreaker-weekend-v1-' + event.date) >>> 0;
    return {
      id: 'weekend-' + event.date, name: 'Weekend Shaft', kind: 'weekend', version: contentVersion, date: event.date,
      seed: seed, layers: 12 + seed % 3, sectors: 7 + seed % 2,
      armorPct: 0.21, gapPct: 0.08, rotSpeed: 8 + seed % 3, fallSpeed: 38, chargeMax: 4,
      timeLimitSec: 0, par: null, mechanics: { undo: false, hint: true }, endless: false, theme: 'solar',
      intro: 'Reach the core this weekend to earn the Weekend Comet striker.'
    };
  }

  function stableValue(value) {
    if (Array.isArray(value)) return value.map(stableValue);
    if (value === null || typeof value !== 'object') return value;
    var result = Object.create(null);
    Object.keys(value).sort().forEach(function (key) { result[key] = stableValue(value[key]); });
    return result;
  }

  function depthKey(cfg) {
    if (!cfg || !cfg.endless || typeof cfg.id !== 'string') return null;
    var rules = Object.create(null);
    Object.keys(cfg).sort().forEach(function (key) {
      if (NON_RULE_FIELDS.indexOf(key) < 0) rules[key] = stableValue(cfg[key]);
    });
    return 'endless:' + cfg.id + ':' + JSON.stringify(rules);
  }

  function count(value) { return Number.isSafeInteger(value) && value > 0 ? value : 0; }

  function clean(data) {
    data = data || {};
    var result = { overdrivesInDive: count(data.overdrivesInDive), weekendWon: data.weekendWon === true, depths: {} };
    Object.keys(data.depths || {}).forEach(function (key) {
      if (key.indexOf('endless:') !== 0 || !count(data.depths[key])) return;
      result.depths[key] = data.depths[key];
    });
    return result;
  }

  function merge(a, b) {
    var result = clean(a);
    var incoming = clean(b);
    result.overdrivesInDive = Math.max(result.overdrivesInDive, incoming.overdrivesInDive);
    result.weekendWon = result.weekendWon || incoming.weekendWon;
    Object.keys(incoming.depths).forEach(function (key) {
      result.depths[key] = Math.max(result.depths[key] || 0, incoming.depths[key]);
    });
    return result;
  }

  function knownFacet(id) {
    return FACETS.some(function (facet) { return facet.id === id; });
  }

  function earned(id, rewards) {
    var facet = FACETS.find(function (entry) { return entry.id === id; });
    if (!facet) return false;
    if (facet.weekend) return !!rewards && rewards.weekendWon === true;
    if (facet.overdrives) return !!rewards && count(rewards.overdrivesInDive) >= facet.overdrives;
    return true;
  }

  function selectedFacet(id, rewards) {
    return earned(id, rewards) ? id : FACETS[0].id;
  }

  function bestDepth(rewards, cfg, knownLegacyDepth) {
    var key = depthKey(cfg);
    if (key === null) return 0;
    return Math.max(count(rewards && rewards.depths && rewards.depths[key]), count(knownLegacyDepth));
  }

  function finishedRun(rewards, state, options) {
    var result = clean(rewards);
    var newFacets = [];
    if (!state || !state.terminal || state.cfg.kind === 'tutorial') return { rewards: result, newFacets: newFacets };
    options = options || {};
    if (state.terminal.reason !== 'resigned') {
      result.overdrivesInDive = Math.max(result.overdrivesInDive, count(state.score.overdrives), count(options.knownLegacyOverdrive));
    }
    if (state.cfg.kind === 'weekend' && state.terminal.won && options.weekendEntered) result.weekendWon = true;
    var key = depthKey(state.cfg);
    if (key !== null) {
      var depth = Math.max(bestDepth(result, state.cfg, options.knownLegacyDepth), count(state.depth));
      if (depth > 0) result.depths[key] = depth;
    }
    FACETS.forEach(function (facet) {
      if (!earned(facet.id, rewards) && earned(facet.id, result)) newFacets.push(facet.id);
    });
    return { rewards: result, newFacets: newFacets };
  }

  return {
    FACETS: FACETS, weekendWindow: weekendWindow, weekendConfig: weekendConfig, depthKey: depthKey,
    clean: clean, merge: merge, knownFacet: knownFacet, earned: earned,
    selectedFacet: selectedFacet, bestDepth: bestDepth, finishedRun: finishedRun
  };
});
