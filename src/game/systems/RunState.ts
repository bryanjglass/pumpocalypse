import { BALANCE, UPGRADE_BY_ID, WEAPON_BY_ID, upgradeCost } from '../../shared/config';
import type { RunSnapshot, UpgradeDef, WeaponDef } from '../../shared/types';

export interface OwnedWeapon {
  mag: number;
  reserve: number;
}

/**
 * Economy, inventory and station health for one run. Pure TypeScript (no
 * Phaser) so the shop rules can be unit tested.
 */
export class RunState {
  cash = BALANCE.startCash;
  score = 0;
  kills = 0;
  bossKills = 0;
  wave = 0;
  time = 0;
  stationHp = BALANCE.stationHp;
  upgrades: Record<string, number> = {};
  weapons: Record<string, OwnedWeapon> = {};
  loadout: (string | null)[] = Array(BALANCE.slots).fill(null);
  slot = 0;

  constructor() {
    this.grantWeapon('pistol');
    this.loadout[0] = 'pistol';
  }

  level(id: string) {
    return this.upgrades[id] ?? 0;
  }
  value(id: string, key: string) {
    return this.level(id) * (UPGRADE_BY_ID[id].values[key] ?? 0);
  }

  get stationMaxHp() {
    return BALANCE.stationHp + this.value('walls', 'hp');
  }
  get playerMaxHp() {
    return BALANCE.playerHp + this.value('armor', 'hp');
  }
  get playerSpeed() {
    return BALANCE.playerSpeed * (1 + this.value('sneakers', 'speed'));
  }
  get respawnTime() {
    return BALANCE.respawnTime - this.value('respawn', 'seconds');
  }

  // ---- upgrades -----------------------------------------------------------

  upgradeCost(id: string) {
    return upgradeCost(UPGRADE_BY_ID[id], this.level(id));
  }
  isMaxed(def: UpgradeDef) {
    return def.maxLevel > 0 && this.level(def.id) >= def.maxLevel;
  }
  canBuyUpgrade(id: string) {
    const def = UPGRADE_BY_ID[id];
    if (!def || this.isMaxed(def) || this.cash < this.upgradeCost(id)) return false;
    if (id === 'repair' && this.stationHp >= this.stationMaxHp) return false;
    return true;
  }
  buyUpgrade(id: string) {
    if (!this.canBuyUpgrade(id)) return false;
    this.cash -= this.upgradeCost(id);
    if (id === 'repair') {
      this.stationHp = Math.min(this.stationMaxHp, this.stationHp + this.stationMaxHp * UPGRADE_BY_ID.repair.values.fraction);
      return true;
    }
    this.upgrades[id] = this.level(id) + 1;
    // New walls arrive already standing.
    if (id === 'walls') this.stationHp += UPGRADE_BY_ID.walls.values.hp;
    return true;
  }

  // ---- weapons ------------------------------------------------------------

  private grantWeapon(id: string) {
    const def = WEAPON_BY_ID[id];
    this.weapons[id] = { mag: def.magSize, reserve: def.reserveMax < 0 ? -1 : Math.round(def.reserveMax / 2) };
  }
  owns(id: string) {
    return !!this.weapons[id];
  }
  canBuyWeapon(id: string) {
    const def = WEAPON_BY_ID[id];
    return !!def && !this.owns(id) && this.cash >= def.cost;
  }
  /** Buys a weapon and puts it in `slot` (or the first free slot). Slot 0 always keeps the pistol. */
  buyWeapon(id: string, slot = -1) {
    if (!this.canBuyWeapon(id)) return false;
    this.cash -= WEAPON_BY_ID[id].cost;
    this.grantWeapon(id);
    this.equip(id, slot);
    return true;
  }
  equip(id: string, slot = -1) {
    if (!this.owns(id) || id === 'pistol') return false;
    const current = this.loadout.indexOf(id);
    if (slot < 1 || slot >= this.loadout.length) {
      if (current >= 0) return true;
      const free = this.loadout.indexOf(null);
      slot = free >= 0 ? free : this.slot > 0 ? this.slot : this.loadout.length - 1;
    }
    if (current >= 0) this.loadout[current] = this.loadout[slot];
    this.loadout[slot] = id;
    return true;
  }
  canBuyAmmo(id: string) {
    const def = WEAPON_BY_ID[id];
    const w = this.weapons[id];
    return !!w && def.reserveMax > 0 && w.reserve < def.reserveMax && this.cash >= def.ammoPackCost;
  }
  /** One pack is half of the weapon's maximum reserve. */
  buyAmmo(id: string) {
    if (!this.canBuyAmmo(id)) return false;
    const def = WEAPON_BY_ID[id];
    this.cash -= def.ammoPackCost;
    const w = this.weapons[id];
    w.reserve = Math.min(def.reserveMax, w.reserve + Math.ceil(def.reserveMax / 2));
    return true;
  }
  refillAllAmmo() {
    for (const [id, w] of Object.entries(this.weapons)) {
      const def = WEAPON_BY_ID[id];
      w.mag = def.magSize;
      if (def.reserveMax > 0) w.reserve = def.reserveMax;
    }
  }

  selectSlot(i: number) {
    if (i < 0 || i >= this.loadout.length || !this.loadout[i] || i === this.slot) return false;
    this.slot = i;
    return true;
  }
  cycleSlot(dir: number) {
    const n = this.loadout.length;
    for (let k = 1; k < n; k++) {
      const i = (this.slot + dir * k + n * k) % n;
      if (this.loadout[i]) return this.selectSlot(i);
    }
    return false;
  }
  get currentDef(): WeaponDef {
    return WEAPON_BY_ID[this.loadout[this.slot] ?? 'pistol'];
  }
  get current(): OwnedWeapon {
    return this.weapons[this.loadout[this.slot] ?? 'pistol'];
  }
  canReload() {
    const w = this.current;
    return w.mag < this.currentDef.magSize && w.reserve !== 0;
  }
  finishReload() {
    const def = this.currentDef;
    const w = this.current;
    const need = def.magSize - w.mag;
    const take = w.reserve < 0 ? need : Math.min(need, w.reserve);
    w.mag += take;
    if (w.reserve > 0) w.reserve -= take;
  }

  snapshot(): RunSnapshot {
    return {
      cash: this.cash,
      wave: this.wave,
      stationHp: this.stationHp,
      stationMaxHp: this.stationMaxHp,
      upgrades: { ...this.upgrades },
      weapons: Object.fromEntries(Object.entries(this.weapons).map(([k, v]) => [k, { ...v }])),
      loadout: [...this.loadout],
      slot: this.slot,
    };
  }
}
