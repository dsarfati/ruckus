import { isLane, resolveShot, rounds } from './assets/rules.mjs';

export const releaseId = 'puddle-puck@2.0.0';

const laneX = [115, 240, 365];
const puckStart = { x: 240, y: 178 };
const text = { fontFamily: 'system-ui, sans-serif', color: '#f1fbff' };

export function createScene(Phaser, bridge) {
  return new class PuddlePuck extends Phaser.Scene {
    #lanes = [];
    #shots = [];
    #score = 0;
    #acceptingShot = false;

    create() {
      this.cameras.main.setBackgroundColor('#16374a');
      this.add.text(240, 21, 'Puddle Puck', { ...text, fontSize: '23px', fontStyle: 'bold' }).setOrigin(.5);
      this.hint = this.add.text(240, 49, '', { ...text, fontSize: '16px' }).setOrigin(.5);
      this.add.rectangle(240, 130, 374, 123, 0x245367).setStrokeStyle(1, 0x79bbcc);
      this.goal = this.add.rectangle(240, 95, 62, 35, 0xf9dc86).setStrokeStyle(2, 0xfff4c0);
      this.goalLabel = this.add.text(240, 95, 'GOAL', {
        ...text, color: '#153547', fontSize: '15px', fontStyle: 'bold'
      }).setOrigin(.5);
      this.puck = this.add.circle(puckStart.x, puckStart.y, 13, 0x101e24).setStrokeStyle(2, 0xd9f3ff);
      this.feedback = this.add.text(240, 197, 'Aim for the gold net', { ...text, fontSize: '14px' }).setOrigin(.5);

      for (const [lane, x] of laneX.entries()) {
        const pad = this.add.rectangle(x, 235, 100, 64, 0x366378).setStrokeStyle(1, 0x98d9e9);
        this.add.text(x, 235, ['1 · Left', '2 · Center', '3 · Right'][lane], {
          ...text, fontSize: '16px', fontStyle: 'bold'
        }).setOrigin(.5);
        pad.on('pointerdown', () => this.#shoot(lane));
        this.input.keyboard.on(`keydown-${['ONE', 'TWO', 'THREE'][lane]}`, event => {
          if (!event.repeat) this.#shoot(lane);
        });
        this.#lanes.push(pad);
      }
      this.#showRound();
      bridge.ready();
    }

    startRun() {
      this.#acceptingShot = true;
      this.#setInput(true);
      bridge.status('Shot 1 of 6 · 0 pts');
    }

    #setInput(enabled) {
      for (const lane of this.#lanes) {
        if (enabled) lane.setInteractive({ useHandCursor: true });
        else lane.disableInteractive();
      }
    }

    #showRound() {
      const { goal, drift } = rounds[this.#shots.length];
      this.goal.setX(laneX[goal]);
      this.goalLabel.setX(laneX[goal]);
      this.hint.setText(drift < 0 ? '← Current moves the puck one lane left' : 'Current moves the puck one lane right →');
    }

    #shoot(lane) {
      if (!this.#acceptingShot) return;
      this.#acceptingShot = false;
      this.#setInput(false);
      const shot = resolveShot(this.#shots.length, lane);
      this.#shots.push(lane);
      this.#score += shot.score;
      const landingX = isLane(shot.landing) ? laneX[shot.landing] : shot.landing < 0 ? 30 : 450;
      this.tweens.add({
        targets: this.puck, x: laneX[lane], y: 135, duration: 130,
        onComplete: () => this.tweens.add({
          targets: this.puck, x: landingX, y: 95, duration: 240,
          onComplete: () => {
            this.feedback.setText(shot.score === 180 ? 'Clean goal  +180' : shot.score === 60 ? 'Close shot  +60' : 'Miss  +0');
            if (this.#shots.length === rounds.length) {
              bridge.status(`${this.#score} pts · 6 shots complete`);
              this.time.delayedCall(300, () => bridge.complete(this.#score, [...this.#shots]));
              return;
            }
            bridge.status(`Shot ${this.#shots.length + 1} of 6 · ${this.#score} pts`);
            this.time.delayedCall(300, () => {
              this.puck.setPosition(puckStart.x, puckStart.y);
              this.#showRound();
              this.#acceptingShot = true;
              this.#setInput(true);
            });
          }
        })
      });
    }
  }();
}
