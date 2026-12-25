import test from 'node:test';
import assert from 'node:assert/strict';
import { recommend } from '../src/engine/recommendations.js';
import { getPolicyBonus, isLongYardageCall, isManCall } from '../src/engine/callPolicy.js';
import { assessConceptMatchups } from '../src/engine/conceptMatchup.js';
import { PLAYS } from '../src/data/plays.js';
import { TEAMS } from '../src/data/teams.js';
import { getDefaultFamily } from '../src/data/personnel.js';

// Owner decisions, CK 2026-12-25.
const play = (f, n) => PLAYS[f].find(p => p.n === n);
const sample = TEAMS.filter((_, i) => i % 6 === 0);
const run = (team, extra) => recommend({ traits: team.traits, familyId: getDefaultFamily(team.traits, team.id), ...extra });

test('4th and 1 leads with Cover 3 Buzz from a heavy front, with pressure second', () => {
  const r = recommend({ traits: ['inside_run', 'short_yardage_run'], familyId: 'p21_iForm', down: 4, distance: 1 });
  const [first, second] = r.plannedMix.calls;
  assert.equal(`${first.formation} · ${first.call}`, '4-3 Even 6-1 · Cover 3 Buzz');
  assert.equal(second.pressure, true);
  assert.ok(second.matchup.facts.deep >= 1);
});

test('the 4th and 1 bonus needs a heavy front, a deep defender and that exact down', () => {
  const ids = (formation, coverage, context, receivers) => getPolicyBonus({ formation, coverage, play: play(formation, coverage), context, receivers }).map(r => r.id);
  const fourth = { down: 4, distance: 1 };
  assert.deepEqual(ids('4-3 Even 6-1', 'Cover 3 Buzz', fourth, 2), ['policy:fourth-short-front', 'policy:fourth-short-buzz']);
  assert.deepEqual(ids('Dollar 3-2', 'Cover 3 Buzz', fourth, 2), []);
  assert.deepEqual(ids('4-3 Even 6-1', 'Cover 3 Buzz', { down: 1, distance: 10 }, 2), []);
});

test('four-deep calls no longer dominate 4th and 1', () => {
  const four = sample.filter(t => run(t, { down: 4, distance: 1 }).formations[0].personalizedCall.matchup.facts.deep >= 4);
  assert.ok(four.length <= sample.length * 0.1, `${four.length} of ${sample.length}`);
});

test('man joins the regular mix and Man playbooks favor it', () => {
  const man = (book, slot) => sample.filter(t => [[1, 10], [2, 9], [3, 5]].some(([down, distance]) => {
    const calls = run(t, { book, down, distance }).plannedMix.calls;
    return (slot === 'first' ? calls.slice(0, 1) : calls).some(c => c.matchup.facts.man >= 4);
  })).length;
  assert.ok(man('All') >= sample.length * 0.2);
  assert.ok(man('4-3 Man', 'first') >= sample.length * 0.5);
  assert.ok(man('4-3 Zone', 'first') <= sample.length * 0.1);
});

test('man is graded up only where it helps, and zero-deep man keeps its deep-shot risk', () => {
  const grade = (f, n, trait, id) => assessConceptMatchups(play(f, n), n, [trait]).scenarios.find(s => s.id === id).grade;
  assert.ok(grade('Nickel Over', 'Cover 2 Man', 'quick_game', 'quick') >= 60);
  assert.ok(grade('Nickel Over', 'Cover 2 Man', 'crossers', 'crossers') <= 50);
  const zero = Object.entries(PLAYS).flatMap(([f, ps]) => ps.filter(p => isManCall(p) && p.deep === 0).map(p => [f, p.n]))[0];
  assert.equal(grade(...zero, 'deep_shots', 'vertical'), 12);
});

test('3rd and 7+ allows five rushers only with three deep, and only as a change-up', () => {
  assert.equal(isLongYardageCall('X', { rush: 5, deep: 3 }), true);
  assert.equal(isLongYardageCall('X', { rush: 6, deep: 3 }), false);
  assert.equal(isLongYardageCall('X', { rush: 5, deep: 1 }), false);
  assert.equal(isLongYardageCall('X', { rush: 4, deep: 3 }), false);
  let pressure = 0;
  for (const team of sample) for (const callStyle of ['balanced', 'pressure']) {
    const calls = run(team, { down: 3, distance: 10, userProfile: { position: 'line', callStyle } }).plannedMix.calls;
    assert.ok(calls[0].matchup.facts.deep >= 2);
    for (const c of calls) if (c.matchup.facts.rushers >= 5) assert.ok(c.matchup.facts.deep >= 2);
    pressure += calls.some(c => c.pressure);
  }
  assert.ok(pressure > 0);
});
