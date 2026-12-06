export function helloScene(Phaser, bridge, rules, { title, background, targetColor, mark }) {
  return new class HelloScene extends Phaser.Scene {
    #hits = [];
    #playing = false;

    create() {
      this.cameras.main.setBackgroundColor(background);
      this.add.text(240, 28, title, { fontFamily: 'system-ui', fontSize: '24px', color: '#ffffff' }).setOrigin(.5);
      this.target = this.add.circle(240, 139, 54, targetColor).setStrokeStyle(3, 0xffffff, .75);
      this.label = this.add.text(240, 139, mark, { fontFamily: 'system-ui', fontSize: '45px', color: '#151922' }).setOrigin(.5);
      this.add.text(240, 235, `Tap the circle · ${rules.pointsPerHit} pts per hit`, {
        fontFamily: 'system-ui', fontSize: '17px', color: '#ffffff'
      }).setOrigin(.5);
      this.target.on('pointerdown', () => this.#hit());
      this.input.keyboard.on('keydown-SPACE', event => {
        if (!event.repeat) this.#hit();
      });
      bridge.ready();
    }

    startRun() {
      this.#playing = true;
      this.target.setInteractive({ useHandCursor: true });
      bridge.hit(0);
    }

    #hit() {
      if (!this.#playing) return;
      this.#hits.push(this.#hits.length + 1);
      this.label.setText(String(this.#hits.length));
      bridge.hit(this.#hits.length);
      if (this.#hits.length === rules.maxHits) this.finishRun();
    }

    finishRun() {
      if (!this.#playing) return;
      this.#playing = false;
      this.target.disableInteractive();
      bridge.complete(this.#hits.length * rules.pointsPerHit, [...this.#hits]);
    }
  }();
}
