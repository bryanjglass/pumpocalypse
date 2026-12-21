import { useEffect, useRef, useState } from 'react';
import { getScene } from '../../game/createGame';
import { Minimap } from '../components/Minimap';
import { TouchControls } from '../components/TouchControls';
import { useGameStore } from '../stores/gameStore';

function Bar({ label, value, max, kind, alert }: { label: string; value: number; max: number; kind: string; alert?: boolean }) {
  return (
    <div className={`bar ${kind}${alert ? ' alert' : ''}`}>
      <span className="bar-label">{label}</span>
      <div className="bar-track">
        <div className="bar-fill" style={{ width: `${Math.max(0, Math.min(100, (value / max) * 100))}%` }} />
        <span className="bar-text">
          {Math.max(0, value)} / {max}
        </span>
      </div>
    </div>
  );
}

export function Hud() {
  const hud = useGameStore((s) => s.hud);
  const touch = useGameStore((s) => s.touch);
  const screen = useGameStore((s) => s.screen);
  const showMinimap = useGameStore((s) => s.settings.minimap);
  const playing = screen === 'playing';

  // Flash the screen edges red when the player loses health.
  const lastHp = useRef(hud.hp);
  const [hurt, setHurt] = useState(0);
  useEffect(() => {
    if (hud.hp < lastHp.current) setHurt((n) => n + 1);
    lastHp.current = hud.hp;
  }, [hud.hp]);

  const scene = getScene();
  return (
    <div className={`hud${touch ? ' is-touch' : ''}`}>
      {hurt > 0 && <div key={hurt} className="hurt-flash" />}
      {playing && touch && <TouchControls interact={hud.interact} dodge={hud.dodge} reload={hud.reload} />}

      {showMinimap && <Minimap />}

      <div className="hud-top">
        <div className="hud-bars">
          <Bar label="⛽ Station" value={hud.stationHp} max={hud.stationMaxHp} kind="station" alert={hud.stationAlert} />
          <Bar label="❤ You" value={hud.hp} max={hud.maxHp} kind="health" />
        </div>
        <div className="hud-wave">
          <div className="wave-num" data-testid="wave">
            {hud.wave > 0 ? `Wave ${hud.wave}` : 'Get ready'}
          </div>
          {hud.phase === 'combat' && <div className="wave-sub">{hud.remaining} monsters left</div>}
          {hud.phase === 'prep' && playing && (
            <button className="wave-go" onClick={() => scene?.startWave()}>
              {touch ? `Start wave · ${Math.max(0, Math.ceil(hud.prepT))}s` : `Next wave in ${Math.max(0, Math.ceil(hud.prepT))}s · start now (N)`}
            </button>
          )}
          {hud.boss !== null && (
            <div className="boss-bar">
              <div style={{ width: `${hud.boss * 100}%` }} />
              <span>THE TANK</span>
            </div>
          )}
        </div>
        <div className="hud-right">
          <div className="cash" data-testid="cash">
            ${hud.cash.toLocaleString()}
          </div>
          <div className="score">{hud.score.toLocaleString()} pts</div>
          {playing && (
            <button className="pause-btn" aria-label="Pause" onClick={() => scene?.pause()}>
              ❚❚
            </button>
          )}
        </div>
      </div>

      {hud.banner && playing && (
        <div key={hud.banner.id} className="banner">
          <div>{hud.banner.text}</div>
          {hud.banner.sub && <small>{hud.banner.sub}</small>}
        </div>
      )}

      {!hud.alive && playing && <div className="respawn">Back in {Math.max(1, Math.ceil(hud.respawnT))}…</div>}
      {playing && !touch && hud.interact && <div className="prompt">[E] {hud.interact}</div>}

      <div className="slots">
        {hud.slots.map((s, i) => (
          <button
            key={i}
            className={`slot${i === hud.slot ? ' active' : ''}${s ? '' : ' empty'}`}
            style={s ? { borderColor: i === hud.slot ? s.color : undefined } : undefined}
            disabled={!s || !playing}
            onClick={() => scene?.selectSlot(i)}
          >
            <span className="slot-key">{i + 1}</span>
            {s ? (
              <>
                <span className="slot-name">{s.name}</span>
                <span className="slot-ammo">
                  <b className={s.mag === 0 ? 'out' : ''}>{s.mag}</b> / {s.reserve < 0 ? '∞' : s.reserve}
                </span>
                {i === hud.slot && hud.reload > 0 && <span className="slot-reload" style={{ width: `${hud.reload * 100}%` }} />}
              </>
            ) : (
              <span className="slot-name">Empty</span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
