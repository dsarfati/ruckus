import { helloScene } from '../../../runtimes/ruckus/1.0.0/hello-scene.mjs';

export const releaseId = 'disco-turnip@1.0.0';

export function createScene(Phaser, bridge, rules) {
  return helloScene(Phaser, bridge, rules, {
    title: "Disco Turnip", background: '#692c66', targetColor: 0xf9c0df, mark: '🪩'
  });
}
