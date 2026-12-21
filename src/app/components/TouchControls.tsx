import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { touchState } from '../../game/input/InputController';

const RADIUS = 56;

interface Stick {
  id: number;
  ox: number;
  oy: number;
  x: number;
  y: number;
}

/** A floating joystick: it appears wherever the thumb lands in its half of the screen. */
function Joystick({ side, onMove }: { side: 'left' | 'right'; onMove: (x: number, y: number, active: boolean) => void }) {
  const [stick, setStick] = useState<Stick | null>(null);
  const ref = useRef<Stick | null>(null);

  const apply = (s: Stick | null) => {
    ref.current = s;
    setStick(s);
    if (!s) return onMove(0, 0, false);
    onMove((s.x - s.ox) / RADIUS, (s.y - s.oy) / RADIUS, true);
  };
  const down = (e: RPointerEvent) => {
    if (ref.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    apply({ id: e.pointerId, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY });
  };
  const move = (e: RPointerEvent) => {
    const s = ref.current;
    if (!s || s.id !== e.pointerId) return;
    let dx = e.clientX - s.ox;
    let dy = e.clientY - s.oy;
    const d = Math.hypot(dx, dy);
    if (d > RADIUS) {
      dx = (dx / d) * RADIUS;
      dy = (dy / d) * RADIUS;
    }
    apply({ ...s, x: s.ox + dx, y: s.oy + dy });
  };
  const up = (e: RPointerEvent) => {
    if (ref.current?.id === e.pointerId) apply(null);
  };
  useEffect(() => () => onMove(0, 0, false), []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={`stick-zone ${side}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      {stick ? (
        <>
          <div className="stick-base" style={{ left: stick.ox, top: stick.oy }} />
          <div className="stick-knob" style={{ left: stick.x, top: stick.y }} />
        </>
      ) : (
        <div className={`stick-hint ${side}`}>{side === 'left' ? 'MOVE' : 'AIM'}</div>
      )}
    </div>
  );
}

export function TouchControls({ interact, dodge, reload }: { interact: string | null; dodge: number; reload: number }) {
  return (
    <div className="touch">
      <Joystick
        side="left"
        onMove={(x, y) => {
          touchState.moveX = x;
          touchState.moveY = y;
        }}
      />
      <Joystick
        side="right"
        onMove={(x, y, active) => {
          touchState.aimX = x;
          touchState.aimY = y;
          // A small dead zone so resting a thumb doesn't fire.
          touchState.aiming = active && Math.hypot(x, y) > 0.25;
        }}
      />
      <div className="touch-buttons">
        {interact && (
          <button className="tbtn interact" onPointerDown={() => (touchState.interact = true)}>
            {interact}
          </button>
        )}
        <button className="tbtn" onPointerDown={() => (touchState.reload = true)}>
          {reload > 0 ? '…' : 'Reload'}
        </button>
        <button className="tbtn dodge" style={{ opacity: 0.45 + dodge * 0.55 }} onPointerDown={() => (touchState.dodge = true)}>
          Dodge
        </button>
      </div>
    </div>
  );
}
