import { helloScene } from '../../../runtimes/ruckus/1.0.0/hello-scene.mjs';

export const releaseId = 'toad-and-toast@1.0.0';

export function createScene(Phaser, bridge, rules) {
  return helloScene(Phaser, bridge, rules, {
    title: "Toad & Toast", background: '#386647', targetColor: 0xc5e78e, mark: '🐸'
  });
}
