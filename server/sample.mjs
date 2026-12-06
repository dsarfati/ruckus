import { exampleEvidence, scoreEvidence } from './scoring.mjs';

const pastHits = [5, null, 3, 0, 4, null, 2, 5, null, 4];
const players = [
  ['Snack Wizard', 5], ['Pocket Goose', 5], ['Toast Ghost', 4],
  ['Moss Boss', 3], ['Beans on Skates', 2], ['Tiny Comet', 1]
];
const dayMs = 86_400_000;

export function createSampleSeed(attempts, anchorDate) {
  const seededBoards = new Set();

  function add(edition, playerId, hits, displayName) {
    const key = `sample:${edition.id}:${playerId}`;
    if (attempts.has(key)) return;
    attempts.set(key, {
      editionId: edition.id, playerId, displayName, status: 'completed',
      score: scoreEvidence(edition.release.rules, exampleEvidence(edition.release.rules, hits))
    });
  }

  return {
    current(edition) {
      if (!seededBoards.has(edition.id)) {
        players.forEach(([name, hits], index) => add(edition, `sample/${index}`, hits, name));
        seededBoards.add(edition.id);
      }
    },
    archive(edition, playerId) {
      const daysAgo = (Date.parse(anchorDate) - Date.parse(edition.id)) / dayMs;
      const hits = pastHits[daysAgo - 1];
      if (typeof hits === 'number') add(edition, playerId, hits);
    }
  };
}
