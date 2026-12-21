import type { Rect, Vec } from '../../shared/math';

/** Layout of the first map. Everything positional lives here so new maps are just data. */
export interface GameMap {
  width: number;
  height: number;
  store: Rect;
  /** Line of the barricade / electric fence ring around the store. */
  ring: Rect;
  lot: Rect;
  roads: Rect[];
  canopy: Rect;
  pumps: Rect[];
  cars: (Rect & { color: string })[];
  barrels: Vec[];
  spawns: Vec[];
  playerStart: Vec;
  door: Vec;
  medStation: Vec;
  ammoStation: Vec;
  turretSlots: Vec[];
}

export const GAS_STATION: GameMap = {
  width: 2200,
  height: 1500,
  store: { x: 860, y: 430, w: 480, h: 210 },
  ring: { x: 780, y: 350, w: 640, h: 370 },
  lot: { x: 600, y: 300, w: 1000, h: 720 },
  roads: [
    { x: 0, y: 1080, w: 2200, h: 170 },
    { x: 1700, y: 0, w: 150, h: 1080 },
  ],
  canopy: { x: 890, y: 780, w: 420, h: 170 },
  pumps: [
    { x: 985, y: 820, w: 30, h: 90 },
    { x: 1185, y: 820, w: 30, h: 90 },
  ],
  cars: [
    { x: 660, y: 470, w: 64, h: 120, color: '#7a8fa6' },
    { x: 690, y: 880, w: 124, h: 64, color: '#a6534a' },
    { x: 1480, y: 520, w: 64, h: 120, color: '#c9b458' },
    { x: 1400, y: 900, w: 124, h: 64, color: '#5a8f6a' },
    { x: 360, y: 1105, w: 130, h: 66, color: '#8b6fb0' },
    { x: 1900, y: 1160, w: 130, h: 66, color: '#b0b6bf' },
    { x: 1742, y: 250, w: 66, h: 130, color: '#4f6fa8' },
  ],
  barrels: [
    { x: 740, y: 760 },
    { x: 1460, y: 770 },
    { x: 640, y: 1040 },
    { x: 1560, y: 1040 },
    { x: 1100, y: 1030 },
    { x: 520, y: 600 },
    { x: 1660, y: 660 },
    { x: 1100, y: 250 },
  ],
  spawns: [
    { x: 20, y: 1165 },
    { x: 2180, y: 1165 },
    { x: 1775, y: 20 },
    { x: 1000, y: 20 },
    { x: 320, y: 30 },
    { x: 20, y: 520 },
    { x: 2180, y: 560 },
    { x: 560, y: 1480 },
    { x: 1400, y: 1480 },
  ],
  playerStart: { x: 1100, y: 690 },
  door: { x: 1100, y: 648 },
  medStation: { x: 940, y: 672 },
  ammoStation: { x: 1260, y: 672 },
  turretSlots: [
    { x: 800, y: 700 },
    { x: 1400, y: 700 },
    { x: 800, y: 370 },
    { x: 1400, y: 370 },
  ],
};

export const solidRects = (map: GameMap): Rect[] => [map.store, ...map.pumps, ...map.cars];
