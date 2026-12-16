import { replayPuck, rounds } from '../game-cdn/games/puddle-puck/2.0.0/assets/rules.mjs';

export function releaseRules({ scoring = 'tap', pointsPerHit }) {
  if (scoring === 'puck-lanes') return { kind: 'puck-lanes', shots: rounds.length };
  if (scoring === 'tap' && Number.isSafeInteger(pointsPerHit) && pointsPerHit >= 1 && pointsPerHit <= 1000) {
    return { kind: 'tap', pointsPerHit, maxHits: 5 };
  }
  return null;
}

export function scoreEvidence(rules, evidence) {
  if (rules.kind === 'puck-lanes') return replayPuck(evidence);
  if (!Array.isArray(evidence) || evidence.length > rules.maxHits ||
      !Array.from(evidence).every((hit, index) => hit === index + 1)) return null;
  return evidence.length * rules.pointsPerHit;
}

export function exampleEvidence(rules, level) {
  if (rules.kind === 'tap') return Array.from({ length: level }, (_, index) => index + 1);
  const goals = Math.round(level * rounds.length / 5);
  return rounds.map(({ goal, drift }, index) => index < goals ? goal - drift : drift > 0 ? 2 : 0);
}
