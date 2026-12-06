import { helloScene } from '../../../runtimes/ruckus/1.0.0/hello-scene.mjs';

export const releaseId = 'moon-muffin@1.0.0';

export function createScene(Phaser, bridge, rules) {
  return helloScene(Phaser, bridge, rules, {
    title: "Moon Muffin", background: '#3b4378', targetColor: 0xd4cafa, mark: '🧁'
  });
}
