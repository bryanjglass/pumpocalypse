import { describe, expect, it } from 'vitest';
import { GAS_STATION, solidRects } from '../../src/game/maps/gasStation';
import { FlowField } from '../../src/game/systems/FlowField';
import { distToRect, inRect, pushOutOfRect, segmentHitsRect } from '../../src/shared/math';

describe('flow field pathfinding', () => {
  const map = GAS_STATION;
  const solids = solidRects(map);
  const field = new FlowField(map.width, map.height, 40, solids, map.store);

  it('leads every spawn point to the station without walking through obstacles', () => {
    const dir = { x: 0, y: 0 };
    for (const spawn of map.spawns) {
      const pos = { x: spawn.x, y: spawn.y };
      let steps = 0;
      while (distToRect(pos.x, pos.y, map.store) > 70 && steps++ < 4000) {
        if (!field.sample(pos.x, pos.y, dir)) break;
        pos.x += dir.x * 8;
        pos.y += dir.y * 8;
        for (const r of solids) pushOutOfRect(pos, 10, r);
        expect(solids.some((r) => inRect(pos.x, pos.y, r))).toBe(false);
      }
      expect(distToRect(pos.x, pos.y, map.store)).toBeLessThanOrEqual(90);
    }
  });
});

describe('geometry helpers', () => {
  const r = { x: 10, y: 10, w: 20, h: 20 };
  it('pushes circles out of rectangles', () => {
    const p = { x: 8, y: 20 };
    expect(pushOutOfRect(p, 5, r)).toBe(true);
    expect(p.x).toBeCloseTo(5);
    const inside = { x: 12, y: 20 };
    pushOutOfRect(inside, 5, r);
    expect(inside.x).toBe(5);
    expect(pushOutOfRect({ x: 100, y: 100 }, 5, r)).toBe(false);
  });
  it('detects blocked lines of sight', () => {
    expect(segmentHitsRect(0, 20, 50, 20, r)).toBe(true);
    expect(segmentHitsRect(0, 0, 50, 5, r)).toBe(false);
    expect(segmentHitsRect(0, 40, 9, 0, r)).toBe(false);
  });
});
