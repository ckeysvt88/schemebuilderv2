import test from 'node:test';
import assert from 'node:assert/strict';
import * as data from '../src/data/playDiagrams.js';
import { ONBOARDING_PAGES } from '../src/data/onboarding.js';
import { decodePlay } from '../src/components/playDiagram/diagram.js';

test('the guide has unique topics, complete pages, and a real play for its drawing', () => {
  assert.equal(new Set(ONBOARDING_PAGES.map(p => p.topic)).size, ONBOARDING_PAGES.length);
  assert.equal(new Set(ONBOARDING_PAGES.map(p => p.title)).size, ONBOARDING_PAGES.length);
  for (const page of ONBOARDING_PAGES) assert.ok(page.icon && page.body && page.points.length >= 3, page.topic);
  const drawn = ONBOARDING_PAGES.filter(p => p.play);
  assert.ok(drawn.length);
  for (const { play } of drawn) assert.equal(decodePlay(data, play.formation, play.call)?.length, 11);
});

test('the guide no longer names controls that were removed or renamed', () => {
  const text = JSON.stringify(ONBOARDING_PAGES);
  assert.doesNotMatch(text, /Design Your Play|Open Play Art|In Play Art|Best For You|Quick Setup/);
});
