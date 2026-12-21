import type Phaser from 'phaser';
import { MONSTERS } from '../../shared/config';
import { inRect, mulberry32, type Rect } from '../../shared/math';
import type { MonsterDef } from '../../shared/types';
import type { GameMap } from '../maps/gasStation';

/**
 * Every texture in the game is drawn here with the Canvas 2D API at boot, so
 * there are no image downloads. Swapping in real sprite sheets later only
 * means loading textures with the same keys.
 */
type Ctx = CanvasRenderingContext2D;
const INK = '#10151a';

function make(scene: Phaser.Scene, key: string, w: number, h: number, draw: (ctx: Ctx) => void) {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.createCanvas(key, Math.ceil(w), Math.ceil(h))!;
  draw(tex.getContext());
  tex.refresh();
}

function shade(color: string, amount: number) {
  const n = parseInt(color.slice(1), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(amount < 0 ? v * (1 + amount) : v + (255 - v) * amount)));
  return `rgb(${ch(n >> 16)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
}

function blob(ctx: Ctx, x: number, y: number, rx: number, ry: number, fill: string, line = 3) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (line) {
    ctx.lineWidth = line;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }
}

function rrect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string, line = 3) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (line) {
    ctx.lineWidth = line;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }
}

function eye(ctx: Ctx, x: number, y: number, r: number, pupil = '#10151a', white = '#fff') {
  blob(ctx, x, y, r, r, white, 2);
  blob(ctx, x + r * 0.35, y, r * 0.45, r * 0.45, pupil, 0);
}

function glow(ctx: Ctx, size: number, stops: [number, string][]) {
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, color] of stops) g.addColorStop(at, color);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
}

/** Monsters are drawn from above, facing right (+x), then rotated in game. */
function drawMonster(ctx: Ctx, def: MonsterDef, size: number) {
  const r = def.radius;
  const c = def.color;
  const dark = shade(c, -0.35);
  const light = shade(c, 0.3);
  ctx.translate(size / 2, size / 2);
  switch (def.id) {
    case 'grunt':
      blob(ctx, r * 0.95, -r * 0.7, r * 0.42, r * 0.34, dark);
      blob(ctx, r * 0.95, r * 0.7, r * 0.42, r * 0.34, dark);
      blob(ctx, 0, 0, r, r, c);
      blob(ctx, -r * 0.35, 0, r * 0.45, r * 0.6, dark, 0);
      eye(ctx, r * 0.42, -r * 0.36, r * 0.27, '#b3261e');
      eye(ctx, r * 0.42, r * 0.36, r * 0.22, '#b3261e');
      break;
    case 'runner':
      blob(ctx, r * 1.2, -r * 0.55, r * 0.5, r * 0.22, dark);
      blob(ctx, r * 1.2, r * 0.55, r * 0.5, r * 0.22, dark);
      blob(ctx, 0, 0, r * 1.1, r * 0.78, c);
      ctx.fillStyle = light;
      ctx.beginPath();
      ctx.moveTo(-r * 1.3, 0);
      ctx.lineTo(-r * 0.3, -r * 0.3);
      ctx.lineTo(-r * 0.3, r * 0.3);
      ctx.fill();
      eye(ctx, r * 0.55, -r * 0.3, r * 0.24, '#ffd400', '#2a1038');
      eye(ctx, r * 0.55, r * 0.3, r * 0.24, '#ffd400', '#2a1038');
      break;
    case 'brute':
      blob(ctx, r * 0.55, -r * 0.95, r * 0.5, r * 0.42, dark);
      blob(ctx, r * 0.55, r * 0.95, r * 0.5, r * 0.42, dark);
      blob(ctx, -r * 0.1, 0, r * 0.95, r * 1.05, c);
      blob(ctx, -r * 0.3, 0, r * 0.5, r * 0.7, dark, 0);
      blob(ctx, r * 0.45, 0, r * 0.5, r * 0.5, light);
      eye(ctx, r * 0.62, -r * 0.2, r * 0.13);
      eye(ctx, r * 0.62, r * 0.2, r * 0.13);
      ctx.fillStyle = '#f2ead8';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(r * 0.3, s * r * 0.45);
        ctx.lineTo(r * 0.75, s * r * 0.75);
        ctx.lineTo(r * 0.5, s * r * 0.4);
        ctx.fill();
        ctx.stroke();
      }
      break;
    case 'spitter':
      blob(ctx, 0, 0, r, r, c);
      for (const [x, y, s] of [[-0.5, -0.4, 0.2], [-0.3, 0.5, 0.16], [-0.7, 0.1, 0.13]]) blob(ctx, r * x, r * y, r * s, r * s, light, 0);
      blob(ctx, r * 0.6, 0, r * 0.42, r * 0.5, '#2c3a10');
      blob(ctx, r * 0.68, 0, r * 0.2, r * 0.28, '#9dff3c', 0);
      eye(ctx, r * 0.1, -r * 0.55, r * 0.22);
      eye(ctx, r * 0.1, r * 0.55, r * 0.22);
      break;
    case 'boomer': {
      const g = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r);
      g.addColorStop(0, '#ffd23c');
      g.addColorStop(1, c);
      blob(ctx, 0, 0, r, r, c);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r - 2, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.5;
        blob(ctx, Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, r * 0.2, r * 0.2, '#fff06a', 2);
      }
      eye(ctx, r * 0.4, -r * 0.3, r * 0.2);
      eye(ctx, r * 0.4, r * 0.3, r * 0.2);
      break;
    }
    case 'tank':
      ctx.fillStyle = '#4a5261';
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a - 0.16) * r * 0.9, Math.sin(a - 0.16) * r * 0.9);
        ctx.lineTo(Math.cos(a) * r * 1.22, Math.sin(a) * r * 1.22);
        ctx.lineTo(Math.cos(a + 0.16) * r * 0.9, Math.sin(a + 0.16) * r * 0.9);
        ctx.fill();
        ctx.stroke();
      }
      blob(ctx, r * 0.75, -r * 0.8, r * 0.36, r * 0.3, dark, 4);
      blob(ctx, r * 0.75, r * 0.8, r * 0.36, r * 0.3, dark, 4);
      blob(ctx, 0, 0, r, r, c, 4);
      blob(ctx, -r * 0.15, 0, r * 0.66, r * 0.66, dark, 3);
      blob(ctx, -r * 0.15, 0, r * 0.36, r * 0.36, c, 3);
      rrect(ctx, r * 0.35, -r * 0.42, r * 0.5, r * 0.84, 8, '#2b303a', 3);
      eye(ctx, r * 0.62, -r * 0.2, r * 0.13, '#fff', '#ff2a1a');
      eye(ctx, r * 0.62, r * 0.2, r * 0.13, '#fff', '#ff2a1a');
      break;
    default:
      blob(ctx, 0, 0, r, r, c);
      eye(ctx, r * 0.4, -r * 0.35, r * 0.25);
      eye(ctx, r * 0.4, r * 0.35, r * 0.25);
  }
}

function drawCar(ctx: Ctx, car: Rect & { color: string }) {
  const horizontal = car.w > car.h;
  ctx.save();
  ctx.translate(car.x + car.w / 2, car.y + car.h / 2);
  if (!horizontal) ctx.rotate(Math.PI / 2);
  const w = horizontal ? car.w : car.h;
  const h = horizontal ? car.h : car.w;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.roundRect(-w / 2 + 5, -h / 2 + 7, w, h, 14);
  ctx.fill();
  for (const x of [-w * 0.3, w * 0.3]) {
    rrect(ctx, x - 12, -h / 2 - 3, 24, 8, 3, '#15181c', 0);
    rrect(ctx, x - 12, h / 2 - 5, 24, 8, 3, '#15181c', 0);
  }
  rrect(ctx, -w / 2, -h / 2, w, h, 14, car.color);
  rrect(ctx, -w * 0.2, -h / 2 + 7, w * 0.42, h - 14, 8, shade(car.color, -0.25), 2);
  rrect(ctx, w * 0.1, -h / 2 + 9, w * 0.14, h - 18, 4, '#22303c', 2);
  rrect(ctx, -w * 0.26, -h / 2 + 10, w * 0.1, h - 20, 4, '#22303c', 2);
  ctx.strokeStyle = 'rgba(16,21,26,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(w * 0.32, -h * 0.3);
  ctx.lineTo(w * 0.42, h * 0.1);
  ctx.lineTo(w * 0.36, h * 0.3);
  ctx.stroke();
  ctx.restore();
}

function drawGround(ctx: Ctx, map: GameMap) {
  const rnd = mulberry32(7);
  const { width: W, height: H, lot, store } = map;
  ctx.fillStyle = '#1d3526';
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 900; i++) {
    const x = rnd() * W;
    const y = rnd() * H;
    ctx.fillStyle = rnd() < 0.5 ? 'rgba(52,92,58,0.5)' : 'rgba(14,30,22,0.5)';
    ctx.beginPath();
    ctx.ellipse(x, y, 10 + rnd() * 40, 6 + rnd() * 22, rnd() * 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Roads
  for (const r of map.roads) {
    ctx.fillStyle = '#2b2e36';
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeStyle = '#d9b93c';
    ctx.lineWidth = 5;
    ctx.setLineDash([36, 30]);
    ctx.beginPath();
    if (r.w > r.h) {
      ctx.moveTo(r.x, r.y + r.h / 2);
      ctx.lineTo(r.x + r.w, r.y + r.h / 2);
    } else {
      ctx.moveTo(r.x + r.w / 2, r.y);
      ctx.lineTo(r.x + r.w / 2, r.y + r.h);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Parking lot + driveways to the roads
  ctx.fillStyle = '#3a3d47';
  ctx.beginPath();
  ctx.roundRect(lot.x, lot.y, lot.w, lot.h, 40);
  ctx.fill();
  ctx.fillRect(lot.x + 120, lot.y + lot.h - 20, 220, 90);
  ctx.fillRect(lot.x + lot.w - 340, lot.y + lot.h - 20, 220, 90);
  ctx.fillRect(lot.x + lot.w - 20, 560, 130, 170);
  for (let i = 0; i < 260; i++) {
    ctx.fillStyle = rnd() < 0.5 ? 'rgba(20,22,28,0.35)' : 'rgba(90,94,104,0.18)';
    const x = lot.x + rnd() * lot.w;
    const y = lot.y + rnd() * lot.h;
    ctx.beginPath();
    ctx.ellipse(x, y, 4 + rnd() * 22, 3 + rnd() * 10, rnd() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(230,230,220,0.55)';
  ctx.lineWidth = 4;
  for (const side of [lot.x + 30, lot.x + lot.w - 150]) {
    for (let y = lot.y + 130; y < lot.y + lot.h - 300; y += 78) {
      ctx.beginPath();
      ctx.moveTo(side, y);
      ctx.lineTo(side + 120, y);
      ctx.stroke();
    }
  }
  // Oil stains
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = 'rgba(8,8,12,0.4)';
    ctx.beginPath();
    ctx.ellipse(lot.x + 80 + rnd() * (lot.w - 160), lot.y + 80 + rnd() * (lot.h - 160), 14 + rnd() * 26, 10 + rnd() * 16, rnd() * 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Canopy floor + pump islands
  const cp = map.canopy;
  rrect(ctx, cp.x, cp.y, cp.w, cp.h, 10, '#474b57', 0);
  for (const p of map.pumps) {
    rrect(ctx, p.x - 12, p.y - 14, p.w + 24, p.h + 28, 12, '#8d929c', 3);
    rrect(ctx, p.x, p.y, p.w, p.h * 0.42, 5, '#e23b2e', 3);
    rrect(ctx, p.x, p.y + p.h * 0.58, p.w, p.h * 0.42, 5, '#e23b2e', 3);
    rrect(ctx, p.x + 6, p.y + 7, p.w - 12, 12, 2, '#ffe27a', 2);
    rrect(ctx, p.x + 6, p.y + p.h * 0.58 + 7, p.w - 12, 12, 2, '#ffe27a', 2);
  }

  // Bushes
  for (let i = 0; i < 70; i++) {
    const x = 80 + rnd() * (W - 160);
    const y = 80 + rnd() * (H - 160);
    if (inRect(x, y, lot, 40) || map.roads.some((r) => inRect(x, y, r, 30))) continue;
    blob(ctx, x, y, 14 + rnd() * 12, 12 + rnd() * 10, rnd() < 0.5 ? '#2c5a35' : '#24492d', 3);
  }

  for (const car of map.cars) drawCar(ctx, car);

  // The store (roof seen from above)
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fillRect(store.x + 8, store.y + 10, store.w, store.h);
  rrect(ctx, store.x, store.y, store.w, store.h, 6, '#c9c2b2', 4);
  rrect(ctx, store.x + 12, store.y + 12, store.w - 24, store.h - 46, 4, '#8f4a3f', 3);
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 2;
  for (let x = store.x + 36; x < store.x + store.w - 20; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, store.y + 14);
    ctx.lineTo(x, store.y + store.h - 36);
    ctx.stroke();
  }
  rrect(ctx, store.x + 40, store.y + 34, 64, 50, 4, '#9aa3ad', 3);
  rrect(ctx, store.x + store.w - 110, store.y + 40, 70, 44, 4, '#9aa3ad', 3);
  blob(ctx, store.x + 72, store.y + 59, 16, 16, '#6c7480', 2);
  // Front: windows, door and sign
  rrect(ctx, store.x + 20, store.y + store.h - 30, 180, 22, 3, '#ffe9a0', 3);
  rrect(ctx, store.x + store.w - 200, store.y + store.h - 30, 180, 22, 3, '#ffe9a0', 3);
  rrect(ctx, store.x + store.w / 2 - 34, store.y + store.h - 32, 68, 30, 3, '#5fd0c0', 3);
  rrect(ctx, store.x + store.w / 2 - 150, store.y + 96, 300, 56, 8, '#16302a', 4);
  ctx.font = '900 34px Bangers, Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23c';
  ctx.fillText('LAST STOP GAS', store.x + store.w / 2, store.y + 126);
  // Welcome mat
  rrect(ctx, map.door.x - 40, store.y + store.h + 2, 80, 22, 3, '#7a3b2e', 2);
}

function drawTree(ctx: Ctx, size: number, color: string) {
  const rnd = mulberry32(size);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.arc(size / 2 + 6, size / 2 + 8, size * 0.4, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    blob(ctx, size / 2 + Math.cos(a) * size * 0.2, size / 2 + Math.sin(a) * size * 0.2, size * 0.24, size * 0.24, color, 3);
  }
  blob(ctx, size / 2, size / 2, size * 0.3, size * 0.3, color, 0);
  for (let i = 0; i < 8; i++) {
    blob(ctx, size * (0.25 + rnd() * 0.5), size * (0.25 + rnd() * 0.5), size * 0.06, size * 0.06, shade(color, 0.18), 0);
  }
}

export function createTextures(scene: Phaser.Scene, map: GameMap) {
  make(scene, 'ground', map.width, map.height, (ctx) => drawGround(ctx, map));

  make(scene, 'canopy', map.canopy.w + 40, map.canopy.h + 40, (ctx) => {
    rrect(ctx, 4, 4, map.canopy.w + 32, map.canopy.h + 32, 14, '#e8e4d8', 4);
    rrect(ctx, 4, 4, map.canopy.w + 32, 20, 8, '#e23b2e', 4);
    rrect(ctx, 4, map.canopy.h + 16, map.canopy.w + 32, 20, 8, '#e23b2e', 4);
  });
  make(scene, 'tree0', 150, 150, (ctx) => drawTree(ctx, 140, '#1f4a2c'));
  make(scene, 'tree1', 120, 120, (ctx) => drawTree(ctx, 110, '#275836'));

  for (const def of MONSTERS) {
    const size = def.radius * 3.4;
    make(scene, `m_${def.id}`, size, size, (ctx) => drawMonster(ctx, def, size));
  }

  make(scene, 'player', 64, 64, (ctx) => {
    ctx.translate(32, 32);
    blob(ctx, 14, -11, 7, 5, '#f0c090');
    blob(ctx, 14, 11, 7, 5, '#f0c090');
    blob(ctx, 0, 0, 13, 17, '#2f7fd6');
    blob(ctx, 2, 0, 10, 10, '#f0c090');
    ctx.beginPath();
    ctx.arc(1, 0, 10.5, Math.PI * 0.5, Math.PI * 1.5);
    ctx.closePath();
    ctx.fillStyle = '#e23b2e';
    ctx.fill();
    ctx.stroke();
    rrect(ctx, 1, -9, 12, 18, 4, '#e23b2e', 3);
  });
  make(scene, 'gun', 40, 14, (ctx) => {
    rrect(ctx, 2, 3, 36, 8, 2, '#ffffff', 3);
    rrect(ctx, 2, 2, 12, 10, 2, '#cfd4dc', 3);
  });
  make(scene, 'ghost', 48, 48, (ctx) => {
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(24, 20, 14, Math.PI, 0);
    ctx.lineTo(38, 40);
    ctx.lineTo(33, 35);
    ctx.lineTo(28, 40);
    ctx.lineTo(24, 35);
    ctx.lineTo(20, 40);
    ctx.lineTo(15, 35);
    ctx.lineTo(10, 40);
    ctx.closePath();
    ctx.fillStyle = '#e8f4ff';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke();
    blob(ctx, 19, 20, 2.5, 3.5, INK, 0);
    blob(ctx, 29, 20, 2.5, 3.5, INK, 0);
  });

  make(scene, 'p_bullet', 26, 8, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 26, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(1, '#ffffff');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(0, 1, 26, 6, 3);
    ctx.fill();
  });
  make(scene, 'p_pellet', 12, 6, (ctx) => rrect(ctx, 0, 0, 12, 6, 3, '#ffffff', 0));
  make(scene, 'p_flame', 48, 48, (ctx) =>
    glow(ctx, 48, [[0, 'rgba(255,250,200,1)'], [0.35, 'rgba(255,170,40,0.9)'], [0.7, 'rgba(255,70,10,0.45)'], [1, 'rgba(255,40,0,0)']]),
  );
  make(scene, 'p_ice', 36, 36, (ctx) =>
    glow(ctx, 36, [[0, 'rgba(255,255,255,1)'], [0.4, 'rgba(150,230,255,0.85)'], [1, 'rgba(90,180,255,0)']]),
  );
  make(scene, 'p_rocket', 30, 14, (ctx) => {
    rrect(ctx, 4, 3, 20, 8, 3, '#d8dce2', 2);
    ctx.fillStyle = '#e23b2e';
    ctx.beginPath();
    ctx.moveTo(22, 2);
    ctx.lineTo(30, 7);
    ctx.lineTo(22, 12);
    ctx.fill();
    ctx.stroke();
    rrect(ctx, 0, 1, 6, 12, 1, '#e23b2e', 2);
  });
  make(scene, 'p_glob', 28, 28, (ctx) => {
    blob(ctx, 14, 14, 11, 11, '#c8ff3c');
    blob(ctx, 17, 11, 4, 4, '#f4ffc0', 0);
  });
  make(scene, 'p_spit', 22, 22, (ctx) => {
    blob(ctx, 11, 11, 8, 8, '#9dff3c');
    blob(ctx, 13, 9, 3, 3, '#e6ffb0', 0);
  });

  make(scene, 'glow', 256, 256, (ctx) => glow(ctx, 256, [[0, 'rgba(255,255,255,1)'], [0.5, 'rgba(255,255,255,0.35)'], [1, 'rgba(255,255,255,0)']]));
  make(scene, 'dot', 16, 16, (ctx) => blob(ctx, 8, 8, 7, 7, '#ffffff', 0));
  make(scene, 'smoke', 48, 48, (ctx) => glow(ctx, 48, [[0, 'rgba(255,255,255,0.8)'], [0.6, 'rgba(255,255,255,0.35)'], [1, 'rgba(255,255,255,0)']]));
  make(scene, 'ring', 256, 256, (ctx) => {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(128, 128, 118, 0, Math.PI * 2);
    ctx.stroke();
  });
  make(scene, 'splat', 96, 96, (ctx) => {
    const rnd = mulberry32(3);
    ctx.fillStyle = '#ffffff';
    blob(ctx, 48, 48, 22, 19, '#ffffff', 0);
    for (let i = 0; i < 11; i++) {
      const a = rnd() * Math.PI * 2;
      const d = 16 + rnd() * 26;
      blob(ctx, 48 + Math.cos(a) * d, 48 + Math.sin(a) * d, 3 + rnd() * 9, 3 + rnd() * 7, '#ffffff', 0);
    }
  });
  make(scene, 'scorch', 128, 128, (ctx) => glow(ctx, 128, [[0, 'rgba(0,0,0,0.75)'], [0.6, 'rgba(0,0,0,0.4)'], [1, 'rgba(0,0,0,0)']]));

  make(scene, 'barrel', 40, 40, (ctx) => {
    blob(ctx, 22, 23, 15, 15, 'rgba(0,0,0,0.35)', 0);
    blob(ctx, 20, 20, 15, 15, '#d63a2a');
    blob(ctx, 20, 20, 10, 10, '#f05a3c', 2);
    ctx.fillStyle = '#ffd23c';
    ctx.font = '900 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', 20, 21);
  });
  make(scene, 'turret_base', 48, 48, (ctx) => {
    blob(ctx, 24, 24, 20, 20, '#4a5261');
    blob(ctx, 24, 24, 13, 13, '#707a8c', 2);
  });
  make(scene, 'turret_gun', 56, 24, (ctx) => {
    rrect(ctx, 26, 8, 28, 8, 2, '#2b303a', 3);
    rrect(ctx, 12, 3, 24, 18, 6, '#e2b23c', 3);
    blob(ctx, 22, 12, 3, 3, '#e23b2e', 0);
  });
  make(scene, 'med', 48, 48, (ctx) => {
    rrect(ctx, 5, 5, 38, 38, 8, '#f4f4f0');
    ctx.fillStyle = '#e23b2e';
    ctx.fillRect(20, 11, 8, 26);
    ctx.fillRect(11, 20, 26, 8);
  });
  make(scene, 'ammo', 48, 48, (ctx) => {
    rrect(ctx, 4, 9, 40, 30, 5, '#5c7a3c');
    rrect(ctx, 4, 9, 40, 9, 3, '#48622e', 3);
    ctx.fillStyle = '#ffd23c';
    for (const x of [14, 22, 30]) {
      ctx.beginPath();
      ctx.roundRect(x, 22, 5, 12, 2);
      ctx.fill();
    }
  });
  make(scene, 'flash', 40, 40, (ctx) => glow(ctx, 40, [[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(255,220,120,0.9)'], [1, 'rgba(255,160,40,0)']]));
}
