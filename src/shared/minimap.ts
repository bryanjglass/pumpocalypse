/** Maps world coordinates onto a minimap of the given pixel size (uniform scale, centred). */
export interface Projection {
  scale: number;
  x: (worldX: number) => number;
  y: (worldY: number) => number;
}

export function makeProjection(worldW: number, worldH: number, viewW: number, viewH: number): Projection {
  const scale = Math.min(viewW / worldW, viewH / worldH);
  const ox = (viewW - worldW * scale) / 2;
  const oy = (viewH - worldH * scale) / 2;
  return { scale, x: (wx) => ox + wx * scale, y: (wy) => oy + wy * scale };
}

/** Barricade / health colour: green when full, through yellow, to red when nearly gone. */
export function healthColor(fraction: number) {
  const f = Math.max(0, Math.min(1, fraction));
  const r = Math.round(f > 0.5 ? 255 * (1 - f) * 2 : 255);
  const g = Math.round(f > 0.5 ? 220 : 220 * f * 2);
  return `rgb(${r},${g},60)`;
}
