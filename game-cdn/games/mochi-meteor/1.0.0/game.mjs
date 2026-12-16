import { helloScene } from '../../../runtimes/ruckus/1.0.0/hello-scene.mjs';

export const releaseId = 'mochi-meteor@1.0.0';

export function createScene(Phaser, bridge, rules) {
  return helloScene(Phaser, bridge, rules, {
    title: "Mochi Meteor", background: '#4a356a', targetColor: 0xeac7f6, mark: '☄️'
  });
}
