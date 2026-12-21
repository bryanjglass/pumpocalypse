import type { WaveConfig } from '../../shared/types';

export interface SpawnEntry {
  type: string;
  /** seconds after the wave starts */
  time: number;
  /** index into the map's spawn points */
  spawn: number;
}

export interface WavePlan {
  wave: number;
  isBoss: boolean;
  spawns: SpawnEntry[];
  hpMult: number;
  damageMult: number;
  speedMult: number;
  /** Monster types appearing for the first time this wave. */
  introduces: string[];
}

export const isBossWave = (wave: number, cfg: WaveConfig) => wave % cfg.bossEvery === 0;

export function unlockedTypes(wave: number, cfg: WaveConfig) {
  return cfg.types.filter((t) => wave >= t.from);
}

/**
 * Builds the full spawn schedule for a wave. Pure and deterministic for a
 * given rng, so difficulty can be tuned (and tested) from waves.json alone.
 */
export function buildWave(wave: number, cfg: WaveConfig, spawnPoints: number, rng: () => number = Math.random): WavePlan {
  const boss = isBossWave(wave, cfg);
  const extreme = Math.max(0, wave - cfg.extremeFrom + 1);
  const count = Math.round((cfg.baseCount + cfg.countPerWave * (wave - 1)) * Math.pow(cfg.countGrowth, wave - 1));
  const hpMult = 1 + cfg.hpGrowth * (wave - 1) + cfg.extremeHpBonus * extreme * extreme * 0.5;
  const damageMult = 1 + cfg.damageGrowth * (wave - 1);
  const speedMult = 1 + Math.min(cfg.maxSpeedBonus, cfg.speedGrowth * (wave - 1));
  const interval = Math.max(cfg.spawnIntervalMin, cfg.spawnInterval * Math.pow(cfg.spawnIntervalDecay, wave - 1));

  const pool = unlockedTypes(wave, cfg).map((t) => ({ id: t.id, weight: t.weight + t.weightPerWave * (wave - t.from) }));
  const total = pool.reduce((s, t) => s + t.weight, 0);
  const pick = () => {
    let roll = rng() * total;
    for (const t of pool) {
      roll -= t.weight;
      if (roll <= 0) return t.id;
    }
    return pool[pool.length - 1].id;
  };

  // Early waves come from a couple of directions; later ones from everywhere.
  const active: number[] = [];
  const wanted = Math.min(spawnPoints, 2 + Math.floor(wave / 2));
  const all = Array.from({ length: spawnPoints }, (_, i) => i);
  while (active.length < wanted) active.push(all.splice(Math.floor(rng() * all.length), 1)[0]);
  const where = () => active[Math.floor(rng() * active.length)];

  const spawns: SpawnEntry[] = [];
  let t = 1;
  for (let i = 0; i < count; i++) {
    spawns.push({ type: pick(), time: t, spawn: where() });
    // Monsters arrive in clumps, which reads as a horde instead of a queue.
    t += rng() < 0.3 ? interval * 0.15 : interval * (0.7 + rng() * 0.6);
  }
  if (boss) {
    const bosses = 1 + Math.floor(wave / (cfg.bossEvery * 2));
    for (let b = 0; b < bosses; b++) {
      spawns.push({ type: cfg.boss, time: t * (0.25 + (0.5 * b) / bosses), spawn: where() });
    }
    spawns.sort((a, b) => a.time - b.time);
  }

  const introduces = cfg.types.filter((ty) => ty.from === wave).map((ty) => ty.id);
  if (boss && wave === cfg.bossEvery) introduces.push(cfg.boss);
  return { wave, isBoss: boss, spawns, hpMult, damageMult, speedMult, introduces };
}

export const waveClearBonus = (wave: number, cfg: WaveConfig) => cfg.waveClearBonus + cfg.waveClearBonusPerWave * wave;
