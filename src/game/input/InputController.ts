import Phaser from 'phaser';

/**
 * Written by the React touch controls, read by the game each frame. A plain
 * mutable object (not Zustand) because it changes on every pointer move.
 */
export const touchState = {
  moveX: 0,
  moveY: 0,
  aimX: 0,
  aimY: 0,
  aiming: false,
  reload: false,
  dodge: false,
  interact: false,
};

export interface Intent {
  moveX: number;
  moveY: number;
  /** null = no explicit aim this frame */
  aim: number | null;
  fire: boolean;
  reload: boolean;
  dodge: boolean;
  interact: boolean;
  /** weapon slot to select, or -1 */
  slot: number;
  cycle: number;
  startWave: boolean;
}

/** One abstraction over keyboard + mouse and the touch joysticks. */
export class InputController {
  private keys: Record<string, Phaser.Input.Keyboard.Key>;
  private wheel = 0;
  private intent: Intent = {
    moveX: 0, moveY: 0, aim: null, fire: false, reload: false, dodge: false, interact: false, slot: -1, cycle: 0, startWave: false,
  };

  constructor(private scene: Phaser.Scene) {
    this.keys = scene.input.keyboard!.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,R,E,Q,N,SPACE,ONE,TWO,THREE,FOUR') as Record<
      string,
      Phaser.Input.Keyboard.Key
    >;
    scene.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => {
      this.wheel = Math.sign(dy);
    });
  }

  read(px: number, py: number, touch: boolean): Intent {
    const k = this.keys;
    const just = Phaser.Input.Keyboard.JustDown;
    const it = this.intent;

    let mx = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0);
    let my = (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0);
    if (mx && my) {
      mx *= Math.SQRT1_2;
      my *= Math.SQRT1_2;
    }
    if (touchState.moveX || touchState.moveY) {
      mx = touchState.moveX;
      my = touchState.moveY;
    }
    it.moveX = mx;
    it.moveY = my;

    it.aim = null;
    it.fire = false;
    if (touch) {
      if (touchState.aiming) {
        it.aim = Math.atan2(touchState.aimY, touchState.aimX);
        it.fire = true;
      }
    } else {
      const p = this.scene.input.activePointer;
      p.updateWorldPoint(this.scene.cameras.main);
      it.aim = Math.atan2(p.worldY - py, p.worldX - px);
      it.fire = p.leftButtonDown();
    }

    it.reload = just(k.R) || touchState.reload;
    it.dodge = just(k.SPACE) || touchState.dodge;
    it.interact = just(k.E) || touchState.interact;
    it.startWave = just(k.N);
    touchState.reload = touchState.dodge = touchState.interact = false;

    it.slot = just(k.ONE) ? 0 : just(k.TWO) ? 1 : just(k.THREE) ? 2 : just(k.FOUR) ? 3 : -1;
    it.cycle = just(k.Q) ? 1 : this.wheel;
    this.wheel = 0;
    return it;
  }
}
