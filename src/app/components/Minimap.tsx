import { useEffect, useRef } from 'react';
import { getScene } from '../../game/createGame';
import { GAS_STATION, type GameMap } from '../../game/maps/gasStation';
import { healthColor, makeProjection, type Projection } from '../../shared/minimap';
import { useGameStore } from '../stores/gameStore';

const REDRAW_MS = 66; // ~15 fps is plenty for dots on a map
const TAU = Math.PI * 2;

/** The parts of the map that never change, drawn once per size. */
function drawStatic(ctx: CanvasRenderingContext2D, map: GameMap, p: Projection, w: number, h: number) {
  const rect = (r: { x: number; y: number; w: number; h: number }) => ctx.fillRect(p.x(r.x), p.y(r.y), r.w * p.scale, r.h * p.scale);
  ctx.fillStyle = '#14261b';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#2a2d35';
  for (const road of map.roads) rect(road);
  ctx.fillStyle = '#3d414c';
  rect(map.lot);
  ctx.fillStyle = '#565b68';
  rect(map.canopy);
  ctx.fillStyle = '#6f7684';
  for (const car of map.cars) rect(car);
  ctx.fillStyle = '#d9c9a0';
  rect(map.store);
}

/**
 * Overview of the whole map. It reads positions straight from the running
 * scene on its own timer, so nothing here goes through React state.
 */
export function Minimap() {
  const ref = useRef<HTMLCanvasElement>(null);
  const map = GAS_STATION;

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    let w = 0;
    let h = 0;
    let dpr = 1;
    let proj = makeProjection(map.width, map.height, 1, 1);
    const base = document.createElement('canvas');
    const pending: boolean[] = map.spawns.map(() => false);

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 3);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      if (!w || !h) return;
      canvas.width = base.width = Math.round(w * dpr);
      canvas.height = base.height = Math.round(h * dpr);
      proj = makeProjection(map.width, map.height, w, h);
      const bctx = base.getContext('2d')!;
      bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawStatic(bctx, map, proj, w, h);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const draw = (now: number) => {
      const scene = getScene();
      if (!scene || !w || !h) return;
      const { x: X, y: Y, scale } = proj;
      const pulse = 0.5 + 0.5 * Math.sin(now / 110);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(base, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Station outline flashes while it is taking damage.
      const store = map.store;
      const alert = useGameStore.getState().hud.stationAlert;
      ctx.lineWidth = alert ? 2.5 : 1.5;
      ctx.strokeStyle = alert ? `rgba(255,70,50,${0.5 + pulse * 0.5})` : '#ffd23c';
      ctx.strokeRect(X(store.x), Y(store.y), store.w * scale, store.h * scale);

      // Barricades: one line per side, green to red, gone when destroyed.
      const R = map.ring;
      const sides = scene.defenses.sides;
      const x0 = X(R.x);
      const y0 = Y(R.y);
      const x1 = X(R.x + R.w);
      const y1 = Y(R.y + R.h);
      const lines = [[x0, y0, x1, y0], [x1, y0, x1, y1], [x0, y1, x1, y1], [x0, y0, x0, y1]];
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        const s = sides[i];
        if (s.max <= 0 || s.hp <= 0) continue;
        ctx.strokeStyle = healthColor(s.hp / s.max);
        ctx.beginPath();
        ctx.moveTo(lines[i][0], lines[i][1]);
        ctx.lineTo(lines[i][2], lines[i][3]);
        ctx.stroke();
      }

      // What the main camera currently shows.
      const view = scene.cameras.main.worldView;
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.strokeRect(X(view.x), Y(view.y), view.width * scale, view.height * scale);

      // Where monsters are still due to arrive from.
      if (scene.pendingSpawns(pending)) {
        const cx = store.x + store.w / 2;
        const cy = store.y + store.h / 2;
        ctx.fillStyle = `rgba(255,140,40,${0.55 + pulse * 0.45})`;
        for (let i = 0; i < pending.length; i++) {
          if (!pending[i]) continue;
          const sp = map.spawns[i];
          const px = Math.max(7, Math.min(w - 7, X(sp.x)));
          const py = Math.max(7, Math.min(h - 7, Y(sp.y)));
          const a = Math.atan2(cy - sp.y, cx - sp.x);
          ctx.beginPath();
          ctx.moveTo(px + Math.cos(a) * 6, py + Math.sin(a) * 6);
          ctx.lineTo(px + Math.cos(a + 2.4) * 5, py + Math.sin(a + 2.4) * 5);
          ctx.lineTo(px + Math.cos(a - 2.4) * 5, py + Math.sin(a - 2.4) * 5);
          ctx.fill();
        }
      }

      // Monsters. Ones attacking the station or a barricade pulse red.
      for (const m of scene.monsters.list) {
        if (!m.active) continue;
        const mx = X(m.x);
        const my = Y(m.y);
        const r = m.def.boss ? 4.5 : Math.max(1.8, m.radius * scale * 1.5);
        if (m.attackT > 0) {
          ctx.fillStyle = `rgba(255,50,40,${0.25 + pulse * 0.3})`;
          ctx.beginPath();
          ctx.arc(mx, my, r + 2.5 + pulse * 2, 0, TAU);
          ctx.fill();
          ctx.fillStyle = '#ff3a2a';
        } else ctx.fillStyle = m.def.color;
        ctx.beginPath();
        ctx.arc(mx, my, r, 0, TAU);
        ctx.fill();
        if (m.def.boss) {
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = '#ffffff';
          ctx.stroke();
        }
      }

      // The player: an arrow showing facing, or a ring at the respawn point while down.
      const pl = scene.player;
      if (scene.mode !== 'idle') {
        if (pl.alive) {
          const px = X(pl.x);
          const py = Y(pl.y);
          const a = pl.angle;
          ctx.beginPath();
          ctx.moveTo(px + Math.cos(a) * 6, py + Math.sin(a) * 6);
          ctx.lineTo(px + Math.cos(a + 2.5) * 5, py + Math.sin(a + 2.5) * 5);
          ctx.lineTo(px + Math.cos(a - 2.5) * 5, py + Math.sin(a - 2.5) * 5);
          ctx.closePath();
          ctx.fillStyle = '#4fb0ff';
          ctx.fill();
          ctx.lineWidth = 1.2;
          ctx.strokeStyle = '#ffffff';
          ctx.stroke();
        } else {
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = `rgba(79,176,255,${0.4 + pulse * 0.6})`;
          ctx.beginPath();
          ctx.arc(X(map.playerStart.x), Y(map.playerStart.y), 4, 0, TAU);
          ctx.stroke();
        }
      }
    };

    let raf = 0;
    let last = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < REDRAW_MS) return;
      last = now;
      draw(now);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [map]);

  return (
    <div className="minimap" data-testid="minimap" style={{ ['--map-aspect' as string]: map.width / map.height }} aria-hidden="true">
      <canvas ref={ref} />
    </div>
  );
}
