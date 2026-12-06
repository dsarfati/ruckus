import test from 'node:test';
import assert from 'node:assert/strict';
import {createLab, editionDate} from '../core.mjs';

test('catalog exposes three independently pinned scenes and a single pinned runtime', () => {
  const {catalog} = createLab();
  assert.deepEqual(catalog.map(game => game.title), ['Red Room', 'Blue Room', 'Green Room']);
  assert.equal(new Set(catalog.map(game => game.scene)).size, 3);
  assert.equal(new Set(catalog.map(game => game.phaser)).size, 1);
});

test('selection changes the release and creates a fresh edition', () => {
  const lab = createLab();
  const first = lab.today().id;
  const second = lab.select('blue');
  assert.notEqual(second.id, first);
  assert.equal(lab.today().release.id, 'blue');
  assert.equal(lab.archive()[0].id, first);
  assert.throws(() => lab.reserve({editionId:first, guest:'a', key:'stale'}), /current/);
  assert.throws(() => lab.select('unknown'), /Unknown/);
});

test('slots count aborted runs, reservation retries do not count twice, and best score wins', () => {
  const lab = createLab();
  const {id:editionId} = lab.select('red');
  const guest = 'guest';
  const reserve = key => lab.reserve({editionId, guest, key});
  const first = reserve('a');
  const result = lab.complete(first.id, {guest, score:300, evidence:{hits:3}});
  assert.equal(lab.complete(first.id, {guest, score:300, evidence:{hits:3}}), result);
  assert.equal(reserve('a').id, first.id);
  assert.throws(() => lab.complete(first.id, {guest, score:100, evidence:{hits:1}}), /conflict/);
  lab.complete(reserve('b').id, {guest, score:100, evidence:{hits:1}});
  const third = reserve('c');
  lab.abort(third.id, guest);
  lab.abort(third.id, guest);
  assert.equal(lab.remaining(editionId, guest), 0);
  assert.throws(() => reserve('d'), /remaining/);
  assert.throws(() => lab.complete(third.id, {guest, score:100, evidence:{hits:1}}), /closed/);
  assert.deepEqual(lab.leaderboard(editionId), [{guest, score:300}]);
  assert.equal(lab.remaining(editionId, 'other'), 3);
});

test('invalid, oversized, and unowned completions leave the slot unscored', () => {
  const lab = createLab();
  const {id:editionId} = lab.select('green');
  const {id} = lab.reserve({editionId, guest:'a', key:'1'});
  for (const [score, evidence] of [[100, {hits:1}], [1200, {hits:6}], [200, {hits:1, extra:'x'}], [0, null]]) {
    assert.throws(() => lab.complete(id, {guest:'a', score, evidence}), /Invalid/);
  }
  assert.throws(() => lab.complete(id, {guest:'b', score:200, evidence:{hits:1}}), /not found/);
  assert.deepEqual(lab.leaderboard(editionId), []);
  assert.equal(lab.complete(id, {guest:'a', score:200, evidence:{hits:1}}).score, 200);
});

test('daily reset follows 2 a.m. Pacific in winter, summer, and both DST transitions', () => {
  for (const [before, after, day] of [
    ['2026-01-05T09:59:59Z','2026-01-05T10:00:00Z','05'],
    ['2026-07-05T08:59:59Z','2026-07-05T09:00:00Z','05'],
    ['2026-03-08T09:59:59Z','2026-03-08T10:00:00Z','08'],
    ['2026-11-01T09:59:59Z','2026-11-01T10:00:00Z','01'],
  ]) {
    assert.notEqual(editionDate(new Date(before)), editionDate(new Date(after)));
    assert.equal(editionDate(new Date(after)), after.slice(0,8) + day);
  }
  let time = new Date('2026-03-08T09:59:59Z');
  const lab = createLab({clock: () => time});
  const editionId = lab.select('red').id;
  lab.reserve({editionId, guest:'a', key:'prior'});
  time = new Date('2026-03-08T10:00:00Z');
  assert.notEqual(lab.today().id, editionId);
  assert.equal(lab.remaining(lab.today().id, 'a'), 3);
});
