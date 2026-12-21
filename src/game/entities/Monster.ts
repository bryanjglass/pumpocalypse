import type Phaser from 'phaser';
import type { MonsterDef } from '../../shared/types';

/** A pooled monster. Reused across spawns; `active` says whether it is alive. */
export class Monster {
  active = false;
  id = 0;
  def!: MonsterDef;
  x = 0;
  y = 0;
  hp = 0;
  maxHp = 0;
  speed = 0;
  damageMult = 1;
  radius = 0;
  heading = 0;
  attackCd = 0;
  /** 0..1 slow build-up from the freeze gun */
  chill = 0;
  frozenT = 0;
  burnT = 0;
  burnDps = 0;
  hitFlash = 0;
  /** True once it has got past the barricade line. */
  insideRing = false;
  /** Index of the barricade side it is chewing on, or -1. */
  blockedBy = -1;
  /** Seconds left of "is attacking the station or a barricade" (drives the minimap highlight). */
  attackT = 0;
  wobble = 0;
  age = 0;

  constructor(readonly sprite: Phaser.GameObjects.Image) {}
}
