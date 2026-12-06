export const rounds = Object.freeze([
  { goal: 1, drift: 1 }, { goal: 1, drift: -1 }, { goal: 2, drift: 1 },
  { goal: 0, drift: -1 }, { goal: 0, drift: -1 }, { goal: 2, drift: 1 }
].map(Object.freeze));

export const isLane = lane => Number.isInteger(lane) && lane >= 0 && lane <= 2;

export function resolveShot(round, lane) {
  const { goal, drift } = rounds[round];
  const landing = lane + drift;
  const distance = Math.abs(landing - goal);
  return { landing, score: !isLane(landing) ? 0 : distance === 0 ? 180 : distance === 1 ? 60 : 0 };
}

export function replayPuck(evidence) {
  if (!Array.isArray(evidence) || evidence.length !== rounds.length ||
      !Array.from(evidence).every(isLane)) return null;
  return evidence.reduce((score, lane, round) => score + resolveShot(round, lane).score, 0);
}
