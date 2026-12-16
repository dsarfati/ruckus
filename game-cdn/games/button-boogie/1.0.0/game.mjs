import { helloScene } from '../../../runtimes/ruckus/1.0.0/hello-scene.mjs';

export const releaseId = 'button-boogie@1.0.0';

export function createScene(Phaser, bridge, rules) {
  return helloScene(Phaser, bridge, rules, {
    title: "Button Boogie", background: '#7b463d', targetColor: 0xffbe99, mark: '🧵'
  });
}
