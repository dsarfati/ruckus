import { helloScene } from '../../../runtimes/ruckus/1.0.0/hello-scene.mjs';

export const releaseId = 'puddle-puck@1.0.0';

export function createScene(Phaser, bridge, rules) {
  return helloScene(Phaser, bridge, rules, {
    title: "Puddle Puck", background: '#244c68', targetColor: 0xb6e5f4, mark: '🏒'
  });
}
