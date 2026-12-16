import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import test from 'node:test';
import { createScene } from '../game-cdn/games/puddle-puck/2.0.0/game.mjs';
import { replayPuck } from '../game-cdn/games/puddle-puck/2.0.0/assets/rules.mjs';

test('the Phaser scene accepts one shot per turn and completes once after six rounds', () => {
  const pads = [];
  const pending = [];
  const events = [];
  function object() {
    const node = new EventEmitter();
    for (const method of ['setStrokeStyle', 'setOrigin', 'setX', 'setText', 'setPosition',
      'setInteractive', 'disableInteractive']) node[method] = () => node;
    return node;
  }
  class Scene {
    cameras = { main: { setBackgroundColor() {} } };
    add = {
      text: object, circle: object,
      rectangle(x, y) {
        const node = object();
        if (y === 235) pads.push(node);
        return node;
      }
    };
    input = { keyboard: new EventEmitter() };
    tweens = { add: ({ onComplete }) => pending.push(onComplete) };
    time = { delayedCall: (_ms, callback) => pending.push(callback) };
  }
  const complete = [];
  const bridge = {
    ready() { events.push('ready'); },
    status(text) { events.push(text); },
    complete(score, evidence) { complete.push({ score, evidence }); }
  };
  const scene = createScene({ Scene }, bridge);
  scene.create();
  pads[0].emit('pointerdown');
  assert.deepEqual(events, ['ready']);
  assert.deepEqual(pending, []);
  assert.equal(scene.finishRun, undefined);

  scene.startRun();
  const shots = [0, 1, 2, 2, 0, 1];
  for (const [index, lane] of shots.entries()) {
    if (index === 1) scene.input.keyboard.emit('keydown-TWO', { repeat: false });
    else pads[lane].emit('pointerdown');
    pads[(lane + 1) % 3].emit('pointerdown');
    while (pending.length) pending.shift()();
    assert.equal(complete.length, index === 5 ? 1 : 0);
  }
  pads[0].emit('pointerdown');
  assert.deepEqual(complete, [{ score: 480, evidence: shots }]);
  assert.equal(replayPuck(shots), 480);
});
