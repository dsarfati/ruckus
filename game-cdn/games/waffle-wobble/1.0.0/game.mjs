import { helloScene } from '../../../runtimes/ruckus/1.0.0/hello-scene.mjs';

export const releaseId = 'waffle-wobble@1.0.0';

export function createScene(Phaser, bridge, rules) {
  return helloScene(Phaser, bridge, rules, {
    title: "Waffle Wobble", background: '#77452c', targetColor: 0xffd679, mark: '🧇'
  });
}
