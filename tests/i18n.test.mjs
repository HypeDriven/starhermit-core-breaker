// Localization coverage: every English key the engine client (native/*.ts)
// and the content use is translated in every locale (en-GB → en-US, es-ES →
// es-419, fr-CA → fr-FR inherit), placeholders survive, and no table row is
// unused.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { codeKeys, audit } from './i18n-common.mjs';

const require = createRequire(import.meta.url);
const Content = require('../js/content.js');
const ROOT = new URL('../', import.meta.url);

export function usedKeys() {
  const keys = new Set();
  for (const f of readdirSync(new URL('native/', ROOT)).filter((n) => n.endsWith('.ts'))) {
    codeKeys(readFileSync(new URL(`native/${f}`, ROOT), 'utf8')).forEach((k) => keys.add(k));
  }
  // Key names and arrows from the player's bindings (screens.ts keysFor).
  for (const k of ['Space', 'Enter', 'Escape', 'Up', 'Down', 'Left', 'Right']) keys.add(k);
  for (const th of Content.THEMES) keys.add(th.name);
  for (const l of Content.JOURNEY) { keys.add(l.name); if (l.intro) keys.add(l.intro); }
  for (const c of Content.CHALLENGES) { keys.add(c.name); keys.add(c.intro); }
  for (const p of Content.PRACTICE) { keys.add(p.name); if (p.intro) keys.add(p.intro); }
  keys.add(Content.SCORE_CHASE.name); keys.add(Content.SCORE_CHASE.intro);
  keys.add(Content.ADVANCED_SCORE_CHASE.name); keys.add(Content.ADVANCED_SCORE_CHASE.intro);
  const Rewards = require('../js/run-rewards.js');
  for (const facet of Rewards.FACETS) keys.add(facet.name);
  const weekend = Rewards.weekendConfig(Date.UTC(2026, 11, 5), Content.CONTENT_VERSION);
  keys.add(weekend.name); keys.add(weekend.intro);
  keys.add(Content.dailyConfig('2026-10-16').intro);
  for (const l of Content.tutorialLessons()) { keys.add(l.title); keys.add(l.text); }
  for (const a of Content.ACHIEVEMENTS) { keys.add(a.name); keys.add(a.desc); }
  return [...keys].filter((k) => /[A-Za-z]/.test(k) && k !== 'CORE BREAKER' && !k.startsWith('starhermit.')).sort();
}

test('every used key is translated in every locale; placeholders intact; no unused rows', () => {
  assert.deepEqual(audit(JSON.parse(readFileSync(new URL('assets/strings.json', ROOT), 'utf8')), usedKeys()), []);
});
