import {randomUUID} from 'node:crypto';

export const catalog = ['red', 'blue', 'green'].map((id, index) => ({
  id,
  title: id[0].toUpperCase() + id.slice(1) + ' Room',
  version: '1.0.0',
  points: [100, 150, 200][index],
  scene: 'http://127.0.0.1:4175/games/' + id + '/1.0.0/game.mjs',
  phaser: 'http://127.0.0.1:4175/runtimes/phaser/3.90.0/phaser.min.js',
}));

const pacific = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Los_Angeles',
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', hourCycle: 'h23',
});

// The first valid local hour after 02:00 is 03:00 on spring-forward day.
export function editionDate(now = new Date()) {
  const {year, month, day, hour} = Object.fromEntries(
    pacific.formatToParts(now).map(({type, value}) => [type, value]),
  );
  const date = new Date(year + '-' + month + '-' + day + 'T00:00:00Z');
  if (Number(hour) < 2) date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

const shortString = value => typeof value === 'string' && value.length > 0 && value.length <= 100;

export function createLab({clock = () => new Date()} = {}) {
  let selected;
  let generation = 0;
  const attempts = new Map();
  const previousEditions = new Map();

  function today() {
    const date = editionDate(clock());
    const dayIndex = Math.floor(Date.parse(date) / 86400000);
    const release = selected?.date === date ? selected.release : catalog[(dayIndex % catalog.length + catalog.length) % catalog.length];
    return {id: date + '-' + (selected?.date === date ? generation : 0), release};
  }

  function remaining(editionId, guest) {
    return 3 - [...attempts.values()].filter(attempt => attempt.editionId === editionId && attempt.guest === guest).length;
  }

  function ownedAttempt(id, guest) {
    const attempt = attempts.get(id);
    if (!attempt || attempt.guest !== guest) throw Error('Attempt not found');
    return attempt;
  }

  return {
    catalog, today, remaining,
    archive() { return [...previousEditions.values()].reverse(); },
    select(id) {
      const release = catalog.find(entry => entry.id === id);
      if (!release) throw Error('Unknown game');
      const previous = today();
      previousEditions.set(previous.id, previous);
      selected = {release, date: editionDate(clock())};
      generation++;
      return today();
    },
    reserve({editionId, guest, key}) {
      if (!shortString(guest) || !shortString(key)) throw Error('Invalid identity or key');
      const prior = [...attempts.values()].find(attempt => attempt.guest === guest && attempt.key === key);
      if (prior) {
        if (prior.editionId !== editionId) throw Error('Idempotency key conflict');
        return prior;
      }
      const edition = today();
      if (editionId !== edition.id) throw Error('Edition is not current');
      if (remaining(editionId, guest) < 1) throw Error('No attempts remaining');
      const attempt = {id: randomUUID(), editionId, guest, key, points: edition.release.points, status: 'reserved'};
      attempts.set(attempt.id, attempt);
      return attempt;
    },
    complete(id, {guest, score, evidence}) {
      const attempt = ownedAttempt(id, guest);
      const hits = evidence?.hits;
      if (!Number.isInteger(hits) || hits < 0 || hits > 5 || Object.keys(evidence).length !== 1 ||
          !Number.isInteger(score) || score !== hits * attempt.points) {
        throw Error('Invalid score or evidence');
      }
      if (attempt.status === 'completed') {
        if (attempt.score !== score) throw Error('Completion conflict');
        return attempt;
      }
      if (attempt.status !== 'reserved') throw Error('Attempt closed');
      Object.assign(attempt, {status: 'completed', score, hits});
      return attempt;
    },
    abort(id, guest) {
      const attempt = ownedAttempt(id, guest);
      if (attempt.status === 'reserved') attempt.status = 'aborted';
      return attempt;
    },
    leaderboard(editionId) {
      const best = new Map();
      for (const attempt of attempts.values()) {
        if (attempt.editionId === editionId && attempt.status === 'completed') {
          best.set(attempt.guest, Math.max(best.get(attempt.guest) ?? 0, attempt.score));
        }
      }
      return [...best].map(([guest, score]) => ({guest, score}))
        .sort((a,b) => b.score - a.score || a.guest.localeCompare(b.guest));
    },
  };
}
