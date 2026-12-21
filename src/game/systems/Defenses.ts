import type Phaser from 'phaser';
import { BALANCE, UPGRADE_BY_ID } from '../../shared/config';
import type { Monster } from '../entities/Monster';
import type { GameScene } from '../scenes/GameScene';
import { audio } from './AudioSystem';

interface Turret {
  x: number;
  y: number;
  cd: number;
  base: Phaser.GameObjects.Image;
  gun: Phaser.GameObjects.Image;
  active: boolean;
}
interface Barrel {
  x: number;
  y: number;
  alive: boolean;
  sprite: Phaser.GameObjects.Image;
}

export interface Interaction {
  label: string;
  act: () => void;
}

/**
 * Everything bought for the station: barricades, turrets, electric fence,
 * floodlights and the med/ammo stations, plus the explosive barrels.
 */
export class Defenses {
  /** Barricade sides in order north, east, south, west. */
  readonly sides = [0, 0, 0, 0].map(() => ({ hp: 0, max: 0 }));
  fenceDps = 0;
  medUses = 0;
  ammoUses = 0;
  private turrets: Turret[];
  private barrels: Barrel[];
  private barricadeGfx: Phaser.GameObjects.Graphics;
  private fenceGfx: Phaser.GameObjects.Graphics;
  private light: Phaser.GameObjects.Image;
  private med: Phaser.GameObjects.Image;
  private ammo: Phaser.GameObjects.Image;
  private dirty = true;
  private lightSlowPer = 0;
  private weakenPer = 0;
  private lightRadius = 0;
  private cx: number;
  private cy: number;

  constructor(private g: GameScene) {
    const map = g.map;
    this.cx = map.store.x + map.store.w / 2;
    this.cy = map.store.y + map.store.h / 2 + 60;
    this.light = g.add.image(this.cx, this.cy, 'glow').setBlendMode('ADD').setTint(0xfff3c4).setDepth(3).setVisible(false);
    this.barricadeGfx = g.add.graphics().setDepth(6);
    this.fenceGfx = g.add.graphics().setDepth(6.5).setBlendMode('ADD');
    this.med = g.add.image(map.medStation.x, map.medStation.y, 'med').setDepth(5).setVisible(false);
    this.ammo = g.add.image(map.ammoStation.x, map.ammoStation.y, 'ammo').setDepth(5).setVisible(false);
    this.turrets = map.turretSlots.map((s) => ({
      x: s.x, y: s.y, cd: 0, active: false,
      base: g.add.image(s.x, s.y, 'turret_base').setDepth(13).setVisible(false),
      gun: g.add.image(s.x, s.y, 'turret_gun').setOrigin(0.4, 0.5).setDepth(13.1).setVisible(false),
    }));
    this.barrels = map.barrels.map((b) => ({ x: b.x, y: b.y, alive: true, sprite: g.add.image(b.x, b.y, 'barrel').setDepth(5) }));
  }

  /** Re-reads upgrade levels (after a purchase or a new run). */
  refresh() {
    const run = this.g.run;
    const max = run.value('barricades', 'hp');
    for (const s of this.sides) {
      s.max = max;
      s.hp = max;
    }
    this.fenceDps = run.value('fence', 'dps');
    const lights = run.level('floodlights');
    const lv = UPGRADE_BY_ID.floodlights.values;
    this.lightSlowPer = lights * lv.slow;
    this.weakenPer = lights * lv.weaken;
    this.lightRadius = lights ? lv.radius : 0;
    this.light.setVisible(lights > 0).setScale((lv.radius * 2.2) / 256).setAlpha(0.1 + lights * 0.06);
    const count = run.level('turrets');
    this.turrets.forEach((t, i) => {
      t.active = i < count;
      t.base.setVisible(t.active);
      t.gun.setVisible(t.active);
    });
    this.med.setVisible(run.level('medical') > 0);
    this.ammo.setVisible(run.level('ammo') > 0);
    this.drawFence();
    this.dirty = true;
  }

  onWaveStart() {
    for (const s of this.sides) s.hp = s.max;
    for (const b of this.barrels) {
      b.alive = true;
      b.sprite.setVisible(true);
    }
    this.medUses = this.g.run.level('medical');
    this.ammoUses = this.g.run.level('ammo');
    this.dirty = true;
  }

  // ---- barricades ---------------------------------------------------------

  /** Stops a monster at a standing barricade. Returns the side index it is blocked by, or -1. */
  block(m: Monster) {
    if (m.insideRing || m.def.jumpsBarricades) return -1;
    const R = this.g.map.ring;
    const rad = m.radius;
    const top = m.y - (R.y - rad);
    const bottom = R.y + R.h + rad - m.y;
    const left = m.x - (R.x - rad);
    const right = R.x + R.w + rad - m.x;
    if (top < 0 || bottom < 0 || left < 0 || right < 0) return -1;
    const min = Math.min(top, bottom, left, right);
    const side = min === top ? 0 : min === right ? 1 : min === bottom ? 2 : 3;
    if (this.sides[side].hp <= 0) {
      m.insideRing = true;
      return -1;
    }
    if (side === 0) m.y = R.y - rad;
    else if (side === 1) m.x = R.x + R.w + rad;
    else if (side === 2) m.y = R.y + R.h + rad;
    else m.x = R.x - rad;
    return side;
  }

  damageSide(i: number, amount: number, x: number, y: number) {
    const s = this.sides[i];
    if (s.hp <= 0) return;
    s.hp -= amount;
    this.dirty = true;
    this.g.fx.hit(x, y, 0x9a6b3c);
    audio.play('station');
    if (s.hp <= 0) {
      s.hp = 0;
      this.g.fx.puff(x, y, 6);
      this.g.fx.shake(0.004, 150);
    }
  }

  private sideLine(i: number, pad = 0) {
    const R = this.g.map.ring;
    const x0 = R.x - pad;
    const y0 = R.y - pad;
    const x1 = R.x + R.w + pad;
    const y1 = R.y + R.h + pad;
    return i === 0 ? [x0, y0, x1, y0] : i === 1 ? [x1, y0, x1, y1] : i === 2 ? [x0, y1, x1, y1] : [x0, y0, x0, y1];
  }

  private drawBarricades() {
    const g = this.barricadeGfx;
    g.clear();
    this.sides.forEach((s, i) => {
      if (s.hp <= 0) return;
      const [x0, y0, x1, y1] = this.sideLine(i);
      const f = s.hp / s.max;
      const len = Math.hypot(x1 - x0, y1 - y0);
      const n = Math.round(len / 46);
      const horizontal = y0 === y1;
      for (let k = 0; k < n; k++) {
        // Planks drop out as the side takes damage.
        if (((k * 7 + i * 3) % 10) / 10 > f + 0.15) continue;
        const t = (k + 0.5) / n;
        const x = x0 + (x1 - x0) * t;
        const y = y0 + (y1 - y0) * t;
        const w = horizontal ? 40 : 14;
        const h = horizontal ? 14 : 40;
        g.fillStyle(0x10151a, 1).fillRect(x - w / 2 - 2, y - h / 2 - 2, w + 4, h + 4);
        g.fillStyle(k % 2 ? 0xa8743c : 0x8c5e30, 1).fillRect(x - w / 2, y - h / 2, w, h);
        g.fillStyle(0xe2b23c, 1).fillRect(x - 3, y - 3, 6, 6);
      }
    });
  }

  private drawFence() {
    const g = this.fenceGfx;
    g.clear();
    if (this.fenceDps <= 0) return;
    for (let i = 0; i < 4; i++) {
      const [x0, y0, x1, y1] = this.sideLine(i, 16);
      g.lineStyle(6, 0x3cc8ff, 0.25).lineBetween(x0, y0, x1, y1);
      g.lineStyle(2, 0xc8f4ff, 0.9).lineBetween(x0, y0, x1, y1);
      const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 110);
      for (let k = 0; k <= n; k++) g.fillStyle(0xc8f4ff, 1).fillCircle(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, 5);
    }
  }

  // ---- floodlights --------------------------------------------------------

  private inLight(m: Monster) {
    return this.lightRadius > 0 && (m.x - this.cx) ** 2 + (m.y - this.cy) ** 2 < this.lightRadius ** 2;
  }
  lightSlow(m: Monster) {
    return this.inLight(m) ? 1 - this.lightSlowPer * m.def.lightSensitivity : 1;
  }
  weaken(m: Monster) {
    return this.inLight(m) ? 1 + this.weakenPer * m.def.lightSensitivity : 1;
  }

  // ---- barrels ------------------------------------------------------------

  private detonate(b: Barrel) {
    b.alive = false;
    b.sprite.setVisible(false);
    const spec = BALANCE.barrel;
    this.g.weapons.queueExplosion({ x: b.x, y: b.y, radius: spec.radius, damage: spec.damage, playerDamage: spec.playerDamage, structureDamage: 0 });
  }
  /** Called for player projectiles; true if a barrel was hit. */
  hitBarrel(x: number, y: number) {
    for (const b of this.barrels) {
      if (b.alive && (b.x - x) ** 2 + (b.y - y) ** 2 < 18 * 18) {
        this.detonate(b);
        return true;
      }
    }
    return false;
  }
  chainBarrels(x: number, y: number, radius: number) {
    for (const b of this.barrels) {
      if (b.alive && Math.hypot(b.x - x, b.y - y) < radius) this.detonate(b);
    }
  }

  // ---- interaction --------------------------------------------------------

  interaction(): Interaction | null {
    const g = this.g;
    const p = g.player;
    if (!p.alive) return null;
    const near = (o: { x: number; y: number }, d: number) => Math.hypot(p.x - o.x, p.y - o.y) < d;
    if (g.run.level('medical') > 0 && near(g.map.medStation, 62) && this.medUses > 0 && p.hp < p.maxHp) {
      return {
        label: `Heal (${this.medUses} left)`,
        act: () => {
          this.medUses--;
          p.hp = p.maxHp;
          audio.play('heal');
        },
      };
    }
    if (g.run.level('ammo') > 0 && near(g.map.ammoStation, 62) && this.ammoUses > 0) {
      return {
        label: `Refill ammo (${this.ammoUses} left)`,
        act: () => {
          this.ammoUses--;
          g.run.refillAllAmmo();
          p.reloadT = 0;
          audio.play('reload');
        },
      };
    }
    if (g.mode === 'prep' && near(g.map.door, 70)) return { label: 'Open shop', act: () => g.openShop() };
    return null;
  }

  update(dt: number) {
    const g = this.g;
    if (this.dirty) {
      this.drawBarricades();
      this.dirty = false;
    }
    if (this.fenceDps > 0) this.fenceGfx.setAlpha(0.55 + Math.random() * 0.45);
    this.med.setAlpha(this.medUses > 0 ? 1 : 0.45);
    this.ammo.setAlpha(this.ammoUses > 0 ? 1 : 0.45);

    const tv = UPGRADE_BY_ID.turrets.values;
    for (const t of this.turrets) {
      if (!t.active) continue;
      t.cd -= dt;
      const m = g.monsters.nearest(t.x, t.y, tv.range, undefined, true);
      if (!m) continue;
      const a = Math.atan2(m.y - t.y, m.x - t.x);
      t.gun.setRotation(a);
      if (t.cd <= 0) {
        t.cd = 1 / tv.fireRate;
        g.weapons.spawn('bullet', false, t.x + Math.cos(a) * 30, t.y + Math.sin(a) * 30, a + (Math.random() - 0.5) * 0.06, 1000, tv.range * 1.1, tv.damage, 0xffe08a);
        audio.play('turret');
      }
    }
  }
}
