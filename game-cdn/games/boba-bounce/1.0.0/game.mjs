import { helloScene } from '../../../runtimes/ruckus/1.0.0/hello-scene.mjs';

export const releaseId = 'boba-bounce@1.0.0';

export function createScene(Phaser, bridge, rules) {
  return helloScene(Phaser, bridge, rules, {
    title: "Boba Bounce", background: '#613d5b', targetColor: 0xffdbb7, mark: '🧋'
  });
}
