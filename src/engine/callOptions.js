import { assessPersonalChoice, assessCallRisk, hasVerifiedQbControl, selectOverallCall } from './personalizationSafety.js';
import { COVERAGE_FLAGS } from '../data/coverageFlags.js';
import { getCoverageRunSupport, getRunDirections } from './coverageRunSupport.js';
import { normalizeUserProfile } from '../data/userProfile.js';
import { getPressureProfile } from './pressureProfile.js';

const QUICK_TRAITS = new Set(['rpo', 'quick_game', 'west_coast', 'screens', 'flat_attack', 'slant_heavy', 'qb_checkdown']);
const MOBILE_TRAITS = new Set(['option_run', 'mobile_qb', 'dual_threat', 'qb_scramble']);

const hasAny = (traits, set) => traits.some(trait => set.has(trait));

export const PERSONAL_CALL_WEIGHTS = Object.freeze({
  position: Object.freeze({
  middle: { mobile: 7, run: 3, quick: 1 },
  safety: { safe: 7, overall: 1 },
  slot: { quick: 7, pressure: 1 },
  line: { pressure: 7, run: 2 },
  }),
  style: Object.freeze({
  balanced: { overall: 5 },
  safe: { safe: 9 },
  pressure: { pressure: 9 },
  }),
  situation: Object.freeze({
    '3lg': { safe: 10 },
    // Small nudge only. At 10 and 6 this overrode the matchup and put four-deep
    // calls first on 4th and 1.
    '3sh': { run: 1, quick: 1 },
    '3md': { quick: 6, overall: 3 },
  }),
});

function personalFit(option, profile, situation, order) {
  const roles = option.optionRoles.map(role => role.id);
  const styleFit = Math.max(0, ...roles.map(role => PERSONAL_CALL_WEIGHTS.style[profile.callStyle]?.[role] || 0));
  const positionFit = Math.max(0, ...roles.map(role => PERSONAL_CALL_WEIGHTS.position[profile.position]?.[role] || 0));
  const situationFit = Math.max(0, ...roles.map(role => PERSONAL_CALL_WEIGHTS.situation[situation]?.[role] || 0));
  return { option, order, styleFit, positionFit, situationFit, total: styleFit + positionFit + situationFit };
}

function personalReason(fit, profile, situation) {
  const roles = fit.option.optionRoles.map(role => role.id);
  const positionReason = {
    middle: roles.includes('mobile')
      ? 'It gives your Linebacker preference the menu’s best answer for quarterback movement.'
      : roles.includes('run')
        ? 'It fits your Linebacker preference by prioritizing the scouted run threat.'
        : '',
    safety: roles.includes('safe') ? 'It fits your Safety preference by keeping more help against the deep pass.' : '',
    slot: roles.includes('quick') ? 'It fits your Slot / Corner preference by prioritizing the quick-throw threat.' : '',
    line: roles.includes('pressure')
      ? 'It fits your Defensive Line preference by choosing the available call designed to hurry the quarterback.'
      : roles.includes('run')
        ? 'It fits your Defensive Line preference by prioritizing the scouted run threat.'
        : '',
  }[profile.position];
  const styleReason = profile.callStyle === 'safe' && roles.includes('safe')
    ? 'It also matches your Protect Explosives style.'
    : profile.callStyle === 'pressure' && roles.includes('pressure')
      ? 'It also matches your Create Pressure style.'
      : profile.callStyle === 'balanced' && roles.includes('overall')
        ? 'It is still the strongest all-around matchup.'
        : '';
  const situationReason = fit.situationFit > 0 && situation === '3md'
    ? 'The medium-yardage priority is contesting the catch near the line to gain.'
    : fit.situationFit > 0 && roles.includes('safe')
    ? 'The long-yardage priority is protecting the sticks and preventing the explosive pass.'
    : fit.situationFit > 0 && roles.includes('run')
      ? 'The short-yardage priority is fitting the run first.'
      : fit.situationFit > 0 && roles.includes('quick')
        ? 'The short-yardage priority includes the quick throw and RPO answer.'
        : '';
  const reasons = [positionReason, styleReason, situationReason].filter(Boolean);
  if (reasons.length) return reasons.join(' ');
  return 'A stronger alternative for your saved preferences is not supported in this formation, so stay with Best Overall.';
}

export function isPressureOption(call = {}) {
  return getPressureProfile(call)?.extraRush === true;
}

function addRole(options, call, role) {
  if (!call) return;
  let option = options.find(item => item.name === call.name);
  if (!option) {
    option = { ...call, optionRoles: [] };
    options.push(option);
  }
  if (!option.optionRoles.some(item => item.id === role.id)) option.optionRoles.push(role);
}

function bestRunFit(calls, traits) {
  const { inside, outside } = getRunDirections(traits);
  if (!inside && !outside) return null;

  return calls
    .map((call, order) => {
      const support = getCoverageRunSupport(call.name);
      const values = [inside ? support.fitIn : null, outside ? support.fitOut : null]
        .filter(value => value !== null);
      return { call, order, weakest: Math.min(...values), total: values.reduce((sum, value) => sum + value, 0) };
    })
    .filter(item => item.total > 0)
    // With two observed run directions, cover the weaker one before adding
    // support totals. Two inside fits cannot stand in for an outside fit.
    .sort((a, b) => b.weakest - a.weakest || b.total - a.total || a.order - b.order)[0]?.call || null;
}

// Every suggested role passes the same objective/deep-help checks as the
// overall call. Pressure additionally requires verified exact assignments.
export function buildCallOptions(rankedCalls = [], traits = [], situation = 'base', limit = 4, userProfile = {}) {
  if (!rankedCalls.length) return [];
  const overall = selectOverallCall(rankedCalls, traits, situation);
  if (!overall) return [];
  const eligibleCalls = rankedCalls.filter(call => assessCallRisk(call, traits, situation).eligible);
  const options = [];

  addRole(options, overall, {
    id: 'overall',
    label: 'BEST OVERALL',
    reason: 'Best current fit in this formation for the scout and game situation.',
  });

  const deepHelp = eligibleCalls.find(call => COVERAGE_FLAGS[call.name]?.longOK && !isPressureOption(call)
    && (call.matchup?.status !== 'verified' || call.matchup.facts?.deep > 0));
  addRole(options, deepHelp, {
    id: 'safe',
    label: situation === '3lg' ? 'PROTECT THE STICKS' : 'DEEP HELP',
    reason: situation === '3lg'
      ? 'Keep help over the top, defend the line to gain, and make the offense complete the checkdown.'
      : 'Use it when preventing the explosive pass matters more than squeezing the short throw.',
  });

  const pressure = eligibleCalls.find(isPressureOption);
  const pressureProfile = getPressureProfile(pressure);
  addRole(options, pressure, {
    id: 'pressure',
    label: pressureProfile?.label,
    reason: pressureProfile?.reason,
  });

  if (hasAny(traits, MOBILE_TRAITS)) {
    const mobile = eligibleCalls.find(hasVerifiedQbControl);
    addRole(options, mobile, {
      id: 'mobile',
      label: 'QB CONTROL',
      reason: mobile?.matchup?.facts?.spy > 0
        ? 'A defender is assigned to track the QB. Keep your coverage job covered rather than sending a second defender after him.'
        : 'The call includes edge contain. Watch for an inside escape; contain does not cover every option read.',
    });
  }

  const runFit = bestRunFit(eligibleCalls, traits);
  if (runFit) {
    const { inside, outside } = getRunDirections(traits);
    const support = getCoverageRunSupport(runFit.name);
    const helpsInside = inside && support.fitIn > 0;
    const helpsOutside = outside && support.fitOut > 0;
    const direction = helpsInside && helpsOutside ? 'inside and outside runs' : helpsInside ? 'inside runs' : 'outside runs';
    const uncovered = inside && !helpsInside ? 'Inside runs still depend on your front and linebackers.'
      : outside && !helpsOutside ? 'Outside runs still depend on your front and overhang defenders.' : '';
    const help = [helpsInside ? support.inside : '', helpsOutside ? support.outside : '', uncovered]
      .filter(Boolean).join(' ');
    addRole(options, runFit, {
      id: 'run',
      label: 'RUN-FIT ANSWER',
      reason: `Use it against ${direction}. ${help}`,
    });
  }

  if (hasAny(traits, QUICK_TRAITS) || situation === '3md') {
    const quick = eligibleCalls.find(call => /vs quick game|hard flat/i.test(`${call.tag || ''} ${call.name || ''}`));
    addRole(options, quick, {
      id: 'quick',
      label: situation === '3md' ? 'CONTEST THE STICKS' : 'QUICK-THROW ANSWER',
      reason: situation === '3md'
        ? 'Contest the short completion that can reach the line to gain; keep help for deeper breaks.'
        : 'Use it when bubbles, quick outs, hitches, or slants are keeping the offense on schedule.',
    });
  }

  const profile = normalizeUserProfile(userProfile);
  const fitted = options.map((option, order) => personalFit(option, profile, situation, order));
  const ordered = fitted.sort((a, b) => b.total - a.total || a.order - b.order);
  const safetyFor = fit => assessPersonalChoice(fit.option, overall, traits, situation);
  const playerFit = ordered.find(fit => safetyFor(fit).eligible);
  const guardReason = !safetyFor(ordered[0]).eligible ? safetyFor(ordered[0]).reason : '';
  const maxVisible = Math.max(playerFit && playerFit.option.name !== overall.name ? 2 : 1, limit);
  const visible = options.slice(0, maxVisible);
  if (playerFit && !visible.some(option => option.name === playerFit.option.name)) {
    visible.splice(visible.length - 1, 1, playerFit.option);
  }

  return visible.map(option => ({
    ...option,
    isPlayerChoice: option.name === playerFit?.option.name,
    playerChoiceReason: option.name === playerFit?.option.name ? (guardReason || personalReason(playerFit, profile, situation)) : '',
    personalFit: option.name === playerFit?.option.name ? {
      style: playerFit.styleFit,
      userPosition: playerFit.positionFit,
      situation: playerFit.situationFit,
      total: playerFit.total,
      basis: 'Authored preference weights; not a gameplay success probability.',
    } : null,
  }));
}
