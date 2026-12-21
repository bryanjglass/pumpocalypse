import { useState } from 'react';
import { getScene } from '../../game/createGame';
import { UPGRADES, WEAPONS, WEAPON_BY_ID, upgradeCost } from '../../shared/config';
import type { RunSnapshot, UpgradeDef, WeaponDef } from '../../shared/types';
import { Button } from '../components/Panel';
import { useGameStore } from '../stores/gameStore';

type Tab = 'weapons' | 'station' | 'player';

function WeaponCard({ def, run, slot }: { def: WeaponDef; run: RunSnapshot; slot: number }) {
  const scene = getScene();
  const owned = run.weapons[def.id];
  const equippedAt = run.loadout.indexOf(def.id);
  const full = !!owned && def.reserveMax > 0 && owned.reserve >= def.reserveMax;
  return (
    <div className={`card${owned ? ' owned' : ''}`}>
      <div className="card-head">
        <span className="swatch" style={{ background: def.color }} />
        <b>{def.name}</b>
        {equippedAt >= 0 && <span className="tag">Slot {equippedAt + 1}</span>}
      </div>
      <p>{def.desc}</p>
      <div className="stat-line">
        DMG {def.damage}
        {def.pellets > 1 ? `×${def.pellets}` : ''} · {def.fireRate}/s · MAG {def.magSize}
      </div>
      <div className="card-actions">
        {!owned && (
          <Button small primary disabled={run.cash < def.cost} onClick={() => scene?.buyWeapon(def.id, slot)} testId={`buy-${def.id}`}>
            Buy ${def.cost}
          </Button>
        )}
        {owned && def.id !== 'pistol' && equippedAt < 0 && (
          <Button small onClick={() => scene?.equipWeapon(def.id, slot)}>
            Equip
          </Button>
        )}
        {owned && def.reserveMax > 0 && (
          <Button small disabled={full || run.cash < def.ammoPackCost} onClick={() => scene?.buyAmmo(def.id)}>
            {full ? 'Ammo full' : `Ammo $${def.ammoPackCost}`}
          </Button>
        )}
        {owned && def.reserveMax > 0 && (
          <span className="ammo-count">
            {owned.reserve}/{def.reserveMax}
          </span>
        )}
        {owned && def.reserveMax < 0 && <span className="ammo-count">∞ ammo</span>}
      </div>
    </div>
  );
}

function UpgradeCard({ def, run }: { def: UpgradeDef; run: RunSnapshot }) {
  const level = run.upgrades[def.id] ?? 0;
  const maxed = def.maxLevel > 0 && level >= def.maxLevel;
  const cost = upgradeCost(def, level);
  const pointless = def.id === 'repair' && run.stationHp >= run.stationMaxHp;
  return (
    <div className={`card${maxed ? ' owned' : ''}`}>
      <div className="card-head">
        <span className="icon">{def.icon}</span>
        <b>{def.name}</b>
        {def.maxLevel > 0 && (
          <span className="pips">
            {Array.from({ length: def.maxLevel }, (_, i) => (
              <i key={i} className={i < level ? 'on' : ''} />
            ))}
          </span>
        )}
      </div>
      <p>{def.desc}</p>
      <div className="card-actions">
        <Button small primary disabled={maxed || pointless || run.cash < cost} onClick={() => getScene()?.buyUpgrade(def.id)} testId={`buy-${def.id}`}>
          {maxed ? 'Maxed' : pointless ? 'Full health' : `${level > 0 && def.maxLevel > 0 ? 'Upgrade' : 'Buy'} $${cost}`}
        </Button>
      </div>
    </div>
  );
}

export function Shop() {
  const run = useGameStore((s) => s.run);
  const [tab, setTab] = useState<Tab>('weapons');
  const [slot, setSlot] = useState(1);
  if (!run) return null;
  const scene = getScene();
  const hpPct = Math.round((run.stationHp / run.stationMaxHp) * 100);
  return (
    <div className="overlay shop">
      <div className="panel shop-panel">
        <div className="shop-head">
          <h2>Wave {run.wave} survived</h2>
          <div className="shop-info">
            <span className="cash" data-testid="shop-cash">
              ${run.cash.toLocaleString()}
            </span>
            <span className={`station-chip${hpPct < 40 ? ' low' : ''}`}>
              ⛽ {Math.ceil(run.stationHp)}/{run.stationMaxHp}
            </span>
          </div>
        </div>
        <div className="tabs">
          {(['weapons', 'station', 'player'] as Tab[]).map((t) => (
            <button key={t} className={`tab${tab === t ? ' active' : ''}`} onClick={() => setTab(t)}>
              {t === 'weapons' ? 'Weapons' : t === 'station' ? 'Station' : 'Survivor'}
            </button>
          ))}
        </div>
        {tab === 'weapons' && (
          <div className="loadout">
            <span>New weapons go in slot:</span>
            {run.loadout.map((id, i) => (
              <button key={i} className={`lo-slot${i === slot ? ' active' : ''}`} disabled={i === 0} onClick={() => setSlot(i)}>
                {i + 1}: {id ? WEAPON_BY_ID[id].name : 'Empty'}
              </button>
            ))}
          </div>
        )}
        <div className="cards">
          {tab === 'weapons'
            ? WEAPONS.map((w) => <WeaponCard key={w.id} def={w} run={run} slot={run.loadout[slot] === null || run.loadout.every(Boolean) ? slot : -1} />)
            : UPGRADES.filter((u) => u.category === tab).map((u) => <UpgradeCard key={u.id} def={u} run={run} />)}
        </div>
        <div className="row shop-foot">
          <Button onClick={() => scene?.closeShop(false)}>Look around first</Button>
          <Button primary onClick={() => scene?.closeShop(true)} testId="next-wave">
            Start wave {run.wave + 1}
          </Button>
        </div>
      </div>
    </div>
  );
}
