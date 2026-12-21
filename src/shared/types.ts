export type WeaponEffect =
  | { type: 'burn'; dps: number; duration: number }
  | { type: 'freeze'; chill: number; freezeTime: number }
  | { type: 'chain'; jumps: number; jumpRange: number; falloff: number }
  | { type: 'explode'; radius: number }
  | { type: 'pool'; explodeRadius: number; radius: number; dps: number; duration: number };

export type ProjectileKind = 'bullet' | 'pellet' | 'flame' | 'rocket' | 'ice' | 'bolt' | 'glob' | 'spit';

export interface WeaponDef {
  id: string;
  name: string;
  desc: string;
  cost: number;
  damage: number;
  /** shots per second */
  fireRate: number;
  range: number;
  magSize: number;
  /** -1 = unlimited reserve ammunition */
  reserveMax: number;
  ammoPackCost: number;
  reloadTime: number;
  projectileSpeed: number;
  /** total spread cone in degrees */
  spread: number;
  pellets: number;
  pierce: number;
  moveMult: number;
  projectile: ProjectileKind;
  color: string;
  sound: string;
  effect?: WeaponEffect;
}

export interface MonsterDef {
  id: string;
  name: string;
  behavior: 'melee' | 'ranged' | 'bomber';
  hp: number;
  speed: number;
  radius: number;
  damage: number;
  structureDamage: number;
  /** attacks per second */
  attackRate: number;
  reward: number;
  score: number;
  color: string;
  aggroRange: number;
  lightSensitivity: number;
  jumpsBarricades?: boolean;
  boss?: boolean;
  ranged?: { range: number; projectileSpeed: number };
  explode?: { radius: number; damage: number; structureDamage: number; monsterDamage: number };
}

export interface WaveConfig {
  prepTime: number;
  baseCount: number;
  countPerWave: number;
  countGrowth: number;
  hpGrowth: number;
  damageGrowth: number;
  speedGrowth: number;
  maxSpeedBonus: number;
  spawnInterval: number;
  spawnIntervalDecay: number;
  spawnIntervalMin: number;
  maxAlive: number;
  bossEvery: number;
  boss: string;
  extremeFrom: number;
  extremeHpBonus: number;
  waveClearBonus: number;
  waveClearBonusPerWave: number;
  types: { id: string; from: number; weight: number; weightPerWave: number }[];
}

export interface UpgradeDef {
  id: string;
  name: string;
  category: 'station' | 'player';
  icon: string;
  desc: string;
  /** 0 = repeatable without limit */
  maxLevel: number;
  baseCost: number;
  costGrowth: number;
  values: Record<string, number>;
}

export interface Settings {
  music: number;
  sfx: number;
  shake: number;
  autoAim: boolean;
  minimap: boolean;
}

export interface ScoreEntry {
  score: number;
  wave: number;
  kills: number;
  date: string;
}

export interface SlotView {
  id: string;
  name: string;
  color: string;
  mag: number;
  magSize: number;
  /** -1 = unlimited */
  reserve: number;
}

export interface Hud {
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnT: number;
  stationHp: number;
  stationMaxHp: number;
  stationAlert: boolean;
  cash: number;
  score: number;
  wave: number;
  phase: 'idle' | 'combat' | 'prep' | 'over';
  prepT: number;
  remaining: number;
  slot: number;
  slots: (SlotView | null)[];
  reload: number;
  dodge: number;
  interact: string | null;
  boss: number | null;
  banner: { id: number; text: string; sub: string } | null;
}

export interface RunSnapshot {
  cash: number;
  wave: number;
  stationHp: number;
  stationMaxHp: number;
  upgrades: Record<string, number>;
  weapons: Record<string, { mag: number; reserve: number }>;
  loadout: (string | null)[];
  slot: number;
}

export interface Summary {
  score: number;
  wave: number;
  kills: number;
  bossKills: number;
  time: number;
  rank: number;
}
