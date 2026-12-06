export function helloScene(Phaser, config, complete, ready) {
  return class extends Phaser.Scene {
    create() {
      let hits = 0;
      let started = false;
      let done = false;
      this.add.text(32, 30, config.title, {fontSize: '32px'});
      const label = this.add.text(32, 80, 'Loading…', {fontSize: '20px'});
      const target = this.add.circle(320, 200, 55, 0xffffff).setInteractive({useHandCursor: true});
      const finish = this.add.text(260, 330, 'FINISH EARLY', {
        fontSize: '22px', backgroundColor: '#111827', padding: {x: 12, y: 8},
      }).setInteractive({useHandCursor: true});
      const end = () => {
        if (!started || done) return;
        done = true;
        const score = hits * config.points;
        label.setText('Finished: ' + score);
        complete(score, hits);
      };
      const hit = () => {
        if (!started || done) return;
        hits++;
        label.setText('Hits: ' + hits + '/5  •  Score: ' + hits * config.points);
        if (hits === 5) end();
      };
      target.on('pointerdown', hit);
      finish.on('pointerdown', end);
      this.input.keyboard.on('keydown-SPACE', event => { if (!event.repeat) hit(); });
      this.input.keyboard.on('keydown-ENTER', event => { if (!event.repeat) end(); });
      this.game.events.once('ruckus-start', () => {
        started = true;
        label.setText('Tap the target or press Space');
      });
      ready();
    }
  };
}
