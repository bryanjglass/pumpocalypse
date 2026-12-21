import type Phaser from 'phaser';
import { MONSTER_BY_ID, hex } from '../../shared/config';
import { clamp, distToRect, nearestOnRect, pushOutOfRect, type Vec } from '../../shared/math';
import { Monster } from '../entities/Monster';
import type { GameScene } from '../scenes/GameScene';
import type { WavePlan } from '../systems/WaveSystem';
import { audio } from '../systems/AudioSystem';

const tmp: Vec = { x: 0, y: 0 };

/** Monster pool, AI and damage. Behaviour is driven by monsters.json. */
export class MonsterSystem {
  readonly list: Monster[] = [];
  alive = 0;
  private nextId = 1;
  private hpGfx: Phaser.GameObjects.Graphics;

  constructor(private g: GameScene) {
    this.hpGfx = g.add.graphics().setDepth(27);
  }

  reset() {
    for (const m of this.list) {
      m.active = false;
      m.sprite.setVisible(false);
    }
    this.alive = 0;
    this.hpGfx.clear();
  }

  spawn(type: string, x: number, y: number, plan: WavePlan) {
    const def = MONSTER_BY_ID[type];
    if (!def) return null;
    let m = this.list.find((o) => !o.active);
    if (!m) {
      m = new Monster(this.g.add.image(0, 0, `m_${type}`).setDepth(10));
      this.list.push(m);
    }
    m.active = true;
    m.id = this.nextId++;
    m.def = def;
    m.x = x + (Math.random() - 0.5) * 60;
    m.y = y + (Math.random() - 0.5) * 60;
    m.maxHp = m.hp = Math.round(def.hp * plan.hpMult);
    m.speed = def.speed * plan.speedMult * (0.9 + Math.random() * 0.2);
    m.damageMult = plan.damageMult;
    m.radius = def.radius;
    m.heading = Math.atan2(this.g.map.store.y - y, this.g.map.store.x - x);
    m.attackCd = 0.5 + Math.random() * 0.5;
    m.chill = m.frozenT = m.burnT = m.burnDps = m.hitFlash = m.wobble = m.age = m.attackT = 0;
    m.insideRing = false;
    m.blockedBy = -1;
    m.sprite.setTexture(`m_${type}`).setVisible(true).setDepth(def.boss ? 11 : 10).clearTint().setAlpha(1);
    this.alive++;
    return m;
  }

  /** Nearest living monster within maxDist. With `sight`, only ones not hidden behind a wall or car. */
  nearest(x: number, y: number, maxDist: number, skip?: number[], sight = false) {
    let best: Monster | null = null;
    let bestD = maxDist * maxDist;
    for (const m of this.list) {
      if (!m.active || (skip && skip.includes(m.id))) continue;
      const d = (m.x - x) ** 2 + (m.y - y) ** 2;
      if (d < bestD && (!sight || this.g.canSee(x, y, m.x, m.y))) {
        bestD = d;
        best = m;
      }
    }
    return best;
  }

  firstBoss() {
    return this.list.find((m) => m.active && m.def.boss) ?? null;
  }

  damage(m: Monster, amount: number, quiet = false) {
    if (!m.active) return;
    m.hp -= amount * this.g.defenses.weaken(m);
    if (!quiet) {
      m.hitFlash = 0.07;
      this.g.fx.hit(m.x, m.y, hex(m.def.color));
      audio.play('hit');
    }
    if (m.hp <= 0) this.kill(m);
  }

  chill(m: Monster, amount: number, freezeTime: number) {
    if (!m.active || m.frozenT > 0) return;
    m.chill += amount * (m.def.boss ? 0.35 : 1);
    if (m.chill >= 1) {
      m.frozenT = freezeTime * (m.def.boss ? 0.5 : 1);
      m.chill = 1;
    }
  }

  burn(m: Monster, dps: number, duration: number) {
    m.burnT = Math.max(m.burnT, duration);
    m.burnDps = Math.max(m.burnDps, dps);
  }

  kill(m: Monster) {
    if (!m.active) return;
    const g = this.g;
    m.active = false;
    m.sprite.setVisible(false);
    this.alive--;
    g.run.cash += m.def.reward;
    g.run.score += m.def.score;
    g.run.kills++;
    const color = hex(m.def.color);
    g.fx.splat(m.x, m.y, color, m.def.boss ? 40 : 12, m.radius / 16);
    audio.play('death');
    if (m.def.explode) {
      const e = m.def.explode;
      g.weapons.queueExplosion({
        x: m.x, y: m.y, radius: e.radius, damage: e.monsterDamage,
        playerDamage: e.damage * m.damageMult, structureDamage: e.structureDamage * m.damageMult,
      });
    }
    if (m.def.boss) {
      g.run.bossKills++;
      g.fx.explosion(m.x, m.y, 180, 0xff5a3c);
      g.fx.shake(0.02, 500);
      audio.play('explode');
      g.showBanner('Boss down!', `+$${m.def.reward}`);
    }
  }

  update(dt: number) {
    const g = this.g;
    const list = this.list;
    const pl = g.player;
    const store = g.map.store;
    const ring = g.map.ring;
    const fenceDps = g.defenses.fenceDps;

    // Keep the horde from stacking into one blob. Heavier monsters shove lighter ones.
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (!a.active) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (!b.active) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = a.radius + b.radius - 2;
        if (Math.abs(dx) >= min || Math.abs(dy) >= min) continue;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min) continue;
        const d = Math.sqrt(d2) || 0.01;
        const push = (min - d) * 0.5;
        const wa = b.radius / (a.radius + b.radius);
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push * wa;
        a.y -= ny * push * wa;
        b.x += nx * push * (1 - wa);
        b.y += ny * push * (1 - wa);
      }
    }

    this.hpGfx.clear();
    for (const m of list) {
      if (!m.active) continue;
      const def = m.def;
      m.age += dt;
      if (m.hitFlash > 0) m.hitFlash -= dt;
      if (m.attackT > 0) m.attackT -= dt;

      if (m.burnT > 0) {
        m.burnT -= dt;
        this.damage(m, m.burnDps * dt, true);
        if (Math.random() < dt * 6) g.fx.flames(m.x, m.y, 1);
        if (m.burnT <= 0) m.burnDps = 0;
        if (!m.active) continue;
      }
      if (fenceDps > 0 && m.x > ring.x - 30 && m.x < ring.x + ring.w + 30 && m.y > ring.y - 30 && m.y < ring.y + ring.h + 30) {
        this.damage(m, fenceDps * dt, true);
        if (Math.random() < dt * 5) g.fx.spark(m.x, m.y, 2);
        if (!m.active) continue;
      }

      const frozen = m.frozenT > 0;
      if (frozen) {
        m.frozenT -= dt;
        if (m.frozenT <= 0) m.chill = 0.3;
      } else {
        m.chill = Math.max(0, m.chill - 0.3 * dt);
        const speed = m.speed * (1 - 0.65 * Math.min(1, m.chill)) * g.defenses.lightSlow(m);
        const dxp = pl.x - m.x;
        const dyp = pl.y - m.y;
        const dp = Math.hypot(dxp, dyp) || 1;
        const dStore = distToRect(m.x, m.y, store);
        const atStore = dStore <= m.radius + 10;
        let tx = 0;
        let ty = 0;
        let move = true;
        let shootAt: Vec | null = null;

        if (def.behavior === 'ranged' && def.ranged) {
          const range = def.ranged.range;
          if (pl.alive && dp < range * 1.1) {
            tx = dxp / dp;
            ty = dyp / dp;
            if (dp < range * 0.85) move = false;
            shootAt = pl;
          } else if (dStore < range * 0.8) {
            move = false;
            shootAt = nearestOnRect(m.x, m.y, store, tmp);
            tx = shootAt.x - m.x;
            ty = shootAt.y - m.y;
          }
        } else if (pl.alive && dp < def.aggroRange) {
          tx = dxp / dp;
          ty = dyp / dp;
        } else if (atStore) {
          move = false;
          nearestOnRect(m.x, m.y, store, tmp);
          tx = tmp.x - m.x;
          ty = tmp.y - m.y;
        }
        if (move && !tx && !ty && !g.field.sample(m.x, m.y, tmp)) {
          nearestOnRect(m.x, m.y, store, tmp);
          tmp.x -= m.x;
          tmp.y -= m.y;
        }
        if (!tx && !ty) {
          tx = tmp.x;
          ty = tmp.y;
        }
        const len = Math.hypot(tx, ty) || 1;
        tx /= len;
        ty /= len;
        if (move) {
          m.x += tx * speed * dt;
          m.y += ty * speed * dt;
        }
        // Turn smoothly towards where we're going.
        const want = Math.atan2(ty, tx);
        let diff = want - m.heading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        m.heading += diff * Math.min(1, dt * 8);

        for (const r of g.solids) pushOutOfRect(m, m.radius, r);
        m.blockedBy = g.defenses.block(m);
        m.x = clamp(m.x, -40, g.map.width + 40);
        m.y = clamp(m.y, -40, g.map.height + 40);

        m.attackCd -= dt;
        const touching = pl.alive && dp < m.radius + pl.radius + 6;
        if (def.behavior === 'bomber') {
          if (touching || atStore || m.blockedBy >= 0) {
            this.kill(m);
            continue;
          }
        } else if (m.attackCd <= 0) {
          const cd = 1 / def.attackRate;
          if (shootAt && def.ranged) {
            const a = Math.atan2(shootAt.y - m.y, shootAt.x - m.x);
            const p = g.weapons.spawn('spit', true, m.x + Math.cos(a) * m.radius, m.y + Math.sin(a) * m.radius, a, def.ranged.projectileSpeed, def.ranged.range * 1.3, def.damage * m.damageMult);
            p.structureDamage = def.structureDamage * m.damageMult;
            audio.play('spit');
            if (shootAt !== pl) m.attackT = 1 / def.attackRate + 0.5;
            m.attackCd = cd;
            m.wobble = 1;
          } else if (def.behavior === 'melee') {
            if (touching) {
              g.damagePlayer(def.damage * m.damageMult);
              m.attackCd = cd;
              m.wobble = 1;
            } else if (m.blockedBy >= 0) {
              g.defenses.damageSide(m.blockedBy, def.structureDamage * m.damageMult, m.x, m.y);
              m.attackT = cd + 0.5;
              m.attackCd = cd;
              m.wobble = 1;
            } else if (atStore) {
              g.damageStation(def.structureDamage * m.damageMult, m.x, m.y);
              m.attackT = cd + 0.5;
              m.attackCd = cd;
              m.wobble = 1;
            }
          }
        }
      }

      // ---- sprite ----
      if (m.wobble > 0) m.wobble = Math.max(0, m.wobble - dt * 5);
      const breathe = frozen ? 0 : Math.sin(m.age * 9 + m.id) * 0.05;
      const s = 1 + m.wobble * 0.22;
      const sp = m.sprite;
      sp.setPosition(m.x, m.y).setRotation(m.heading).setScale(s + breathe, s - breathe);
      if (m.hitFlash > 0) sp.setTintFill(0xffffff);
      else if (frozen) sp.setTint(0x7fd0ff);
      else if (m.burnT > 0) sp.setTint(0xff9a50);
      else if (m.chill > 0.25) sp.setTint(0xbfe8ff);
      else sp.clearTint();

      if (m.hp < m.maxHp) {
        const w = def.boss ? 90 : m.radius * 2;
        const y = m.y - m.radius - (def.boss ? 16 : 10);
        this.hpGfx.fillStyle(0x10151a, 0.85).fillRect(m.x - w / 2 - 1, y - 1, w + 2, 6);
        this.hpGfx.fillStyle(def.boss ? 0xff5a3c : 0x7dff6b, 1).fillRect(m.x - w / 2, y, w * Math.max(0, m.hp / m.maxHp), 4);
      }
    }
  }
}
