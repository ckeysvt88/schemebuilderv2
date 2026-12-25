import test from 'node:test';
import assert from 'node:assert/strict';
import { TEAMS } from '../src/data/teams.js';
import { TRAITS, groupTraits } from '../src/data/traits.js';
import { normalizeOpponentProfile, parseProfileImport } from '../src/data/opponentProfile.js';
import { readLog, readNotes } from '../src/data/localNotes.js';
import { PLAN_SITUATIONS } from '../src/engine/planBalance.js';
import { normalizeSituation } from '../src/engine/context.js';
import { recommend } from '../src/engine/recommendations.js';
import { buildCallSheetData } from '../src/engine/buildCallSheet.js';

test('every team preset lands on the Scout cards without losing or repeating a trait', () => {
  const card = new Map(TRAITS.flatMap(g => g.items.map(i => [i.id, g.id])));
  for (const team of TEAMS) {
    const groups = groupTraits(team.traits);
    assert.deepEqual(Object.values(groups).flat().sort(), [...new Set(team.traits)].sort(), team.name);
    for (const [group, ids] of Object.entries(groups)) for (const id of ids) assert.equal(card.get(id) || '_look', group, `${team.name}: ${id}`);
  }
});

test('an older saved _team list is regrouped with the edits made beside it', () => {
  const { traits, runPass } = normalizeOpponentProfile({ traits: { _team: ['rpo', 'inside_run'], passStyle: ['rpo', 'screens'] }, runPass: 6 });
  assert.equal(traits._team, undefined);
  assert.deepEqual(traits.passStyle.sort(), ['rpo', 'screens']);
  assert.deepEqual(traits.runStyle, ['inside_run']);
  assert.equal(runPass, 6);
});

test('profile import accepts real exports and refuses everything else', () => {
  const good = parseProfileImport(JSON.stringify({ version: 2, profiles: { Bob: { traits: { runStyle: ['inside_run'] }, runPass: 5 } } }));
  assert.deepEqual(good.profiles.Bob.traits.runStyle, ['inside_run']);
  assert.ok(parseProfileImport(JSON.stringify({ Old: { runStyle: ['inside_run'] } })).profiles.Old, 'legacy trait-only export');
  for (const bad of ['null', '[]', '["a","b"]', '{bad', '{"profiles":null}', '{"name":"x","version":"1","scripts":{"a":"b"}}', '{"Bob":{"traits":{}}}', '7'])
    assert.ok(parseProfileImport(bad).error, bad);
});

test('damaged notes and drive logs read as empty instead of throwing', () => {
  for (const bad of [null, 'null', '"x"', '7', '{bad', '[null]', '{"_general":5}', '{"_general":{}}']) {
    assert.ok(Object.values(readNotes(bad)).every(Array.isArray), String(bad));
    assert.ok(readLog(bad).every(row => row && typeof row === 'object'), String(bad));
  }
  assert.equal(readNotes('{"Bob":[{"id":"1","ts":1,"text":"hi"},null]}').Bob.length, 1);
});

test('the live plan and the printed sheet use the same yardage for 4th and long', () => {
  assert.equal(normalizeSituation(4, 'long').distance, PLAN_SITUATIONS.at(-1)[1]);
  const input = { traits: ['p11', 'quick_game', 'rpo'], familyId: 'p11' };
  const row = buildCallSheetData({ input }).situationMatrix.find(r => r.label === '4TH & LONG');
  const live = recommend({ ...input, down: 4, distance: 'long' }).plannedMix.calls[0];
  assert.ok(JSON.stringify(row).includes(live.quickSetup), 'printed setup matches the live foundation');
});
