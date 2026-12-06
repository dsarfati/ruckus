import { helloScene } from '../../../runtimes/ruckus/1.0.0/hello-scene.mjs';

export const releaseId = 'red-room@1.0.0';

export function createScene(Phaser, bridge, rules) {
  return helloScene(Phaser, bridge, rules, {
    title: 'Red Room', background: '#862c44', targetColor: 0xff8790, mark: 'R'
  });
}
