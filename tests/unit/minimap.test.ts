import { describe, expect, it } from 'vitest';
import { GAS_STATION } from '../../src/game/maps/gasStation';
import { healthColor, makeProjection } from '../../src/shared/minimap';

describe('minimap projection', () => {
  const map = GAS_STATION;

  it('fits the whole map inside the view at one uniform scale', () => {
    const p = makeProjection(map.width, map.height, 190, 190 / (map.width / map.height));
    expect(p.x(0)).toBeCloseTo(0);
    expect(p.y(0)).toBeCloseTo(0);
    expect(p.x(map.width)).toBeCloseTo(190);
    expect(p.y(map.height)).toBeCloseTo(190 * (map.height / map.width));
  });

  it('letterboxes and centres when the view has a different shape', () => {
    const p = makeProjection(2000, 1000, 100, 100);
    expect(p.scale).toBeCloseTo(0.05);
    expect(p.x(1000)).toBeCloseTo(50);
    expect(p.y(0)).toBeCloseTo(25);
    expect(p.y(1000)).toBeCloseTo(75);
  });

  it('keeps every spawn point and the store on the map', () => {
    const p = makeProjection(map.width, map.height, 108, 74);
    for (const s of [...map.spawns, map.playerStart, { x: map.store.x, y: map.store.y }]) {
      expect(p.x(s.x)).toBeGreaterThanOrEqual(0);
      expect(p.x(s.x)).toBeLessThanOrEqual(108);
      expect(p.y(s.y)).toBeGreaterThanOrEqual(0);
      expect(p.y(s.y)).toBeLessThanOrEqual(74);
    }
  });

  it('colours health from green to red', () => {
    expect(healthColor(1)).toBe('rgb(0,220,60)');
    expect(healthColor(0.5)).toBe('rgb(255,220,60)');
    expect(healthColor(0)).toBe('rgb(255,0,60)');
    expect(healthColor(7)).toBe(healthColor(1));
  });
});
