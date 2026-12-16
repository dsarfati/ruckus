import { helloScene } from '../../../runtimes/ruckus/1.0.0/hello-scene.mjs';

export const releaseId = 'pigeon-post@1.0.0';

export function createScene(Phaser, bridge, rules) {
  return helloScene(Phaser, bridge, rules, {
    title: "Pigeon Post", background: '#415a78', targetColor: 0xd7e9f6, mark: '🐦'
  });
}
