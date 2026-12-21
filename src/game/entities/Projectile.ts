import type Phaser from 'phaser';
import type { ProjectileKind, WeaponEffect } from '../../shared/types';

/** A pooled projectile, fired by the player, a turret or a monster. */
export class Projectile {
  active = false;
  kind: ProjectileKind = 'bullet';
  hostile = false;
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  travelled = 0;
  range = 0;
  damage = 0;
  structureDamage = 0;
  pierce = 0;
  radius = 4;
  effect: WeaponEffect | undefined;
  /** Monster ids already hit (for piercing shots). */
  hit: number[] = [];

  constructor(readonly sprite: Phaser.GameObjects.Image) {}
}
