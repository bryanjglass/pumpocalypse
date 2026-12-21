import Phaser from 'phaser';
import { useGameStore } from '../../app/stores/gameStore';
import { BALANCE, MONSTER_BY_ID, WAVES, WEAPON_BY_ID, hex } from '../../shared/config';
import { clamp, inRect, mulberry32, pushOutOfRect, segmentHitsRect, type Rect } from '../../shared/math';
import type { Hud, SlotView } from '../../shared/types';
import { Player } from '../entities/Player';
import { InputController, type Intent } from '../input/InputController';
import { GAS_STATION, solidRects } from '../maps/gasStation';
import { MonsterSystem } from '../monsters/MonsterSystem';
import { audio } from '../systems/AudioSystem';
import { Defenses } from '../systems/Defenses';
import { Effects } from '../systems/Effects';
import { FlowField } from '../systems/FlowField';
import { RunState } from '../systems/RunState';
import { createTextures } from '../systems/Textures';
import { buildWave, waveClearBonus, type WavePlan } from '../systems/WaveSystem';
import { WeaponSystem } from '../weapons/WeaponSystem';

/**
 * The real-time simulation. Phaser owns everything that moves; React only
 * sees HUD snapshots pushed into the Zustand store and calls the public
 * methods below (startRun, buyUpgrade, closeShop, ...).
 */
export class GameScene extends Phaser.Scene {
  readonly map = GAS_STATION;
  solids: Rect[] = solidRects(this.map);
  field!: FlowField;
  run = new RunState();
  player!: Player;
  monsters!: MonsterSystem;
  weapons!: WeaponSystem;
  defenses!: Defenses;
  fx!: Effects;
  mode: Hud['phase'] = 'idle';

  private controls!: InputController;
  private plan: WavePlan | null = null;
  private spawnIdx = 0;
  private waveT = 0;
  private prepT = 0;
  private shopT = -1;
  private overT = -1;
  private hudT = 0;
  private alertT = 0;
  private banner: Hud['banner'] = null;
  private bannerId = 0;
  private camX = 0;
  private camY = 0;
  private scorch!: Phaser.GameObjects.Rectangle;
  private lastHurtSound = 0;

  constructor() {
    super('game');
  }

  create() {
    const map = this.map;
    createTextures(this, map);
    this.field = new FlowField(map.width, map.height, 40, this.solids, map.store);

    this.add.image(0, 0, 'ground').setOrigin(0).setDepth(0);
    const { store, canopy } = map;
    this.scorch = this.add.rectangle(store.x, store.y, store.w, store.h, 0x0a0a0a, 0).setOrigin(0).setDepth(0.5);
    // Pools of light: shop windows and the pump canopy.
    this.add.image(store.x + store.w / 2, store.y + store.h + 30, 'glow').setBlendMode('ADD').setTint(0xffe9a0).setAlpha(0.3).setScale(2.6, 1).setDepth(3);
    this.add.image(canopy.x + canopy.w / 2, canopy.y + canopy.h / 2, 'glow').setBlendMode('ADD').setTint(0xfff3d0).setAlpha(0.3).setScale(2.6, 1.6).setDepth(3);
    this.add.image(canopy.x + canopy.w / 2, canopy.y + canopy.h / 2, 'canopy').setDepth(20).setAlpha(0.38);

    // Woods around the edge of the map hide the spawn points.
    const rnd = mulberry32(42);
    for (let i = 0; i < 260; i++) {
      const x = rnd() * map.width;
      const y = rnd() * map.height;
      const edge = Math.min(x, y, map.width - x, map.height - y);
      if (edge > 60 + rnd() * 170 || map.roads.some((r) => inRect(x, y, r, 50)) || inRect(x, y, map.lot, 60)) continue;
      this.add.image(x, y, rnd() < 0.5 ? 'tree0' : 'tree1').setDepth(22).setAlpha(0.86).setRotation(rnd() * 6).setScale(0.8 + rnd() * 0.5);
    }

    this.fx = new Effects(this, map);
    this.player = new Player(this);
    this.monsters = new MonsterSystem(this);
    this.weapons = new WeaponSystem(this);
    this.defenses = new Defenses(this);
    this.controls = new InputController(this);

    this.cameras.main.setBounds(0, 0, map.width, map.height);
    this.scale.on('resize', this.layout, this);
    this.layout();
    this.events.on('resume', () => this.input.keyboard?.resetKeys());
    this.toMenu();
    (window as unknown as { __pump?: GameScene }).__pump = this;
  }

  private layout() {
    const { width, height } = this.scale;
    this.cameras.main.setZoom(clamp(Math.max(width / 1250, height / 720), 0.4, 1.6));
  }

  // ---- lifecycle (called from React) ---------------------------------------

  toMenu() {
    this.mode = 'idle';
    this.plan = null;
    this.monsters.reset();
    this.weapons.reset();
    this.fx.reset();
    this.run = new RunState();
    this.defenses.refresh();
    this.defenses.onWaveStart();
    this.player.alive = false;
    this.player.sync(0);
    this.player.ghost.setVisible(false);
    this.scorch.setAlpha(0);
    this.camX = this.map.store.x + this.map.store.w / 2;
    this.camY = this.map.store.y + 260;
    audio.intense = false;
    if (this.scene.isPaused()) this.scene.resume();
    this.syncHud();
  }

  startRun() {
    this.toMenu();
    const p = this.player;
    p.x = this.map.playerStart.x;
    p.y = this.map.playerStart.y;
    p.maxHp = p.hp = this.run.playerMaxHp;
    p.alive = true;
    p.angle = Math.PI / 2;
    p.invulnT = p.dodgeT = p.dodgeCd = p.fireCd = p.reloadT = p.respawnT = 0;
    this.camX = p.x;
    this.camY = p.y;
    this.mode = 'prep';
    this.prepT = 4;
    this.shopT = -1;
    this.overT = -1;
    this.prepareWave(1);
    this.showBanner('Defend the station!', 'They come at nightfall');
    audio.unlock();
    audio.startMusic();
    this.syncHud();
  }

  pause() {
    if (useGameStore.getState().screen !== 'playing' || this.mode === 'idle' || this.mode === 'over') return;
    useGameStore.setState({ screen: 'paused' });
    this.scene.pause();
  }

  resume() {
    useGameStore.setState({ screen: 'playing' });
    this.scene.resume();
  }

  openShop() {
    if (this.mode !== 'prep') return;
    this.shopT = -1;
    this.pushRun();
    this.syncHud();
    useGameStore.setState({ screen: 'shop' });
    this.scene.pause();
  }

  closeShop(startNow: boolean) {
    this.resume();
    if (startNow) this.startWave();
  }

  buyUpgrade(id: string) {
    return this.purchase(this.run.buyUpgrade(id), () => {
      this.defenses.refresh();
      this.player.maxHp = this.run.playerMaxHp;
      if (id === 'armor') this.player.hp = Math.min(this.player.maxHp, this.player.hp + 25);
    });
  }
  buyWeapon(id: string, slot: number) {
    return this.purchase(this.run.buyWeapon(id, slot));
  }
  buyAmmo(id: string) {
    return this.purchase(this.run.buyAmmo(id));
  }
  equipWeapon(id: string, slot: number) {
    const ok = this.run.equip(id, slot);
    if (ok) audio.play('click');
    this.pushRun();
    return ok;
  }
  selectSlot(i: number) {
    if (this.run.selectSlot(i)) {
      this.player.reloadT = 0;
      audio.play('click');
    }
    this.pushRun();
    this.syncHud();
  }

  private purchase(ok: boolean, then?: () => void) {
    audio.play(ok ? 'buy' : 'deny');
    if (ok) then?.();
    this.pushRun();
    this.syncHud();
    return ok;
  }

  private pushRun() {
    useGameStore.setState({ run: this.run.snapshot() });
  }

  showBanner(text: string, sub = '') {
    this.banner = { id: ++this.bannerId, text, sub };
  }

  // ---- waves ---------------------------------------------------------------

  startWave() {
    if (this.mode !== 'prep') return;
    const run = this.run;
    run.wave++;
    if (this.plan?.wave !== run.wave) this.prepareWave(run.wave);
    const plan = this.plan!;
    this.waveT = 0;
    this.shopT = -1;
    this.mode = 'combat';
    this.defenses.onWaveStart();
    audio.intense = true;
    const fresh = plan.introduces.map((id) => MONSTER_BY_ID[id]?.name).filter(Boolean);
    const sub = plan.isBoss ? 'Boss incoming!' : fresh.length ? `New: ${fresh.join(' & ')}s` : '';
    this.showBanner(`Wave ${run.wave}`, sub);
    audio.play(plan.isBoss ? 'boss' : 'wave');
    this.syncHud();
  }

  /**
   * Builds the spawn schedule ahead of time, so the minimap can show where the
   * next wave will come from while the player is still preparing.
   */
  private prepareWave(wave: number) {
    this.plan = buildWave(wave, WAVES, this.map.spawns.length);
    this.spawnIdx = 0;
  }

  /** Marks which of the map's spawn points still have monsters queued. Returns true if any do. */
  pendingSpawns(out: boolean[]) {
    out.fill(false);
    if (!this.plan || (this.mode !== 'combat' && this.mode !== 'prep')) return false;
    const spawns = this.plan.spawns;
    for (let i = this.spawnIdx; i < spawns.length; i++) out[spawns[i].spawn] = true;
    return this.spawnIdx < spawns.length;
  }

  private updateWave(dt: number) {
    const plan = this.plan!;
    this.waveT += dt;
    while (this.spawnIdx < plan.spawns.length && plan.spawns[this.spawnIdx].time <= this.waveT && this.monsters.alive < WAVES.maxAlive) {
      const s = plan.spawns[this.spawnIdx++];
      const at = this.map.spawns[s.spawn];
      this.monsters.spawn(s.type, at.x, at.y, plan);
    }
    if (this.spawnIdx >= plan.spawns.length && this.monsters.alive === 0) this.waveCleared();
  }

  private waveCleared() {
    const run = this.run;
    const bonus = waveClearBonus(run.wave, WAVES) + run.value('fuel', 'income');
    run.cash += bonus;
    run.score += BALANCE.score.wave + Math.round((run.stationHp / run.stationMaxHp) * BALANCE.score.stationHealth);
    // A breather: patch the survivor up between waves.
    if (this.player.alive) this.player.hp = this.player.maxHp;
    this.mode = 'prep';
    this.prepareWave(run.wave + 1);
    this.prepT = WAVES.prepTime;
    this.shopT = 1.8;
    audio.intense = false;
    audio.play('clear');
    this.showBanner(`Wave ${run.wave} cleared!`, `+$${bonus}`);
  }

  /** Line of sight between two points (walls and cars block it). */
  canSee(x0: number, y0: number, x1: number, y1: number) {
    for (const r of this.solids) if (segmentHitsRect(x0, y0, x1, y1, r)) return false;
    return true;
  }

  // ---- damage --------------------------------------------------------------

  damageStation(amount: number, x: number, y: number) {
    if (this.mode !== 'combat' || amount <= 0) return;
    const run = this.run;
    run.stationHp -= amount;
    this.alertT = 1.5;
    audio.play('station');
    this.fx.spark(x, y, 3);
    this.fx.shake(0.0025, 90);
    if (run.stationHp <= 0) {
      run.stationHp = 0;
      this.mode = 'over';
      this.overT = 2.2;
      audio.intense = false;
      audio.play('gameover');
      this.showBanner('The station has fallen', '');
    }
  }

  damagePlayer(amount: number) {
    const p = this.player;
    if (!p.alive || p.invulnT > 0 || p.dodgeT > 0 || this.mode === 'over') return;
    p.hp -= amount;
    if (this.time.now - this.lastHurtSound > 120) {
      audio.play('hurt');
      this.lastHurtSound = this.time.now;
    }
    this.fx.shake(0.006, 120);
    this.fx.hit(p.x, p.y, 0xff4040);
    if (p.hp <= 0) {
      p.hp = 0;
      p.alive = false;
      p.respawnT = this.run.respawnTime;
      p.reloadT = 0;
      this.fx.splat(p.x, p.y, 0xd63a2a, 16);
      this.showBanner('You got munched!', 'The station is undefended');
    }
  }

  // ---- frame ---------------------------------------------------------------

  update(time: number, delta: number) {
    const dt = Math.min(0.05, delta / 1000);
    const cam = this.cameras.main;

    if (this.mode === 'idle') {
      const t = time / 1000;
      cam.centerOn(this.camX + Math.sin(t * 0.25) * 160, this.camY + Math.cos(t * 0.19) * 70);
      this.fx.update(dt);
      return;
    }

    this.run.time += this.mode === 'over' ? 0 : dt;
    const store = useGameStore.getState();
    const p = this.player;
    const intent = this.controls.read(p.x, p.y, store.touch);

    if (this.mode !== 'over') this.updatePlayer(dt, intent, store.settings.autoAim, store.touch);
    if (this.mode === 'combat') this.updateWave(dt);
    else if (this.mode === 'prep') {
      this.prepT -= dt;
      if (this.shopT > 0 && (this.shopT -= dt) <= 0) {
        this.openShop();
        return;
      }
      if (this.prepT <= 0 || intent.startWave) this.startWave();
    }

    this.monsters.update(dt);
    this.weapons.update(dt);
    this.defenses.update(dt);
    this.fx.update(dt);
    p.sync(time);

    // Station looks worse as it takes damage.
    const frac = this.run.stationHp / this.run.stationMaxHp;
    this.scorch.setAlpha((1 - frac) * 0.5);
    const s = this.map.store;
    if (frac < 0.5 && Math.random() < dt * (frac < 0.25 ? 14 : 5)) {
      const x = s.x + Math.random() * s.w;
      const y = s.y + Math.random() * s.h;
      this.fx.puff(x, y);
      if (frac < 0.25) this.fx.flames(x, y, 1);
    }
    if (this.mode === 'over') {
      if (Math.random() < dt * 9) {
        this.fx.explosion(s.x + Math.random() * s.w, s.y + Math.random() * s.h, 90 + Math.random() * 60);
        audio.play('explode');
      }
      if ((this.overT -= dt) <= 0) {
        this.finishRun();
        return;
      }
    }

    // Camera: follow the player, leaning towards where they aim.
    const lead = p.alive ? 60 : 0;
    const tx = p.x + Math.cos(p.angle) * lead;
    const ty = p.y + Math.sin(p.angle) * lead;
    const k = Math.min(1, dt * 6);
    this.camX += (tx - this.camX) * k;
    this.camY += (ty - this.camY) * k;
    cam.centerOn(this.camX, this.camY);

    if (this.alertT > 0) this.alertT -= dt;
    if ((this.hudT -= dt) <= 0) {
      this.hudT = 0.1;
      this.syncHud();
    }
  }

  private updatePlayer(dt: number, it: Intent, autoAim: boolean, touch: boolean) {
    const p = this.player;
    const run = this.run;
    if (!p.alive) {
      if ((p.respawnT -= dt) <= 0) {
        p.alive = true;
        p.x = this.map.playerStart.x;
        p.y = this.map.playerStart.y;
        p.hp = p.maxHp;
        p.invulnT = 2;
        p.dodgeT = 0;
        audio.play('heal');
      }
      return;
    }

    if (it.slot >= 0 ? run.selectSlot(it.slot) : it.cycle ? run.cycleSlot(it.cycle) : false) {
      p.reloadT = 0;
      p.fireCd = Math.max(p.fireCd, 0.12);
      audio.play('click');
    }
    const def = run.currentDef;
    const w = run.current;

    // --- movement & dodge ---
    if (p.invulnT > 0) p.invulnT -= dt;
    if (p.dodgeCd > 0) p.dodgeCd -= dt;
    if (it.dodge && p.dodgeCd <= 0 && p.dodgeT <= 0) {
      const moving = it.moveX || it.moveY;
      const a = moving ? Math.atan2(it.moveY, it.moveX) : p.angle;
      p.dodgeX = Math.cos(a);
      p.dodgeY = Math.sin(a);
      p.dodgeT = BALANCE.dodgeTime;
      p.dodgeCd = BALANCE.dodgeCooldown;
      p.invulnT = Math.max(p.invulnT, BALANCE.dodgeTime + 0.1);
      audio.play('dodge');
      this.fx.puff(p.x, p.y, 3);
    }
    if (p.dodgeT > 0) {
      p.dodgeT -= dt;
      p.x += p.dodgeX * BALANCE.dodgeSpeed * dt;
      p.y += p.dodgeY * BALANCE.dodgeSpeed * dt;
    } else {
      const speed = run.playerSpeed * def.moveMult;
      p.x += it.moveX * speed * dt;
      p.y += it.moveY * speed * dt;
    }
    for (const r of this.solids) pushOutOfRect(p, p.radius, r);
    p.x = clamp(p.x, 110, this.map.width - 110);
    p.y = clamp(p.y, 110, this.map.height - 110);

    // --- aim ---
    let fire = it.fire;
    let aim = it.aim;
    if (autoAim && !fire) {
      const reach = def.range * (def.projectile === 'flame' ? 0.8 : 0.92);
      const target = this.monsters.nearest(p.x, p.y, Math.min(reach, 640), undefined, true);
      if (target) {
        aim = Math.atan2(target.y - p.y, target.x - p.x);
        fire = true;
      } else if (touch) aim = null;
    }
    if (aim !== null) p.angle = aim;
    else if (it.moveX || it.moveY) p.angle = Math.atan2(it.moveY, it.moveX);

    // --- interact ---
    if (it.interact) this.defenses.interaction()?.act();

    // --- reload & fire ---
    if (p.reloadT > 0) {
      if ((p.reloadT -= dt) <= 0) {
        run.finishReload();
        p.fireCd = 0;
      }
    } else if ((it.reload || w.mag <= 0) && run.canReload()) {
      p.reloadT = p.reloadTotal = def.reloadTime;
      audio.play('reload');
    }
    if (p.fireCd > 0) p.fireCd -= dt;
    if (fire && p.reloadT <= 0 && p.dodgeT <= 0) {
      let shots = 0;
      while (p.fireCd <= 0 && w.mag > 0 && shots < 3) {
        this.weapons.fire(def, p.x, p.y, p.angle);
        w.mag--;
        p.fireCd += 1 / def.fireRate;
        shots++;
      }
      if (w.mag <= 0 && w.reserve === 0 && p.fireCd <= 0) {
        audio.play('empty');
        p.fireCd = 0.3;
      }
    }
    if (p.fireCd < 0) p.fireCd = 0;
    p.gun.setTint(hex(def.color)).setScale(0.55 + Math.min(0.6, def.range / 1300), def.moveMult < 0.8 ? 1.5 : 1);
  }

  private finishRun() {
    const run = this.run;
    const rank = useGameStore.getState().addScore({ score: run.score, wave: run.wave, kills: run.kills, date: new Date().toISOString() });
    const summary = { score: run.score, wave: run.wave, kills: run.kills, bossKills: run.bossKills, time: run.time, rank };
    this.toMenu();
    useGameStore.setState({ screen: 'gameover', summary });
  }

  private syncHud() {
    const run = this.run;
    const p = this.player;
    const slots = run.loadout.map((id): SlotView | null => {
      if (!id) return null;
      const def = WEAPON_BY_ID[id];
      const w = run.weapons[id];
      return { id, name: def.name, color: def.color, mag: w.mag, magSize: def.magSize, reserve: w.reserve };
    });
    const boss = this.monsters.firstBoss();
    const left = this.plan && this.mode === 'combat' ? this.plan.spawns.length - this.spawnIdx + this.monsters.alive : 0;
    const hud: Hud = {
      hp: Math.ceil(p.hp),
      maxHp: p.maxHp,
      alive: p.alive || this.mode === 'idle',
      respawnT: p.respawnT,
      stationHp: Math.ceil(run.stationHp),
      stationMaxHp: run.stationMaxHp,
      stationAlert: this.alertT > 0,
      cash: run.cash,
      score: run.score,
      wave: run.wave,
      phase: this.mode,
      prepT: this.prepT,
      remaining: left,
      slot: run.slot,
      slots,
      reload: p.reloadT > 0 ? 1 - p.reloadT / p.reloadTotal : 0,
      dodge: clamp(1 - p.dodgeCd / BALANCE.dodgeCooldown, 0, 1),
      interact: this.mode === 'idle' ? null : (this.defenses.interaction()?.label ?? null),
      boss: boss ? boss.hp / boss.maxHp : null,
      banner: this.banner,
    };
    useGameStore.setState({ hud });
  }
}
