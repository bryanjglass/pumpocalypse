import weaponsJson from '../config/weapons.json';
import monstersJson from '../config/monsters.json';
import wavesJson from '../config/waves.json';
import upgradesJson from '../config/upgrades.json';
import type { MonsterDef, UpgradeDef, WaveConfig, WeaponDef } from './types';

export const WEAPONS = weaponsJson as WeaponDef[];
export const MONSTERS = monstersJson as MonsterDef[];
export const WAVES = wavesJson as WaveConfig;
export const UPGRADES = upgradesJson as UpgradeDef[];

const index = <T extends { id: string }>(list: T[]) => Object.fromEntries(list.map((d) => [d.id, d])) as Record<string, T>;

export const WEAPON_BY_ID = index(WEAPONS);
export const MONSTER_BY_ID = index(MONSTERS);
export const UPGRADE_BY_ID = index(UPGRADES);

export const hex = (color: string) => parseInt(color.slice(1), 16);

/** Tuning that isn't per-item. */
export const BALANCE = {
  startCash: 50,
  stationHp: 600,
  playerHp: 100,
  playerSpeed: 215,
  playerRadius: 15,
  respawnTime: 6,
  dodgeTime: 0.2,
  dodgeSpeed: 680,
  dodgeCooldown: 1.3,
  barrel: { radius: 150, damage: 240, playerDamage: 35 },
  score: { wave: 100, stationHealth: 100 },
  slots: 4,
};

export const upgradeCost = (def: UpgradeDef, level: number) => Math.round((def.baseCost * Math.pow(def.costGrowth, level)) / 5) * 5;
