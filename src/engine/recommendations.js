import { PLAN_SITUATIONS, balanceFoundations, foundationCandidates } from './planBalance.js';
import { normalizeSituation } from './context.js';
import { normalizeRunPass, RUN_PASS_LABELS } from '../data/runPassBias.js';
import { getGameObjective } from '../data/gameObjectives.js';
import { assessPersonnelFit } from './personnelFit.js';
import { scoreAll } from './scoring.js';
import { applyDownDistance, compareFormationPurpose } from './downDistance.js';
import { getSituationalPurpose } from './situationalPurpose.js';
import { rankCoveragesForSituation } from './coverageRank.js';
import { selectFormationCalls } from './callSelection.js';
import { buildAdjustmentPlan } from './adjustmentPlan.js';
import { evaluateCoverage } from './playMatchup.js';
import { PLAYS } from '../data/plays.js';
import { getPlayAssignmentEvidence } from '../data/playEvidence.js';
import { getPolicyBonus, isLongChangeup, isLongYardageCall, leadsOnLong } from './callPolicy.js';
import { TRAIT_LABELS } from '../data/traits.js';
import { PERSONNEL_FAMILIES } from '../data/personnel.js';
import { normalizeUserProfile, userProfileLabels } from '../data/userProfile.js';
import { buildComplementaryPlan } from './complementaryPlan.js';
import { buildPlannedCallMix } from './plannedCallMix.js';
import { splitSharedCallInstructions, MIX_ROLE_LABELS } from './sharedCallInstructions.js';

// The single entry point for live cards, details, sharing and PDF rows.
export function rankSituation({ traits = [], book = 'All', runPass = 4, familyId = null, down = 'base', distance = '', userProfile = {}, gameObjective = 'balanced' } = {}, planningOnly = false) {
  runPass = normalizeRunPass(runPass);
  const objective = getGameObjective(gameObjective);
  const normalizedUserProfile = normalizeUserProfile(userProfile);
  const purpose = getSituationalPurpose(down, distance, objective.id);
  const { context, coverageKey: sit, conceptKey: conceptSituation } = purpose;
  // Keep exact down/distance for threat scoring. The coarse coverage key is
  // still used for eligibility and user-call selection.
  const scored = applyDownDistance(scoreAll(traits, book, runPass, familyId), down, distance);
  const formations = scored.flatMap(f => {
    // There is no clock/lead objective in this first phase: do not prescribe
    // Prevent from a red-zone or two-minute label alone. It stays in Reference.
    if (f.personnel === 'Prevent') return [];
    const personnelFit = assessPersonnelFit(f.name, { familyId, traits: f.effectiveTraits, runPass, context });
    const plays = PLAYS[f.name] || [];
    const verified = f.coverages.filter(c => plays.some(p => p.n === c.name));
    const eligible = sit === '3lg'
      ? verified.filter(c => isLongYardageCall(c.name, plays.find(p => p.n === c.name)))
      : verified;
    if (!eligible.length || (sit === '3lg' && !eligible.some(c => leadsOnLong(c.name)))) return [];
    const baseline = rankCoveragesForSituation({ ...f, coverages: eligible }, sit, f.effectiveTraits);
    const rankedCoverages = baseline.map((c, index) => {
      const evidence = getPlayAssignmentEvidence(f.name, c.name, plays.find(p => p.n === c.name));
      const adjustmentPlan = buildAdjustmentPlan({ ...f, runPass, gameObjective: objective.id, recommendedCoverage: c.name, rankedCoverages: [c] }, f.effectiveTraits, { down, distance });
      const evaluated = evaluateCoverage(c, plays.find(p => p.n === c.name), f.effectiveTraits, f.sc, evidence, sit, objective.id, runPass, adjustmentPlan, conceptSituation);
      if (!evaluated) return null;
      const fitted = Math.max(0, evaluated.sc + personnelFit.delta);
      const play = plays.find(p => p.n === c.name);
      let sc = fitted;
      const policy = (evidence ? getPolicyBonus({ formation: f.name, coverage: c.name, play, book, context, receivers: personnelFit.receivers }) : []).map(row => {
        const next = Math.min(evaluated.matchup?.scoreCap ?? 100, sc + row.delta), delta = Math.max(0, next - sc);
        sc += delta;
        return { ...row, delta };
      });
      return { ...evaluated, sc, personnelFit, baselineOrder: index,
        ...(sit === '3lg' && isLongChangeup(c.name, play) ? { changeupOnly: true } : {}), ledger: [...evaluated.ledger,
        { id: 'personnel:fit', label: 'Personnel matchup', delta: fitted - evaluated.sc, reason: personnelFit.reason }, ...policy] };
    }).filter(c => c && c.sc > 0).sort((a, b) => b.sc - a.sc || a.baselineOrder - b.baselineOrder);
    if (!rankedCoverages.length) return [];
    const selection = selectFormationCalls(rankedCoverages, f.effectiveTraits, sit, normalizedUserProfile);
    if (!selection) return [];
    const { best, callOptions, playerCall } = selection;
    const playerRole = playerCall?.optionRoles?.find(role => role.id !== 'overall') || playerCall?.optionRoles?.[0];
    return [{ ...f, runPass, gameObjective: objective.id, formationScore: f.sc, sc: best.sc, ledger: [...f.ledger, ...best.ledger],
      personalizedCall: { ...playerCall, ledger: [...f.ledger, ...playerCall.ledger] },
      matchup: best.matchup, rankedCoverages, callOptions, recommendedCoverage: best.name,
      personalizedCoverage: playerCall.name,
      personalizedRole: playerRole?.label || 'BEST OVERALL',
      personalizedReason: playerCall?.playerChoiceReason || '',
      personalizedFit: playerCall?.personalFit || null,
      inventoryOmissions: f.coverages.length - verified.length }];
  });
  formations.sort((a, b) => b.sc - a.sc || compareFormationPurpose(a, b, context) || a.name.localeCompare(b.name));
  if (planningOnly) return { formations, context, purpose, gameObjective: objective, runPass };
  const planningContext = { traits, situation: sit, gameObjective: objective.id, purpose };
  const candidates = formations.flatMap(f => f.rankedCoverages.map(call => ({ formation: f.name, personnel: f.personnel, priority: f.priority, call })));
  for (const f of formations) {
    const primary = { formation: f.name, personnel: f.personnel, priority: f.priority, call: f.personalizedCall };
    f.callPlan = buildComplementaryPlan(candidates.filter(c => c.formation === f.name), primary, planningContext);
  }
  const first = formations[0];
  const callPlan = buildComplementaryPlan(candidates, first ? { formation: first.name, personnel: first.personnel, priority: first.priority, call: first.personalizedCall } : null, planningContext);
  const result = { context, purpose, gameObjective: objective, familyId, familyLabel: PERSONNEL_FAMILIES[familyId]?.label || 'All scouted looks', book, runPass,
    userProfile: normalizedUserProfile, userProfileLabels: userProfileLabels(normalizedUserProfile), formations, callPlan };
  return { ...result, plannedMix: buildPlannedCallMix(result, traits) };
}

// Cache only the small selected schedule, not mutable recommendation objects.
// All consumers use the same input key; PDF generation and live navigation
// cannot influence each other's results by call order.
const planCache = new Map();
export function recommend(input = {}) {
  const result = rankSituation(input);
  if (!result.context.down || !result.context.distance || !result.formations.length) return result;
  const base = { traits: [...new Set(input.traits || [])].sort(), book: result.book,
    runPass: result.runPass, familyId: result.familyId, userProfile: result.userProfile,
    gameObjective: result.gameObjective.id };
  const eligible = foundationCandidates(result, base.traits);
  if (eligible.length <= 1) return result;
  const key = JSON.stringify(base);
  let schedule = planCache.get(key);
  if (!schedule) {
    const rows = PLAN_SITUATIONS.map(([down, distance]) => rankSituation({ ...base, down, distance }, true));
    schedule = balanceFoundations(rows, base.traits);
    planCache.set(key, schedule);
    if (planCache.size > 8) planCache.delete(planCache.keys().next().value);
  }
  const index = PLAN_SITUATIONS.findIndex(([down, distance]) => normalizeSituation(down, distance).key === result.context.key);
  const selected = schedule[index];
  const candidate = selected && eligible.find(c => c.formation === selected.formation && c.call.name === selected.call);
  if (!candidate || candidate.formation === result.formations[0].name) return result;
  const chosen = result.formations.find(f => f.name === candidate.formation);
  // Keep the planned foundation first; preserve every numerical fit score and
  // each formation's personalized choice. Remaining formations retain fit order.
  const formations = [chosen, ...result.formations.filter(f => f !== chosen)];
  const candidates = formations.flatMap(f => f.rankedCoverages.map(call => ({ formation: f.name, personnel: f.personnel, priority: f.priority, call })));
  const callPlan = buildComplementaryPlan(candidates,
    { formation: chosen.name, personnel: chosen.personnel, priority: chosen.priority, call: chosen.personalizedCall },
    { traits: base.traits, situation: result.purpose.coverageKey, gameObjective: result.gameObjective.id, purpose: result.purpose });
  const reason = `Planned variation: selected within ${candidate.loss} fit points of the isolated best to reduce repeated answers across the situational plan. This is not a fixed play sequence.`;
  const planned = { ...result, formations, callPlan,
    planningSelection: { isolatedBest: result.callPlan.primary, fitLoss: candidate.loss, reason } };
  const plannedMix = buildPlannedCallMix(planned, base.traits);
  if (plannedMix.calls[0]) plannedMix.calls[0].useWhen += ' ' + reason;
  return { ...planned, plannedMix };
}

export function buildRecommendationShareText(result, traits = []) {
  const lines = ['CFB 27 — DEFENSIVE GAME PLAN', `${result.familyLabel} · ${result.context.label} · ${result.book}`, ''];
  lines.push(`Opponent tendency: ${RUN_PASS_LABELS[normalizeRunPass(result.runPass)]}`, '');
  if (result.gameObjective?.id !== 'balanced') lines.push(`Game objective: ${result.gameObjective.label}`, '');
  if (result.purpose) lines.push(`Purpose: ${result.purpose.label}`, result.purpose.target || '', result.purpose.text, '');
  if (traits.length) lines.push('Scouted: ' + traits.map(t => TRAIT_LABELS[t] || t).join(', '), '');
  if (result.plannedMix?.calls?.length) {
    const { shared, calls } = splitSharedCallInstructions(result.plannedMix.calls);
    lines.push('PLANNED CALL MIX — not a fixed sequence');
    for (const entry of calls) {
      lines.push(`${MIX_ROLE_LABELS[entry.role].toUpperCase()}: ${entry.formation} · ${entry.call} — ${entry.sc}/100`, entry.useWhen);
      if (entry.opponentRead) lines.push(`Possible offensive response (anticipated, not observed): ${entry.opponentRead}`);
      if (entry.localSetup.length) lines.push(`Additional setup: ${entry.localSetup.join(' · ')}`);
      if (entry.localUserJob) lines.push(`Your job: ${entry.localUserJob}`);
      if (entry.localWatchFor) lines.push(`Watch for: ${entry.localWatchFor}`);
      for (const tradeoff of entry.tradeoffs) lines.push(`What you give up: ${tradeoff.threat} — ${tradeoff.watchFor}`);
      lines.push(entry.setupWarning);
    }
    if (shared.setup.length || shared.userJob || shared.watchFor) {
      lines.push('APPLIES TO ALL CALLS IN THIS SITUATION');
      if (shared.setup.length) lines.push(`Setup: ${shared.setup.join(' · ')}`);
      if (shared.userJob) lines.push(`Your job: ${shared.userJob}`);
      if (shared.watchFor) lines.push(`Watch for: ${shared.watchFor}`);
    }
    lines.push(...result.plannedMix.notes, '');
  } else if (result.callPlan?.primary) {
    lines.push('COORDINATED CALL PLAN');
    for (const role of ['primary', 'changeup', 'pressure']) {
      const entry = result.callPlan[role];
      if (!entry) continue;
      lines.push(`${role.toUpperCase()}: ${entry.formation} · ${entry.call} — ${entry.sc}/100`, entry.useWhen,
        `Watch for: ${entry.watchFor}`, `Your job: ${entry.userJob}`);
      if (entry.quickSetup) lines.push(`Setup: ${entry.quickSetup}`);
      if (entry.formationChange) lines.push('Change formations between snaps; confirm your personnel and available audibles.');
    }
    lines.push(...result.callPlan.notes, '');
  }
  for (const [i, f] of result.formations.slice(0, 4).entries()) {
    const call = f.personalizedCall;
    lines.push(`#${i + 1} ${f.name} — fit ${call.sc}/100`, `Best for you: ${f.personalizedCoverage}`);
    if (f.personalizedCoverage !== f.recommendedCoverage) lines.push(`Best overall: ${f.recommendedCoverage}`);
    lines.push(`Stock call assignments: ${call.matchup.structure}`);
    const setup = call.adjustmentPlan?.settings || [];
    if (setup.length) lines.push('Quick setup: ' + setup.map(item => `${item.setting}: ${item.value}`).join(' · '));
    if (call.matchup.status === 'verified') lines.push(`Main concern: ${call.matchup.concept?.mainConcession || call.matchup.weaknesses[0] || 'Read your assignment before chasing the ball.'}`);
    lines.push(`Not assessed: ${call.matchup.unknowns.join(' ')}`);
    if (call.matchup.concept) lines.push(`Threat assessment: ${call.matchup.concept.utility}/100 (${call.matchup.concept.confidence.toLowerCase()} confidence)`,
      `Main concern on this down: ${call.matchup.concept.priorityRisk.label} — ${call.matchup.concept.mainConcession}`);
    lines.push(...call.ledger.filter(x => x.delta !== 0).map(x => `  ${x.label}: ${x.delta > 0 ? '+' : ''}${x.delta}`), '');
  }
  lines.push('Fit scores are heuristic rankings, not success probabilities.', 'Generated by Scheme Builders');
  return lines.join('\n');
}
