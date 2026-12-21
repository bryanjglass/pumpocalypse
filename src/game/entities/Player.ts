import type Phaser from 'phaser';
import { BALANCE } from '../../shared/config';

/** State + sprites for the player. Behaviour lives in GameScene.updatePlayer. */
export class Player {
  x = 0;
  y = 0;
  angle = -Math.PI / 2;
  hp = BALANCE.playerHp;
  maxHp = BALANCE.playerHp;
  alive = true;
  respawnT = 0;
  invulnT = 0;
  dodgeT = 0;
  dodgeCd = 0;
  dodgeX = 0;
  dodgeY = 0;
  fireCd = 0;
  reloadT = 0;
  reloadTotal = 1;
  readonly radius = BALANCE.playerRadius;

  readonly sprite: Phaser.GameObjects.Image;
  readonly gun: Phaser.GameObjects.Image;
  readonly light: Phaser.GameObjects.Image;
  readonly ghost: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene) {
    this.light = scene.add.image(0, 0, 'glow').setBlendMode('ADD').setAlpha(0.16).setScale(1.9).setTint(0xfff0c0).setDepth(3);
    this.gun = scene.add.image(0, 0, 'gun').setOrigin(0.1, 0.5).setDepth(12);
    this.sprite = scene.add.image(0, 0, 'player').setDepth(12.1);
    this.ghost = scene.add.image(0, 0, 'ghost').setDepth(24).setVisible(false);
  }

  sync(time: number) {
    const { sprite, gun } = this;
    sprite.setPosition(this.x, this.y).setRotation(this.angle).setVisible(this.alive);
    gun.setPosition(this.x + Math.cos(this.angle) * 6, this.y + Math.sin(this.angle) * 6).setRotation(this.angle).setVisible(this.alive);
    this.light.setPosition(this.x, this.y).setVisible(this.alive);
    this.ghost.setVisible(!this.alive);
    if (!this.alive) this.ghost.setPosition(this.x, this.y - 10 + Math.sin(time / 300) * 5);
    // Blink while invulnerable, stretch while dodging.
    sprite.setAlpha(this.invulnT > 0 && Math.floor(time / 70) % 2 ? 0.45 : 1);
    sprite.setScale(this.dodgeT > 0 ? 1.25 : 1, this.dodgeT > 0 ? 0.8 : 1);
  }
}
