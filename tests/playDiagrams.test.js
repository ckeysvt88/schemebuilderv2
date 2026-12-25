import test from 'node:test';
import assert from 'node:assert/strict';
import * as data from '../src/data/playDiagrams.js';
import { PLAYS } from '../src/data/plays.js';
import { FDB } from '../src/data/formations.js';
import { getPlayAssignmentEvidence } from '../src/data/playEvidence.js';
import { ALIGN } from '../src/data/alignments.js';
import { PLAY_ART_FORMATIONS } from '../src/components/playArt/catalog.js';
import { layoutCoverageZones } from '../src/components/playArt/zoneLayout.js';
import { JOBS, decodePlay, jobText, playSummary, startingSpots, toBuilderAssignments, userDefender } from '../src/components/playDiagram/diagram.js';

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

test('the builder draws every untouched play zone exactly where the diagram has it', () => {
  const W = 1000, scale = 16, los = 390;
  for (const [formation, call] of all) {
    const players = PLAY_ART_FORMATIONS[formation], spots = startingSpots(data, formation, call), a = toBuilderAssignments(decodePlay(data, formation, call), call);
    assert.deepEqual(Object.keys(spots).sort(), players.map(p => p[0]).sort(), formation);
    const landmarks = Object.fromEntries(Object.values(spots).map(p => [p.id, { x: p.ex, depth: (los - p.ey) / scale }]));
    const shown = { a, zones: { flats: 'default', curls: 'default', hooks: 'default', shading: 'default' }, team: { sDepth: 'default' } };
    for (const z of layoutCoverageZones(players, shown, spots, W, scale, los, { margin: 4, landmarks })) {
      assert.ok(Math.abs(z.x - spots[z.id].ex) < .01 && Math.abs(z.y - spots[z.id].ey) < .01, `${formation} · ${call}: ${z.id}`);
    }
  }
});

test('every formation the builder offers has a starting spot for all eleven defenders', () => {
  for (const [formation, players] of Object.entries(PLAY_ART_FORMATIONS)) {
    const spots = startingSpots(data, formation, '');
    if (!spots) { assert.ok(!data.DIAGRAMS[formation], formation); continue; }
    for (const [id] of players) assert.ok(Number.isFinite(spots[id]?.x), `${formation}: ${id}`);
  }
});

test('a changed job sits beside the starting play instead of moving it', () => {
  const formation = '4-2-5 Even', call = 'Cover 3 Sky', players = PLAY_ART_FORMATIONS[formation], spots = startingSpots(data, formation, call);
  const a = toBuilderAssignments(decodePlay(data, formation, call), call);
  a.FS = { job: 'hook', area: 'right', shade: 'default' };
  const landmarks = Object.fromEntries(Object.values(spots).filter(p => p.id !== 'FS').map(p => [p.id, { x: p.ex, depth: (390 - p.ey) / 16 }]));
  const zones = Object.fromEntries(layoutCoverageZones(players, { a, zones: { flats: 'default', curls: 'default', hooks: 'default' }, team: { sDepth: 'default' } }, spots, 1000, 16, 390, { margin: 4, landmarks }).map(z => [z.id, z]));
  assert.ok(Math.abs(zones.SLB1.x - spots.SLB1.ex) < .01);
  assert.ok(Math.abs(zones.FS.x - zones.SLB1.x) > zones.FS.rx);
});

test('stored counts match the art for every play, apart from two known conventions', () => {
  const off = [];
  for (const [formation, call] of all) {
    const p = PLAYS[formation].find(x => x.n === call), players = decodePlay(data, formation, call), n = job => players.filter(x => x.job === job).length;
    const art = { rush: n('rush') + n('contain'), cont: n('contain'), deep: n('deep'), man: n('man'), spy: n('spy') };
    art.und = 11 - art.rush - art.deep - art.man - art.spy;
    const same = Object.keys(art).every(k => art[k] === p[k]);
    // Some Tampa 2 records count the pole runner as a deep defender.
    const pole = p.shell === 'tampa' && art.deep === p.deep - 1 && art.und === p.und + 1 && art.rush === p.rush;
    // The card draws no safety zone on these, but the name says Cover 1. Unresolved.
    const oneDouble = call.startsWith('1 Double') && p.deep === 1 && art.deep === 0 && art.man === p.man + 1 && art.rush === p.rush && art.und === p.und;
    if (!same && !pole && !oneDouble) off.push(`${formation} · ${call}: art ${JSON.stringify(art)}`);
  }
  assert.deepEqual(off, []);
});

test('every catalog play keeps valid counts and matching assignment evidence', () => {
  for (const [formation, plays] of Object.entries(PLAYS)) for (const p of plays) {
    assert.equal(p.rush + p.deep + p.und + p.man + p.spy, 11, `${formation} · ${p.n}`);
    assert.ok(getPlayAssignmentEvidence(formation, p.n, p), `${formation} · ${p.n}`);
  }
});
