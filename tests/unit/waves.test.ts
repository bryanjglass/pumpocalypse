import { describe, expect, it } from 'vitest';
import { MONSTER_BY_ID, WAVES } from '../../src/shared/config';
import { mulberry32 } from '../../src/shared/math';
import { buildWave, isBossWave, waveClearBonus } from '../../src/game/systems/WaveSystem';

const types = (wave: number) => new Set(buildWave(wave, WAVES, 9, mulberry32(wave)).spawns.map((s) => s.type));

describe('wave builder', () => {
  it('starts with grunts only', () => {
    expect([...types(1)]).toEqual(['grunt']);
  });

  it('introduces monsters on the designed schedule', () => {
    expect(types(4).has('brute')).toBe(false);
    expect(buildWave(2, WAVES, 9).introduces).toContain('runner');
    expect(buildWave(6, WAVES, 9).introduces).toEqual(expect.arrayContaining(['brute', 'spitter']));
    expect(buildWave(11, WAVES, 9).introduces).toContain('boomer');
    for (const t of types(10)) expect(['grunt', 'runner', 'brute', 'spitter', 'tank']).toContain(t);
  });

  it('sends a Tank every fifth wave, and more of them later', () => {
    const tanks = (w: number) => buildWave(w, WAVES, 9, mulberry32(1)).spawns.filter((s) => s.type === 'tank').length;
    expect(isBossWave(5, WAVES)).toBe(true);
    expect(isBossWave(6, WAVES)).toBe(false);
    expect(tanks(4)).toBe(0);
    expect(tanks(5)).toBe(1);
    expect(tanks(10)).toBe(2);
    expect(tanks(20)).toBeGreaterThan(tanks(10));
  });

  it('gets harder every wave', () => {
    let prev = buildWave(1, WAVES, 9, mulberry32(1));
    for (let w = 2; w <= 30; w++) {
      const next = buildWave(w, WAVES, 9, mulberry32(1));
      const regular = (p: typeof next) => p.spawns.filter((s) => s.type !== 'tank').length;
      expect(regular(next)).toBeGreaterThan(regular(prev));
      expect(next.hpMult).toBeGreaterThan(prev.hpMult);
      expect(next.damageMult).toBeGreaterThan(prev.damageMult);
      expect(waveClearBonus(w, WAVES)).toBeGreaterThan(waveClearBonus(w - 1, WAVES));
      prev = next;
    }
  });

  it('only schedules known monsters at valid spawn points, in time order', () => {
    for (const w of [1, 7, 15, 25]) {
      const plan = buildWave(w, WAVES, 9, mulberry32(w));
      let t = 0;
      for (const s of plan.spawns) {
        expect(MONSTER_BY_ID[s.type]).toBeDefined();
        expect(s.spawn).toBeGreaterThanOrEqual(0);
        expect(s.spawn).toBeLessThan(9);
        expect(s.time).toBeGreaterThanOrEqual(t);
        t = s.time;
      }
    }
  });

  it('is deterministic for a given seed', () => {
    expect(buildWave(8, WAVES, 9, mulberry32(5))).toEqual(buildWave(8, WAVES, 9, mulberry32(5)));
  });
});
