import { helloScene } from '../../../runtimes/ruckus/1.0.0/hello-scene.mjs';

export const releaseId = 'gold-room@1.0.0';

export function createScene(Phaser, bridge, rules) {
  return helloScene(Phaser, bridge, rules, {
    title: 'Gold Room', background: '#795226', targetColor: 0xffdb70, mark: 'G'
  });
}
