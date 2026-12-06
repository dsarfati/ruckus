import {EventEmitter} from 'node:events';
import test from 'node:test';
import assert from 'node:assert/strict';
import {helloScene} from '../cdn/runtimes/ruckus/1.0.0/hello-scene.mjs';

for (const [name, taps, finishEarly] of [['finishes on the fifth hit', 5, false], ['can finish early', 2, true]]) {
  test('scene ' + name, () => {
    const interactive = () => Object.assign(new EventEmitter(), {setInteractive() {return this;}, setText() {}});
    const target = interactive();
    const finish = interactive();
    const outcomes = [];
    const Scene = helloScene({Scene: class {}}, {title:'Test', points:150},
      (score, hits) => outcomes.push([score,hits]), () => outcomes.push('ready'));
    const scene = new Scene();
    scene.add = {circle:() => target, text:(_x, y) => y === 330 ? finish : interactive()};
    scene.input = {keyboard:new EventEmitter()};
    scene.game = {events:new EventEmitter()};
    scene.create();
    target.emit('pointerdown');
    finish.emit('pointerdown');
    assert.deepEqual(outcomes, ['ready']);
    scene.game.events.emit('ruckus-start');
    for (let i = 0; i < taps; i++) target.emit('pointerdown');
    if (finishEarly) finish.emit('pointerdown');
    target.emit('pointerdown');
    finish.emit('pointerdown');
    assert.deepEqual(outcomes, ['ready', [taps * 150, taps]]);
  });
}
