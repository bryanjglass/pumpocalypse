import type Phaser from 'phaser';
import { hex } from '../../shared/config';
import { angleDiff, distToRect, inRect } from '../../shared/math';
import type { ProjectileKind, WeaponDef, WeaponEffect } from '../../shared/types';
import { Projectile } from '../entities/Projectile';
import type { GameScene } from '../scenes/GameScene';
import { audio } from '../systems/AudioSystem';

export interface Explosion {
  x: number;
  y: number;
  radius: number;
  /** damage to monsters at the centre */
  damage: number;
  playerDamage: number;
  structureDamage: number;
  color?: number;
}

interface FirePool {
  x: number;
  y: number;
  radius: number;
  dps: number;
  life: number;
  sprite: Phaser.GameObjects.Image;
}

const LOOK: Record<ProjectileKind, { tint?: number; add?: boolean; radius: number }> = {
  bullet: { radius: 4 },
  pellet: { radius: 4 },
  flame: { add: true, radius: 9 },
  rocket: { radius: 7 },
  ice: { add: true, radius: 7 },
  glob: { radius: 9 },
  spit: { radius: 8 },
  bolt: { radius: 0 },
};

const DEG = Math.PI / 180;

/** Projectile pool plus everything a weapon effect can do (burn, freeze, chain, explode, fire pools). */
export class WeaponSystem {
  readonly projectiles: Projectile[] = [];
  private pending: Explosion[] = [];
  private pools: FirePool[] = [];
  private spare: Phaser.GameObjects.Image[] = [];

  constructor(private g: GameScene) {}

  reset() {
    for (const p of this.projectiles) this.release(p);
    for (const pool of this.pools) {
      pool.sprite.setVisible(false);
      this.spare.push(pool.sprite);
    }
    this.pools.length = 0;
    this.pending.length = 0;
  }

  private release(p: Projectile) {
    p.active = false;
    p.sprite.setVisible(false);
  }

  spawn(kind: ProjectileKind, hostile: boolean, x: number, y: number, angle: number, speed: number, range: number, damage: number, tint?: number) {
    let p = this.projectiles.find((o) => !o.active);
    if (!p) {
      p = new Projectile(this.g.add.image(0, 0, 'p_bullet').setDepth(14));
      this.projectiles.push(p);
    }
    const look = LOOK[kind];
    p.active = true;
    p.kind = kind;
    p.hostile = hostile;
    p.x = x;
    p.y = y;
    p.vx = Math.cos(angle) * speed;
    p.vy = Math.sin(angle) * speed;
    p.travelled = 0;
    p.range = range;
    p.damage = damage;
    p.structureDamage = 0;
    p.pierce = 0;
    p.radius = look.radius;
    p.effect = undefined;
    p.hit.length = 0;
    const sp = p.sprite;
    sp.setTexture(`p_${kind}`).setPosition(x, y).setRotation(angle).setVisible(true).setScale(1).setAlpha(1);
    sp.setBlendMode(look.add ? 'ADD' : 'NORMAL');
    if (tint !== undefined && (kind === 'bullet' || kind === 'pellet')) sp.setTint(tint);
    else sp.clearTint();
    return p;
  }

  /** Fires one trigger pull of a player weapon. */
  fire(def: WeaponDef, x: number, y: number, angle: number) {
    const mx = x + Math.cos(angle) * 30;
    const my = y + Math.sin(angle) * 30;
    audio.play(def.sound);
    if (def.projectile === 'bolt') {
      this.zap(def, mx, my, angle);
      return;
    }
    if (def.projectile !== 'flame' && def.projectile !== 'ice') this.g.fx.muzzle(mx, my, def.pellets > 1 ? 1.5 : 1);
    const tint = hex(def.color);
    for (let i = 0; i < def.pellets; i++) {
      const a = angle + (Math.random() - 0.5) * def.spread * DEG;
      const vary = def.pellets > 1 || def.projectile === 'flame' ? 0.85 + Math.random() * 0.3 : 1;
      const p = this.spawn(def.projectile, false, mx, my, a, def.projectileSpeed * vary, def.range * vary, def.damage, tint);
      p.pierce = def.pierce;
      p.effect = def.effect;
    }
    if (def.projectile === 'rocket') this.g.fx.shake(0.004, 120);
  }

  /** Tesla: hits the nearest monster in front, then arcs between neighbours. */
  private zap(def: WeaponDef, x: number, y: number, angle: number) {
    const g = this.g;
    const eff = def.effect?.type === 'chain' ? def.effect : { type: 'chain' as const, jumps: 0, jumpRange: 0, falloff: 1 };
    let target = null;
    let best = def.range;
    for (const m of g.monsters.list) {
      if (!m.active) continue;
      const d = Math.hypot(m.x - x, m.y - y);
      if (d < best && Math.abs(angleDiff(Math.atan2(m.y - y, m.x - x), angle)) < 0.5) {
        best = d;
        target = m;
      }
    }
    const pts = [x, y];
    if (!target) {
      pts.push(x + Math.cos(angle) * def.range * 0.45, y + Math.sin(angle) * def.range * 0.45);
      g.fx.bolt(pts, hex(def.color));
      return;
    }
    const done: number[] = [];
    let dmg = def.damage;
    let cur: typeof target | null = target;
    for (let i = 0; i <= eff.jumps && cur; i++) {
      pts.push(cur.x, cur.y);
      done.push(cur.id);
      const cx = cur.x;
      const cy = cur.y;
      g.fx.spark(cx, cy, 5);
      g.monsters.damage(cur, dmg);
      dmg *= eff.falloff;
      cur = g.monsters.nearest(cx, cy, eff.jumpRange, done);
    }
    g.fx.bolt(pts, hex(def.color));
  }

  queueExplosion(e: Explosion) {
    this.pending.push(e);
  }

  private explode(e: Explosion) {
    const g = this.g;
    g.fx.explosion(e.x, e.y, e.radius, e.color);
    audio.play('explode');
    for (const m of g.monsters.list) {
      if (!m.active) continue;
      const d = Math.hypot(m.x - e.x, m.y - e.y) - m.radius;
      if (d < e.radius) g.monsters.damage(m, e.damage * (1 - 0.6 * Math.max(0, d) / e.radius), true);
    }
    if (e.playerDamage > 0) {
      const d = Math.hypot(g.player.x - e.x, g.player.y - e.y);
      if (d < e.radius) g.damagePlayer(e.playerDamage * (1 - 0.5 * d / e.radius));
    }
    if (e.structureDamage > 0 && distToRect(e.x, e.y, g.map.store) < e.radius * 0.8) g.damageStation(e.structureDamage, e.x, e.y);
    g.defenses.chainBarrels(e.x, e.y, e.radius);
  }

  private addPool(x: number, y: number, eff: Extract<WeaponEffect, { type: 'pool' }>) {
    const sprite = this.spare.pop() ?? this.g.add.image(0, 0, 'p_flame').setDepth(2).setBlendMode('ADD');
    sprite.setPosition(x, y).setScale((eff.radius * 2.3) / 48).setAlpha(0.8).setVisible(true);
    this.pools.push({ x, y, radius: eff.radius, dps: eff.dps, life: eff.duration, sprite });
  }

  /** What happens when a projectile reaches something (or runs out of range). */
  private impact(p: Projectile) {
    const eff = p.effect;
    if (eff?.type === 'explode') {
      this.queueExplosion({ x: p.x, y: p.y, radius: eff.radius, damage: p.damage, playerDamage: 0, structureDamage: 0 });
    } else if (eff?.type === 'pool') {
      this.queueExplosion({ x: p.x, y: p.y, radius: eff.explodeRadius, damage: p.damage, playerDamage: 0, structureDamage: 0, color: 0xc8ff3c });
      this.addPool(p.x, p.y, eff);
    } else if (p.kind === 'bullet' || p.kind === 'pellet') {
      this.g.fx.spark(p.x, p.y, 2);
    } else if (p.kind === 'spit') {
      this.g.fx.hit(p.x, p.y, 0x9dff3c);
    }
    this.release(p);
  }

  update(dt: number) {
    const g = this.g;
    if (this.pending.length) {
      const batch = this.pending;
      this.pending = [];
      for (const e of batch) this.explode(e);
    }

    const { width, height } = g.map;
    for (const p of this.projectiles) {
      if (!p.active) continue;
      const speed = Math.hypot(p.vx, p.vy);
      const steps = Math.max(1, Math.ceil((speed * dt) / 14));
      const sx = (p.vx * dt) / steps;
      const sy = (p.vy * dt) / steps;
      const sd = (speed * dt) / steps;
      for (let s = 0; s < steps && p.active; s++) {
        p.x += sx;
        p.y += sy;
        p.travelled += sd;
        if (p.travelled >= p.range || p.x < 0 || p.y < 0 || p.x > width || p.y > height) {
          if (p.effect?.type === 'explode' || p.effect?.type === 'pool') this.impact(p);
          else this.release(p);
          break;
        }
        const wall = g.solids.find((r) => inRect(p.x, p.y, r));
        if (wall) {
          if (p.hostile && wall === g.map.store) g.damageStation(p.structureDamage, p.x, p.y);
          this.impact(p);
          break;
        }
        if (p.hostile) {
          const pl = g.player;
          if (pl.alive && Math.hypot(pl.x - p.x, pl.y - p.y) < pl.radius + p.radius) {
            g.damagePlayer(p.damage);
            this.impact(p);
          }
          continue;
        }
        if (g.defenses.hitBarrel(p.x, p.y)) {
          this.impact(p);
          break;
        }
        for (const m of g.monsters.list) {
          if (!m.active) continue;
          const rr = m.radius + p.radius;
          const dx = m.x - p.x;
          const dy = m.y - p.y;
          if (dx * dx + dy * dy > rr * rr || p.hit.includes(m.id)) continue;
          const eff = p.effect;
          if (eff?.type === 'explode' || eff?.type === 'pool') {
            this.impact(p);
            break;
          }
          g.monsters.damage(m, p.damage, p.kind === 'flame');
          if (eff?.type === 'burn') g.monsters.burn(m, eff.dps, eff.duration);
          else if (eff?.type === 'freeze') g.monsters.chill(m, eff.chill, eff.freezeTime);
          if (p.pierce > 0) {
            p.pierce--;
            p.hit.push(m.id);
          } else {
            this.impact(p);
            break;
          }
        }
      }
      if (!p.active) continue;
      const sp = p.sprite;
      sp.setPosition(p.x, p.y);
      const t = p.travelled / p.range;
      if (p.kind === 'flame') {
        sp.setScale(0.35 + t * 1.5).setAlpha(1 - t * 0.75);
        p.radius = 8 + t * 20;
      } else if (p.kind === 'ice') {
        sp.setScale(0.5 + t * 0.9).setAlpha(1 - t * 0.5);
      } else if (p.kind === 'rocket' && Math.random() < 0.6) {
        g.fx.puff(p.x, p.y);
      }
    }

    for (let i = this.pools.length - 1; i >= 0; i--) {
      const pool = this.pools[i];
      pool.life -= dt;
      if (pool.life <= 0) {
        pool.sprite.setVisible(false);
        this.spare.push(pool.sprite);
        this.pools.splice(i, 1);
        continue;
      }
      pool.sprite.setAlpha(Math.min(0.8, pool.life) * (0.8 + Math.random() * 0.2));
      if (Math.random() < dt * 14) {
        const a = Math.random() * Math.PI * 2;
        const d = Math.random() * pool.radius;
        g.fx.flames(pool.x + Math.cos(a) * d, pool.y + Math.sin(a) * d, 1);
      }
      for (const m of g.monsters.list) {
        if (m.active && Math.hypot(m.x - pool.x, m.y - pool.y) < pool.radius + m.radius) {
          g.monsters.damage(m, pool.dps * dt, true);
          g.monsters.burn(m, pool.dps * 0.3, 1);
        }
      }
    }
  }
}
