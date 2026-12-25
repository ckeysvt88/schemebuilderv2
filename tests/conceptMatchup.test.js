import test from 'node:test';
import assert from 'node:assert/strict';
import { assessConceptMatchups, buildConceptScenarios } from '../src/engine/conceptMatchup.js';
import { recommend } from '../src/engine/recommendations.js';
import { PLAYS } from '../src/data/plays.js';
import * as diagrams from '../src/data/playDiagrams.js';
import { decodePlay } from '../src/components/playDiagram/diagram.js';

const quarters = { n: 'Cover 4 Quarters', badge: 'MATCH', rush: 4, cont: 0, spy: 0, deep: 4, shell: 4, und: 3, man: 0 };
const zero = { n: 'Zero Blitz', badge: 'BLITZ', rush: 6, cont: 0, spy: 0, deep: 0, shell: 0, und: 0, man: 5 };
const contain = { n: 'Cover 1 Contain', badge: 'MAN', rush: 4, cont: 2, spy: 0, deep: 1, shell: 1, und: 0, man: 6 };
const hardFlat = { n: 'Cover 2 Invert Hard Flat', badge: 'ZONE', rush: 4, cont: 0, spy: 0, deep: 2, shell: 2, und: 5, man: 0 };

test('formation structure alone does not invent concept scenarios', () => {
  assert.deepEqual(buildConceptScenarios(['p11', 'empty', 'trips', 'bunch']), []);
});

test('observed RPO produces labeled, lower-weight complements without duplicating quick game', () => {
  const rpoOnly = buildConceptScenarios(['rpo']);
  assert.equal(rpoOnly.find(s => s.id === 'rpo').source, 'observed');
  assert.equal(rpoOnly.find(s => s.id === 'quick').source, 'complement');
  assert.equal(rpoOnly.find(s => s.id === 'run-choice').source, 'complement');
  const explicit = buildConceptScenarios(['rpo', 'quick_game', 'inside_run']);
  assert.equal(explicit.filter(s => s.id === 'quick').length, 1);
  assert.equal(explicit.find(s => s.id === 'quick').source, 'observed');
  assert.equal(explicit.find(s => s.id === 'inside-run').source, 'observed');
});

test('bad-case weighting prefers balanced vertical protection over a catastrophic zero-deep answer', () => {
  const safe = assessConceptMatchups(quarters, quarters.n, ['deep_shots']);
  const exposed = assessConceptMatchups(zero, zero.n, ['deep_shots']);
  assert.ok(safe.utility > exposed.utility);
  assert.equal(exposed.badCase.id, 'vertical');
  assert.match(exposed.mainConcession, /deep help/);
});

test('verified coverage technique separates calls with similar assignment counts', () => {
  const quickAnswer = assessConceptMatchups(hardFlat, hardFlat.n, ['quick_game']);
  const ordinaryZone = assessConceptMatchups(quarters, quarters.n, ['quick_game']);
  assert.ok(quickAnswer.utility > ordinaryZone.utility);
  assert.match(quickAnswer.scenarios[0].support, /Hard-flat/);

  const verticalAnswer = assessConceptMatchups(quarters, quarters.n, ['deep_shots']);
  assert.equal(verticalAnswer.scenarios[0].grade, 88);
});

test('contain improves the narrow QB-run assessment but states its remaining concession', () => {
  const withContain = assessConceptMatchups(contain, contain.n, ['mobile_qb']);
  const without = assessConceptMatchups(quarters, quarters.n, ['mobile_qb']);
  assert.ok(withContain.utility > without.utility);
  assert.match(withContain.scenarios.find(s => s.id === 'qb-run').concession, /inside lane|option read/);
});

test('live situation changes threat priority and bad-case protection', () => {
  const traits = ['inside_run', 'mobile_qb', 'quick_game', 'deep_shots'];
  const long = buildConceptScenarios(traits, '3lg');
  const short = buildConceptScenarios(traits, '3sh');
  const weight = (items, id) => items.find(item => item.id === id).normalizedWeight;
  assert.ok(weight(long, 'vertical') > weight(short, 'vertical'));
  assert.ok(weight(short, 'inside-run') > weight(long, 'inside-run'));
  assert.ok(weight(short, 'qb-run') > weight(long, 'qb-run'));

  const longAssessment = assessConceptMatchups(quarters, quarters.n, traits, '3lg');
  const baseAssessment = assessConceptMatchups(quarters, quarters.n, traits, 'base');
  assert.equal(longAssessment.riskWeight, 0.40);
  assert.equal(baseAssessment.riskWeight, 0.25);
  assert.equal(longAssessment.situation, '3lg');
});

test('the visible concern follows the down instead of the lowest raw grade', () => {
  const long = assessConceptMatchups(hardFlat, hardFlat.n, [], '3lg');
  const short = assessConceptMatchups(hardFlat, hardFlat.n, [], '3sh');

  assert.equal(long.priorityRisk.id, 'vertical');
  assert.equal(short.priorityRisk.id, 'inside-run');
  assert.notEqual(long.priorityRisk.label, short.priorityRisk.label);
  assert.doesNotMatch(short.mainConcession, /unverified|catalog|assignment/i);
  assert.ok(long.scenarios.every(scenario => scenario.source === 'situation'));
  assert.ok(short.scenarios.every(scenario => scenario.source === 'situation'));
});

test('owner-validated calls use assignment-aware scenarios for all six acceptance looks', () => {
  const cases = [
    { traits: ['p11', 'empty', 'mobile_qb', 'option_run', 'quick_game'], familyId: 'p11_empty' },
    { traits: ['p10', 'inside_run', 'outside_run', 'rpo'], familyId: 'p10_gun' },
    { traits: ['p11', 'bunch', 'crossers', 'quick_game'], familyId: 'p11_bunch' },
    { traits: ['p11', 'flat_attack', 'play_action'], familyId: 'p11_gun' },
    { traits: ['p10', 'deep_shots', 'seam_routes'], familyId: 'p10_gun' },
    { traits: ['p12', 'inside_run', 'play_action', 'seam_routes'], familyId: 'p12_gun' },
  ];
  for (const input of cases) {
    const result = recommend(input);
    assert.ok(result.formations.length);
    for (const formation of result.formations.slice(0, 3)) {
      assert.equal(formation.matchup.status, 'verified');
      assert.ok(formation.matchup.concept);
      assert.ok(formation.matchup.facts);
      assert.equal(formation.sc, formation.ledger.reduce((sum, entry) => sum + entry.delta, 0));
    }
  }
});

const splitPlays = Object.entries(PLAYS).flatMap(([formation, plays]) => plays.filter(p => String(p.shell) === '6').map(p => [formation, p]));
const gradeOf = (play, trait, id) => assessConceptMatchups(play, play.n, [trait]).scenarios.find(s => s.id === id).grade;

test('Cover 6 earns the same grades however the catalog stores its shell', () => {
  const six = shell => ({ n: 'Cover 6', badge: 'MATCH', rush: 4, cont: 0, spy: 0, deep: 3, shell, und: 4, man: 0 });
  for (const [trait, id] of [['flat_attack', 'sideline'], ['seam_routes', 'vertical'], ['quick_game', 'quick'], ['crossers', 'crossers']]) {
    assert.equal(gradeOf(six(6), trait, id), gradeOf(six('6'), trait, id), id);
  }
});

test('a split field answers the sideline better than three deep and no better than Cover 2', () => {
  const play = (n, deep, shell, und) => ({ n, badge: 'MATCH', rush: 4, cont: 0, spy: 0, deep, shell, und, man: 0 });
  const split = gradeOf(play('Cover 6', 3, 6, 4), 'flat_attack', 'sideline');
  assert.ok(split > gradeOf(play('Cover 3 Match', 3, 3, 4), 'flat_attack', 'sideline'));
  assert.ok(split < gradeOf({ ...play('Cover 2', 2, 2, 5), badge: 'ZONE' }, 'flat_attack', 'sideline'));
});

test('split-field sideline credit needs an outside zone under the deep half in the play art', () => {
  assert.ok(splitPlays.length >= 65);
  for (const [formation, play] of splitPlays) {
    const players = decodePlay(diagrams, formation, play.n);
    const half = players.find(p => p.job === 'deep' && [236, 765].some(x => Math.abs(p.ex - x) < 9));
    assert.ok(half, `${formation} · ${play.n}`);
    const under = players.some(p => ['flat', 'curl', 'quarterFlat'].includes(p.job) && (half.ex < 500 ? p.ex < 250 : p.ex > 750));
    assert.equal(gradeOf(play, 'flat_attack', 'sideline') > 50, under, `${formation} · ${play.n}`);
  }
});
