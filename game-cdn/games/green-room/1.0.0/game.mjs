import { helloScene } from '../../../runtimes/ruckus/1.0.0/hello-scene.mjs';

export const releaseId = 'green-room@1.0.0';

export function createScene(Phaser, bridge, rules) {
  return helloScene(Phaser, bridge, rules, {
    title: 'Green Room', background: '#276051', targetColor: 0x8ff3ae, mark: 'G'
  });
}
