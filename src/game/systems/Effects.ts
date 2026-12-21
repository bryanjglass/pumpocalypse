import Phaser from 'phaser';
import { useGameStore } from '../../app/stores/gameStore';
import type { GameMap } from '../maps/gasStation';

type Emitter = Phaser.GameObjects.Particles.ParticleEmitter;

interface Bolt {
  pts: number[];
  life: number;
  color: number;
}

/** Particles, decals, lightning and screen shake. All emitters are pooled by Phaser. */
export class Effects {
  private goo: Emitter;
  private sparks: Emitter;
  private smoke: Emitter;
  private fire: Emitter;
  private decals: Phaser.GameObjects.RenderTexture;
  private boltGfx: Phaser.GameObjects.Graphics;
  private bolts: Bolt[] = [];
  private rings: Phaser.GameObjects.Image[] = [];
  private flash: Phaser.GameObjects.Image;
  private flashT = 0;

  constructor(private scene: Phaser.Scene, map: GameMap) {
    // Half-resolution decal layer keeps blood/scorch marks cheap on phones.
    this.decals = scene.add.renderTexture(0, 0, map.width / 2, map.height / 2).setOrigin(0).setScale(2).setDepth(1).setAlpha(0.8);
    const add = (key: string, config: Phaser.Types.GameObjects.Particles.ParticleEmitterConfig) =>
      scene.add.particles(0, 0, key, { emitting: false, ...config }).setDepth(25);
    this.goo = add('dot', { speed: { min: 60, max: 280 }, lifespan: { min: 250, max: 550 }, scale: { start: 0.9, end: 0 }, maxAliveParticles: 260 });
    this.sparks = add('dot', {
      speed: { min: 80, max: 340 }, lifespan: { min: 120, max: 320 }, scale: { start: 0.45, end: 0 }, tint: 0xffe08a, blendMode: 'ADD', maxAliveParticles: 200,
    });
    this.smoke = add('smoke', {
      speed: { min: 10, max: 60 }, lifespan: { min: 500, max: 1100 }, scale: { start: 0.5, end: 1.8 }, alpha: { start: 0.5, end: 0 }, tint: 0x555a60, maxAliveParticles: 160,
    });
    this.fire = add('p_flame', {
      speed: { min: 40, max: 320 }, lifespan: { min: 200, max: 480 }, scale: { start: 1.3, end: 0.2 }, alpha: { start: 1, end: 0 }, blendMode: 'ADD', maxAliveParticles: 200,
    });
    this.boltGfx = scene.add.graphics().setDepth(26).setBlendMode('ADD');
    this.flash = scene.add.image(0, 0, 'flash').setBlendMode('ADD').setDepth(15).setVisible(false);
  }

  reset() {
    this.decals.clear();
    this.bolts.length = 0;
  }

  splat(x: number, y: number, color: number, amount = 10, decalScale = 1) {
    this.goo.setParticleTint(color);
    this.goo.explode(amount, x, y);
    this.decals.stamp('splat', undefined, x / 2, y / 2, { tint: color, alpha: 0.4, scale: 0.5 * decalScale, angle: Math.random() * 360 });
  }

  hit(x: number, y: number, color: number) {
    this.goo.setParticleTint(color);
    this.goo.explode(3, x, y);
  }

  spark(x: number, y: number, n = 4) {
    this.sparks.explode(n, x, y);
  }

  puff(x: number, y: number, n = 1) {
    this.smoke.explode(n, x, y);
  }

  flames(x: number, y: number, n = 2) {
    this.fire.explode(n, x, y);
  }

  muzzle(x: number, y: number, scale = 1) {
    this.flash.setPosition(x, y).setScale(scale).setVisible(true);
    this.flashT = 0.04;
  }

  explosion(x: number, y: number, radius: number, color = 0xffb040) {
    this.fire.explode(Math.min(26, 8 + radius / 8), x, y);
    this.smoke.explode(8, x, y);
    this.sparks.explode(12, x, y);
    this.decals.stamp('scorch', undefined, x / 2, y / 2, { scale: radius / 128, alpha: 0.8 });
    const ring = this.rings.pop() ?? this.scene.add.image(0, 0, 'ring').setDepth(25).setBlendMode('ADD');
    ring.setPosition(x, y).setTint(color).setScale(0.1).setAlpha(0.9).setVisible(true);
    this.scene.tweens.add({
      targets: ring,
      scale: radius / 118,
      alpha: 0,
      duration: 280,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        ring.setVisible(false);
        this.rings.push(ring);
      },
    });
    this.shake(Math.min(0.012, radius / 14000), 220);
  }

  /** A jagged lightning bolt through the given points (x0,y0,x1,y1,...). */
  bolt(points: number[], color = 0x9fd0ff) {
    const pts: number[] = [];
    for (let i = 0; i + 3 < points.length; i += 2) {
      const [x0, y0, x1, y1] = [points[i], points[i + 1], points[i + 2], points[i + 3]];
      const segs = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 26));
      for (let s = 0; s < segs; s++) {
        const t = s / segs;
        const j = s === 0 ? 0 : 12;
        pts.push(x0 + (x1 - x0) * t + (Math.random() - 0.5) * j, y0 + (y1 - y0) * t + (Math.random() - 0.5) * j);
      }
    }
    pts.push(points[points.length - 2], points[points.length - 1]);
    this.bolts.push({ pts, life: 0.12, color });
  }

  shake(intensity: number, duration = 150) {
    const amount = useGameStore.getState().settings.shake;
    if (amount > 0) this.scene.cameras.main.shake(duration, intensity * amount, false);
  }

  update(dt: number) {
    if (this.flashT > 0 && (this.flashT -= dt) <= 0) this.flash.setVisible(false);
    const g = this.boltGfx;
    g.clear();
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.bolts.splice(i, 1);
        continue;
      }
      const a = b.life / 0.12;
      for (const [width, color, alpha] of [[7, b.color, 0.35 * a], [2.5, 0xffffff, a]] as const) {
        g.lineStyle(width, color, alpha);
        g.beginPath();
        g.moveTo(b.pts[0], b.pts[1]);
        for (let k = 2; k < b.pts.length; k += 2) g.lineTo(b.pts[k], b.pts[k + 1]);
        g.strokePath();
      }
    }
  }
}
