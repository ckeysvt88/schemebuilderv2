import test from 'node:test';
import assert from 'node:assert/strict';
import * as data from '../src/data/playDiagrams.js';
import { PLAYS } from '../src/data/plays.js';
import { FDB } from '../src/data/formations.js';
import { ALIGN } from '../src/data/alignments.js';
import { JOBS, decodePlay, jobText, playSummary, toBuilderAssignments, userDefender } from '../src/components/playDiagram/diagram.js';

const all = Object.entries(data.DIAGRAMS).flatMap(([f, d]) => Object.keys(d.plays).map(call => [f, call]));

test('every diagram belongs to a catalog play and draws eleven defenders in bounds', () => {
  assert.ok(all.length >= 1240);
  for (const [formation, call] of all) {
    assert.ok(PLAYS[formation].some(p => p.n === call), `${formation} · ${call}`);
    const players = decodePlay(data, formation, call);
    assert.deepEqual(players.map(p => p.id).sort(), ALIGN[formation].map(p => p[0]).sort());
    for (const p of players) {
      assert.ok(JOBS[p.job] && jobText(p), `${formation} · ${call}: ${p.job}`);
      for (const [v, max] of [[p.x, 1000], [p.ex, 1000], [p.y, 450], [p.ey, 450]]) assert.ok(v > 0 && v < max, `${formation} · ${call}: ${p.id}`);
    }
    const zones = players.filter(p => !['rush', 'contain', 'man', 'spy'].includes(p.job)).map(p => `${p.job}:${p.ex}`);
    assert.ok(new Set(zones).size >= zones.length - 1, `${formation} · ${call} stacks zones`);
  }
});

test('only the five known plays are missing a diagram', () => {
  const missing = Object.entries(PLAYS).flatMap(([f, plays]) => plays.filter(p => !data.DIAGRAMS[f]?.plays[p.n]).map(p => `${f} · ${p.n}`));
  assert.deepEqual(missing.sort(), ['Bear Claw 3', 'Cover 4 Palms', 'Cover 4 Quarters', 'Razor 3', 'Stinger 3'].map(n => `3-3-5 Odd Ghost · ${n}`));
});

test('nearly every recommended call has art, and unknown calls are simply absent', () => {
  const listed = Object.entries(FDB).flatMap(([f, d]) => d.coverages.filter(c => PLAYS[f]?.some(p => p.n === c.name)).map(c => [f, c.name]));
  assert.ok(listed.filter(([f, c]) => decodePlay(data, f, c)).length >= listed.length - 5);
  assert.equal(decodePlay(data, 'Nickel Over', 'Not A Play'), null);
  assert.equal(decodePlay(data, 'Prevent 3-Deep', 'Cover 3'), null);
});

test('known plays decode to the assignments on the call screen', () => {
  assert.equal(playSummary(decodePlay(data, 'Nickel 3-3 Stack', 'Cover 4 Palms')), '3 rush · 4 deep · 3 under · 1 spy');
  assert.equal(playSummary(decodePlay(data, '4-3 Over', 'Cover 3 Sky')), '4 rush · 3 deep · 4 under');
  assert.match(playSummary(decodePlay(data, '3-3-5 Mint', '1 Double WR1')), /No deep help/);
});

test('any play opens in the macro builder with jobs it understands', () => {
  const jobs = new Set(['standardRush', 'rush', 'contain', 'spy', 'hook', 'middle', 'rec3', 'curl', 'quarterflat', 'hard', 'cloud', 'third', 'half', 'quarter', 'man']);
  for (const [formation, call] of all) {
    const a = toBuilderAssignments(decodePlay(data, formation, call), call);
    assert.equal(Object.keys(a).length, 11);
    for (const v of Object.values(a)) assert.ok(jobs.has(v.job) && ['left', 'middle', 'right', 'innerRight'].includes(v.area) && v.shade === 'default', `${formation} · ${call}: ${JSON.stringify(v)}`);
  }
});

test('the highlighted user defender follows the saved position', () => {
  const players = decodePlay(data, 'Nickel Over', 'Cover 3 Sky');
  assert.match(userDefender(players, 'middle'), /^SLB/);
  assert.match(userDefender(players, 'safety'), /^FS/);
  assert.match(userDefender(players, 'slot'), /^SLCB/);
  assert.match(userDefender(players, 'line'), /^(RRE|DT|NT)/);
});
