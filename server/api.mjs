import { randomUUID } from 'node:crypto';
import { catalog } from './catalog.mjs';
import { dailyEdition } from './edition.mjs';
import { readJson } from './http.mjs';
import { scoreEvidence } from './scoring.mjs';
import { createSampleSeed } from './sample.mjs';

const attemptLimit = 3;
const archiveLength = 10;
const validId = id => typeof id === 'string' && /^[\w-]{1,80}$/.test(id);
const error = (status, message) => Response.json({ error: message }, { status });

export function createApi({ cdnOrigin, allowSelection, gamesDir, dataset = 'live', clock = Date.now }) {
  const editions = new Map();
  const attempts = new Map();
  const reservations = new Map();
  const seed = dataset === 'sample' ? createSampleSeed(attempts, dailyEdition(clock()).id) : null;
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
      .map(({ playerId, score, displayName = 'Guest' }) => ({ playerId, score, displayName }));
  }

  function stats(editionId, playerId) {
    const results = [...attempts.values()]
      .filter(attempt => attempt.editionId === editionId && attempt.playerId === playerId)
      .map(({ status, score }) => ({ status, score: score ?? null }));
    const board = leaderboard(editionId);
    return {
      remaining: attemptLimit - results.length,
      best: board.find(row => row.playerId === playerId)?.score ?? null,
      attempts: results,
      leaderboard: board
    };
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
        seed?.current(edition);
        return Response.json({ edition, ...stats(edition.id, playerId) }, { headers: { 'Cache-Control': 'no-store' } });
      }
      if (pathname === '/api/archive') {
        const playerId = searchParams.get('playerId');
        if (playerId !== null && !validId(playerId)) return error(400, 'Invalid player ID.');
        const releases = await catalog(cdnOrigin, gamesDir);
        let day = dailyEdition(now);
        for (let index = 0; index < archiveLength; index++) {
          day = dailyEdition(day.opensAt - 1);
          if (!editions.has(day.id)) pin(day, releases);
        }
        const archived = [...editions.values()].filter(edition => edition.closesAt <= now)
          .sort((a, b) => b.opensAt - a.opensAt).slice(0, archiveLength);
        if (playerId === null) return Response.json(archived);
        return Response.json(archived.map(edition => {
          seed?.archive(edition, playerId);
          return { ...edition, best: stats(edition.id, playerId).best };
        }));
      }
      if (pathname === '/api/leaderboard') {
        const id = searchParams.get('editionId');
        const edition = await active(now);
        seed?.current(edition);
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
      const pinned = body.failDownload === true
        ? { ...release, entryUrl: `${cdnOrigin}/player/missing-scene.mjs` }
        : release;
      override = { id: `lab-${randomUUID()}`, gameId: release.gameId, releaseVersion: release.releaseVersion,
        opensAt: selectedAt, closesAt: dailyEdition(selectedAt).closesAt, release: pinned };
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
      seed?.current(edition);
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
    const expected = scoreEvidence(edition.release.rules, evidence);
    if (expected === null || score !== expected) return error(422, 'Score does not match the game evidence.');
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
