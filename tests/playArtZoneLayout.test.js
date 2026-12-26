import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultDrop, dropTargets, layoutCoverageZones, zoneGroup } from '../src/components/playArt/zoneLayout.js';
import { PLAY_ART_FORMATIONS } from '../src/components/playArt/catalog.js';
import { PLAYS } from '../src/data/plays.js';
import * as diagrams from '../src/data/playDiagrams.js';
import { decodePlay, toBuilderAssignments } from '../src/components/playDiagram/diagram.js';

function setup(players, overrides = {}) {
  return { a: Object.fromEntries(players.map(([id, x]) => [id, { job: 'blank', area: x < 50 ? 'left' : 'right', shade: 'default', ...overrides[id] }])),
    zones: { flats: 'default', curls: 'default', hooks: 'default' }, team: { sDepth: 'default' } };
}
const positions = (players, width) => Object.fromEntries(players.map(([id, x, y]) => [id, { x: 26 + (width - 52) * x / 100, y }]));
const draw = (players, state, width = 320, scale = 15) => layoutCoverageZones(players, state, positions(players, width), width, scale, 354);

test('numeric Hooks drops move all three hook assignments but never Middle Read', () => {
  const players = [['hook',25,45,'lb'],['vertical',40,45,'lb'],['rec3',60,45,'lb'],['middle',75,45,'lb']];
  const state = setup(players,Object.fromEntries(players.map(([id])=>[id,{job:id}])));
  const middle = draw(players,state).find(z=>z.id==='middle');
  for(const depth of ['0','5','10','15','20','25','30']){
    state.zones.hooks=depth;
    for(const z of draw(players,state)){
      assert.equal(z.depth,z.id==='middle'?middle.depth:Number(depth));
      assert.equal(z.explicit,z.id!=='middle');
      if(z.id==='middle')assert.equal(z.y,middle.y);
    }
  }
});

test('same-lane hook curls separate by defender order without changing their side or depth', () => {
  const players = [['left', 30, 45, 'lb'], ['right', 45, 45, 'lb']];
  const state = setup(players, { left: { job: 'hook', area: 'left' }, right: { job: 'hook', area: 'left' } });
  const original = JSON.stringify(state);
  const [left, right] = draw(players, state);
  assert.ok(left.x < right.x);
  assert.ok(right.x < 160);
  assert.equal(left.depth, defaultDrop.hook); assert.equal(right.depth, defaultDrop.hook);
  assert.equal(left.y, right.y);
  assert.ok(right.x - left.x > .8 * (left.rx + right.rx), 'avoid heavy duplicate-symbol overlap');
  assert.equal(JSON.stringify(state), original);
  const reversed = Object.fromEntries(draw([...players].reverse(), state).map(z => [z.id, z.x]));
  assert.equal(reversed.left, left.x); assert.equal(reversed.right, right.x);
});

test('opposite hook lanes and explicit deep areas remain authoritative', () => {
  const players = PLAY_ART_FORMATIONS['Nickel Over'];
  const state = setup(players, { SLB1: { job: 'hook', area: 'left' }, SLB2: { job: 'hook', area: 'right' },
    CB1: { job: 'third', area: 'right' }, FS: { job: 'third', area: 'middle' }, CB2: { job: 'third', area: 'left' } });
  const zones = Object.fromEntries(draw(players, state).map(z => [z.id, z]));
  assert.ok(zones.SLB1.x < 160 && zones.SLB2.x > 160);
  assert.ok(zones.CB1.x > zones.FS.x && zones.CB2.x < zones.FS.x);
  assert.equal(zones.FS.x, 160);
  const shifted = positions(players, 320);for (const p of Object.values(shifted)) p.x += 15;
  assert.deepEqual(layoutCoverageZones(players, state, shifted, 320, 15, 354), draw(players, state));
});

test('bubble proportions remain flat and responsive, with quarters and halves distinct', () => {
  const players = PLAY_ART_FORMATIONS['Nickel Over'];
  for (const width of [270, 320, 390, 720]) {
    const state = setup(players, { FS: { job: 'half', area: 'left' }, SS: { job: 'quarter', area: 'innerRight' }, SLB1: { job: 'hook', area: 'left' } });
    const zones = Object.fromEntries(draw(players, state, width).map(z => [z.id, z]));
    assert.ok(zones.FS.rx > zones.SS.rx);
    for (const z of Object.values(zones)) {
      assert.ok(z.rx / z.ry >= 2.6, z.job);
      assert.ok(z.x - z.rx >= 24 - .001 && z.x + z.rx <= width - 24 + .001);
    }
    assert.ok(Math.abs(zones.SLB1.rx / zones.SLB1.ry - 1 / .37) < 1e-9);
  }
});

test('decluttering preserves exact 0–30 yard drop centers and does not merge legitimate layers', () => {
  const players = PLAY_ART_FORMATIONS['Nickel Over'];
  const state = setup(players, { CB1: { job: 'cloud', area: 'left' }, SLCB: { job: 'curl', area: 'left' }, SLB1: { job: 'hook', area: 'left' }, SLB2: { job: 'hook', area: 'left' } });
  for (const yards of ['0', '5', '10', '15', '20', '25', '30']) {
    state.zones = { flats: yards, curls: yards, hooks: yards };
    const zones = draw(players, state, 320, 8);
    assert.equal(zones.length, 4);
    for (const zone of zones) { assert.equal(zone.depth, Number(yards)); assert.equal(zone.y, 354 - Number(yards) * 8); assert.equal(zone.explicit, true); }
    assert.ok(zones.find(z => z.id === 'CB1').x < zones.find(z => z.id === 'SLCB').x);
  }
  state.zones = { flats: '25', curls: '5', hooks: 'default' };
  const layers = Object.fromEntries(draw(players, state).map(z => [z.id, z]));
  assert.equal(layers.CB1.depth, 25); assert.equal(layers.SLCB.depth, 5);
  assert.equal(layers.CB1.x, layers.SLCB.x, 'different depths can share the same sideline lane');
});

test('crowded custom zones stay finite and bounded in every supported formation without mutating assignments', () => {
  for (const [name, players] of Object.entries(PLAY_ART_FORMATIONS)) {
    const state = setup(players);
    for (const [id] of players) state.a[id] = { job: 'hook', area: 'middle', shade: 'default' };
    const original = JSON.stringify(state);
    for (const width of [270, 390, 720]) for (const zone of draw(players, state, width)) {
      assert.ok([zone.x, zone.y, zone.rx, zone.ry].every(Number.isFinite), name);
      assert.ok(zone.x - zone.rx >= 24 - .001 && zone.x + zone.rx <= width - 24 + .001, name);
      assert.ok(zone.rx >= (width - 48) * .11 * .95 - 1e-9, name);
      assert.ok(zone.ry >= (width - 48) * .11 * .37 * .95 - 1e-9, name);
      assert.equal(zone.depth, defaultDrop.hook, name);
    }
    assert.equal(JSON.stringify(state), original, name);
  }
});

test('shading biases only LB hook curls; numeric drops stay authoritative', () => {
  const players=PLAY_ART_FORMATIONS['Nickel Over'];
  const state=setup(players,{SLB1:{job:'hook'},SLB2:{job:'vertical'},FS:{job:'hook'},CB1:{job:'third'}});
  const base=Object.fromEntries(draw(players,state).map(z=>[z.id,z]));
  for(const [shading,depth] of [['underneath',defaultDrop.hook-1],['overtop',defaultDrop.hook+1],['default',defaultDrop.hook]]){
    state.zones.shading=shading;
    for(const z of draw(players,state)){
      assert.equal(z.depth,z.id==='SLB1'?depth:base[z.id].depth);
      assert.equal(z.rx,base[z.id].rx);assert.equal(z.ry,base[z.id].ry);
    }
  }
  state.zones.shading='underneath';state.zones.hooks='15';
  assert.equal(draw(players,state).find(z=>z.id==='SLB1').depth,15);
});

test('drop menus use the game groups and name the defenders they move', () => {
  const groups = { flats: ['hard', 'cloud', 'soft'], curls: ['curl', 'seam', 'quarterflat'], hooks: ['hook', 'vertical', 'rec3'] };
  for (const [group, jobs] of Object.entries(groups)) for (const job of jobs) assert.equal(zoneGroup(job), group, job);
  const players = [['CB1', 10, 40, 'cb'], ['SLB2', 60, 45, 'lb'], ['DT', 55, 63, 'dl'], ['FS', 40, 20, 's']];
  const { a } = setup(players, { CB1: { job: 'third' }, SLB2: { job: 'curl' }, DT: { job: 'curl' }, FS: { job: 'hook' } });
  assert.deepEqual(dropTargets(players, a), { flats: [], curls: ['SLB2', 'DT'], hooks: ['FS'] });
});

test('every numeric drop lands on its yardage in every play, without stacking or leaving its side', () => {
  const W = 398, LOS = 283, YARDS = 390 / 16;
  for (const [formation, plays] of Object.entries(PLAYS)) for (const { n } of plays) {
    const spots = decodePlay(diagrams, formation, n), a = toBuilderAssignments(spots, n), players = PLAY_ART_FORMATIONS[formation];
    const at = Object.fromEntries(spots.map(p => [p.id, { x: p.x * W / 1000, y: p.y }]));
    const landmarks = Object.fromEntries(spots.filter(p => p.ex !== undefined).map(p => [p.id, { x: p.ex * W / 1000, depth: (390 - p.ey) / 16 }]));
    for (const [group, ids] of Object.entries(dropTargets(players, a))) if (ids.length) for (const yards of ['0', '5', '10', '15', '20', '25', '30']) {
      const zones = { flats: 'default', curls: 'default', hooks: 'default', shading: 'default', [group]: yards };
      const drawn = layoutCoverageZones(players, { a, zones, team: { sDepth: 'default' } }, at, W, LOS / Math.max(YARDS, +yards + 5), LOS, { margin: 4, stretch: 1.27, landmarks });
      const moved = drawn.filter(z => z.group === group), label = `${formation} · ${n} · ${group} ${yards}`;
      assert.deepEqual(moved.map(z => z.id).sort(), [...ids].sort(), label);
      for (const z of moved) {
        assert.equal(z.depth, Number(yards), label);
        if (group !== 'hooks') assert.equal(z.x < W / 2, landmarks[z.id].x < W / 2, `${label} ${z.id} changed sides`);
        assert.ok(!moved.some(o => o !== z && Math.abs(o.x - z.x) < z.rx * .5), `${label} ${z.id} is hidden`);
      }
    }
  }
});
