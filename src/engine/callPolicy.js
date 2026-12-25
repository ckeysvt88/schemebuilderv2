import { PLAYBOOKS } from '../data/playbooks.js';
import { ALIGN } from '../data/alignments.js';
import { COVERAGE_FLAGS } from '../data/coverageFlags.js';

// Owner's play-calling policy, CK 2026-12-25. Kept apart from matchup grades so
// a preference never reads as evidence. Each bonus appears in the score ledger.
export const CALL_POLICY = Object.freeze({
  manPlaybook: 8,       // Man playbooks favor man coverage.
  fourthShortFront: 6,  // 4th and 1: put a heavy front on the field...
  fourthShortBuzz: 12,  // ...and lead with Cover 3 Buzz from it. Pressure is second.
});

export const isManCall = play => !!play && play.man >= 4;
export const isFourthAndShort = context => context?.down === 4 && context.distance > 0 && context.distance <= 2;

const boxCount = name => (ALIGN[name] || []).filter(([label]) => !/^(CB|SLCB|FS|SS)/.test(label)).length;

// receivers is null when the offensive personnel is unknown.
export function getPolicyBonus({ formation, coverage, play, book = 'All', context, receivers = null }) {
  if (!play) return [];
  const rows = [];
  if (isManCall(play) && /^Man/.test(PLAYBOOKS[book]?.style || '')) rows.push({ id: 'policy:man-playbook', label: 'Man playbook',
    delta: CALL_POLICY.manPlaybook, reason: 'You picked a man playbook, so its man calls move up.' });
  // Heavy depends on what the offense shows: seven in the box against three or
  // fewer receivers, six against four or more.
  const heavy = boxCount(formation) >= (receivers === null || receivers <= 3 ? 7 : 6);
  if (isFourthAndShort(context) && play.deep > 0 && heavy) {
    rows.push({ id: 'policy:fourth-short-front', label: '4th and short: heavy front',
      delta: CALL_POLICY.fourthShortFront, reason: 'Enough front defenders are on the field to stop a one-yard run.' });
    if (/^Cover 3 Buzz/.test(coverage)) rows.push({ id: 'policy:fourth-short-buzz', label: '4th and short: Cover 3 Buzz',
      delta: CALL_POLICY.fourthShortBuzz, reason: 'The safety drops into the box while three defenders stay deep.' });
  }
  return rows;
}

// Lead bonuses pick the first call. Comparing later calls against it uses the
// matchup score without them, so leading with Buzz cannot hide the pressure call.
export const scoreWithoutLead = call => call.sc - (call.ledger || [])
  .filter(row => row.id.startsWith?.('policy:fourth-short')).reduce((sum, row) => sum + row.delta, 0);

// 3rd or 4th and 7+. A call leads only when it is on the deep-safe list. Five
// rushers with three deep may join as a change-up; Cover 0 and Cover 1 stay off.
export const leadsOnLong = name => COVERAGE_FLAGS[name]?.longOK === true;
export const isLongChangeup = (name, play) => !leadsOnLong(name) && !!play && play.rush === 5 && play.deep >= 3;
export const isLongYardageCall = (name, play) => leadsOnLong(name) || isLongChangeup(name, play);
