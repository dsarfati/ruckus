import { helloScene } from '../../../runtimes/ruckus/1.0.0/hello-scene.mjs';

export const releaseId = 'blue-room@1.0.0';

export function createScene(Phaser, bridge, rules) {
  return helloScene(Phaser, bridge, rules, {
    title: 'Blue Room', background: '#244c94', targetColor: 0x8dc7ff, mark: 'B'
  });
}
