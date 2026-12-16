import { helloScene } from '../../../runtimes/ruckus/1.0.0/hello-scene.mjs';

export const releaseId = 'pickle-picnic@1.0.0';

export function createScene(Phaser, bridge, rules) {
  return helloScene(Phaser, bridge, rules, {
    title: "Pickle Picnic", background: '#4a6132', targetColor: 0xd7e89b, mark: '🥒'
  });
}
