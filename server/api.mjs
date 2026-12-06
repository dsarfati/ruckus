import { randomUUID } from 'node:crypto';
import { catalog } from './catalog.mjs';
import { dailyEdition } from './edition.mjs';
import { readJson } from './http.mjs';

const attemptLimit = 3;
const validId = id => typeof id === 'string' && /^[\w-]{1,80}$/.test(id);
const error = (status, message) => Response.json({ error: message }, { status });

export function createApi({ cdnOrigin, allowSelection, gamesDir, clock = Date.now }) {
  const editions = new Map();
  const attempts = new Map();
  const reservations = new Map();
  let override;

  function pin(daily, releases) {
    const release = releases.find(item => item.gameId === daily.gameId && item.releaseVersion === daily.releaseVersion);
    if (!release) throw new Error('Scheduled release is missing.');
    const edition = { ...daily, release };
    editions.set(daily.id, edition);
    return edition;
  }

  async function active(now) {
    if (override?.closesAt > now) return override;
    const daily = dailyEdition(now);
    if (!editions.has(daily.id)) {
      const releases = await catalog(cdnOrigin, gamesDir);
      if (override?.closesAt > clock()) return override;
      if (!editions.has(daily.id)) pin(daily, releases);
    }
    return editions.get(daily.id);
  }

  function leaderboard(editionId) {
    const best = new Map();
    for (const attempt of attempts.values()) {
      if (attempt.editionId !== editionId || attempt.status !== 'completed') continue;
      const previous = best.get(attempt.playerId);
      if (!previous || previous.score < attempt.score) best.set(attempt.playerId, attempt);
    }
    return [...best.values()].sort((a, b) => b.score - a.score || a.playerId.localeCompare(b.playerId))
      .map(({ playerId, score }) => ({ playerId, score }));
  }

  function stats(editionId, playerId) {
    const used = [...attempts.values()].filter(a => a.editionId === editionId && a.playerId === playerId).length;
    const board = leaderboard(editionId);
    return { remaining: attemptLimit - used, best: board.find(row => row.playerId === playerId)?.score ?? null, leaderboard: board };
  }

  return async function api(request) {
    const { pathname, searchParams } = new URL(request.url);
    const now = clock();
    if (request.method === 'GET') {
      if (pathname === '/api/catalog') return Response.json(await catalog(cdnOrigin, gamesDir));
      if (pathname === '/api/today') {
        const playerId = searchParams.get('playerId');
        if (playerId !== null && !validId(playerId)) return error(400, 'Invalid player ID.');
        const edition = await active(now);
        return Response.json({ edition, ...stats(edition.id, playerId) });
      }
      if (pathname === '/api/archive') {
        const playerId = searchParams.get('playerId');
        if (playerId !== null && !validId(playerId)) return error(400, 'Invalid player ID.');
        const releases = await catalog(cdnOrigin, gamesDir);
        let day = dailyEdition(now);
        for (let index = 0; index < 7; index++) {
          day = dailyEdition(day.opensAt - 1);
          if (!editions.has(day.id)) pin(day, releases);
        }
        const archived = [...editions.values()].filter(edition => edition.closesAt <= now)
          .sort((a, b) => b.opensAt - a.opensAt).slice(0, 14);
        return Response.json(playerId === null ? archived : archived.map(edition => ({ ...edition, best: stats(edition.id, playerId).best })));
      }
      if (pathname === '/api/leaderboard') {
        const id = searchParams.get('editionId');
        await active(now);
        return editions.has(id) ? Response.json(leaderboard(id)) : error(404, 'Edition not found.');
      }
      return error(404, 'Endpoint not found.');
    }

    if (request.method !== 'POST') return error(405, 'Method not allowed.');
    const action = pathname.match(/^\/api\/attempts\/([\w-]+)\/(complete|abort)$/);
    if (pathname === '/api/dev/select' && !allowSelection) return error(404, 'Endpoint not found.');
    if (!action && !['/api/dev/select', '/api/attempts'].includes(pathname)) return error(404, 'Endpoint not found.');
    if (!request.headers.get('content-type')?.startsWith('application/json')) return error(415, 'Use application/json.');
    let body;
    try { body = await readJson(request); } catch { return error(400, 'Invalid JSON body.'); }

    if (pathname === '/api/dev/select') {
      const releases = await catalog(cdnOrigin, gamesDir);
      const release = body.releaseId ? releases.find(item => item.releaseId === body.releaseId)
        : releases.findLast(item => item.gameId === body.gameId);
      if (!release) return error(404, 'Release not found.');
      const selectedAt = clock();
      if (override?.closesAt > selectedAt) override.closesAt = selectedAt;
      override = { id: `lab-${randomUUID()}`, gameId: release.gameId, releaseVersion: release.releaseVersion,
        opensAt: selectedAt, closesAt: dailyEdition(selectedAt).closesAt, release };
      editions.set(override.id, override);
      return Response.json(override, { status: 201 });
    }

    const { playerId, editionId, requestId } = body;
    if (!validId(playerId)) return error(400, 'Invalid player ID.');
    if (pathname === '/api/attempts') {
      if (!validId(editionId) || !validId(requestId)) return error(400, 'Invalid edition or request ID.');
      const edition = await active(now);
      const key = JSON.stringify([editionId, playerId, requestId]);
      const prior = reservations.get(key);
      if (prior) return Response.json(prior);
      if (edition.id !== editionId) return error(409, 'This edition is no longer active.');
      const { remaining } = stats(editionId, playerId);
      if (!remaining) return error(409, 'No ranked attempts left.');
      const attemptId = randomUUID();
      attempts.set(attemptId, { playerId, editionId, status: 'started' });
      const result = { attemptId, remaining: remaining - 1 };
      reservations.set(key, result);
      return Response.json(result, { status: 201 });
    }

    const [, attemptId, operation] = action;
    const attempt = attempts.get(attemptId);
    if (!attempt || attempt.playerId !== playerId) return error(404, 'Attempt not found.');
    if (operation === 'abort') {
      if (attempt.status === 'completed') return error(409, 'Attempt already completed.');
      if (!attempt.result) {
        attempt.status = 'aborted';
        attempt.result = { status: 'aborted', ...stats(attempt.editionId, playerId) };
      }
      return Response.json(attempt.result);
    }
    if (attempt.status === 'aborted') return error(409, 'Attempt already aborted.');
    const edition = editions.get(attempt.editionId);
    const { score, evidence } = body;
    const { maxHits, pointsPerHit } = edition.release.rules;
    if (!Array.isArray(evidence) || evidence.length > maxHits ||
        !evidence.every((hit, index) => hit === index + 1) || score !== evidence.length * pointsPerHit) {
      return error(422, 'Score does not match the hit evidence.');
    }
    if (attempt.status === 'completed') {
      return score === attempt.score ? Response.json(attempt.result) : error(409, 'Attempt already has a different score.');
    }
    if ((await active(clock())).id !== edition.id || edition.closesAt <= clock()) return error(409, 'This edition is no longer active.');
    // Recheck after the await so concurrent completion and abort remain mutually exclusive.
    if (attempt.status === 'aborted') return error(409, 'Attempt already aborted.');
    if (attempt.status === 'completed') {
      return score === attempt.score ? Response.json(attempt.result) : error(409, 'Attempt already has a different score.');
    }
    attempt.status = 'completed';
    attempt.score = score;
    attempt.result = { status: 'completed', score, ...stats(attempt.editionId, playerId) };
    return Response.json(attempt.result);
  };
}
