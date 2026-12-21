import { describe, expect, it } from 'vitest';
import { BALANCE, UPGRADES, WEAPONS, WEAPON_BY_ID } from '../../src/shared/config';
import { RunState } from '../../src/game/systems/RunState';

describe('economy and inventory', () => {
  it('starts with a pistol that never runs out', () => {
    const run = new RunState();
    expect(run.loadout).toEqual(['pistol', null, null, null]);
    expect(run.current.reserve).toBe(-1);
    run.current.mag = 0;
    run.finishReload();
    expect(run.current.mag).toBe(WEAPON_BY_ID.pistol.magSize);
    expect(run.current.reserve).toBe(-1);
  });

  it('refuses purchases the player cannot afford', () => {
    const run = new RunState();
    run.cash = 100;
    expect(run.buyWeapon('shotgun')).toBe(false);
    expect(run.buyUpgrade('turrets')).toBe(false);
    expect(run.cash).toBe(100);
  });

  it('buys weapons into free slots and never displaces the pistol', () => {
    const run = new RunState();
    run.cash = 100000;
    expect(run.buyWeapon('shotgun')).toBe(true);
    expect(run.buyWeapon('shotgun')).toBe(false);
    run.buyWeapon('smg');
    run.buyWeapon('rifle');
    expect(run.loadout).toEqual(['pistol', 'shotgun', 'smg', 'rifle']);
    run.buyWeapon('rocket', 2);
    expect(run.loadout).toEqual(['pistol', 'shotgun', 'rocket', 'rifle']);
    expect(run.owns('smg')).toBe(true);
    run.buyWeapon('tesla', 0);
    expect(run.loadout[0]).toBe('pistol');
    // Re-equipping an owned weapon swaps rather than duplicates.
    run.equip('shotgun', 3);
    expect(run.loadout.filter((id) => id === 'shotgun')).toHaveLength(1);
  });

  it('reloads from the reserve and sells ammo up to the cap', () => {
    const run = new RunState();
    run.cash = 1000;
    run.buyWeapon('shotgun');
    run.selectSlot(1);
    const def = WEAPON_BY_ID.shotgun;
    const before = run.current.reserve;
    run.current.mag = 1;
    run.finishReload();
    expect(run.current.mag).toBe(def.magSize);
    expect(run.current.reserve).toBe(before - (def.magSize - 1));
    while (run.buyAmmo('shotgun'));
    expect(run.current.reserve).toBe(def.reserveMax);
    expect(run.canBuyAmmo('pistol')).toBe(false);
  });

  it('scales upgrade costs and stops at the maximum level', () => {
    const run = new RunState();
    run.cash = 1e9;
    const first = run.upgradeCost('walls');
    run.buyUpgrade('walls');
    expect(run.upgradeCost('walls')).toBeGreaterThan(first);
    expect(run.stationMaxHp).toBe(BALANCE.stationHp + 150);
    for (let i = 0; i < 20; i++) run.buyUpgrade('walls');
    expect(run.level('walls')).toBe(6);
  });

  it('repairs only when damaged, and never past the maximum', () => {
    const run = new RunState();
    run.cash = 1000;
    expect(run.buyUpgrade('repair')).toBe(false);
    run.stationHp = run.stationMaxHp - 10;
    expect(run.buyUpgrade('repair')).toBe(true);
    expect(run.stationHp).toBe(run.stationMaxHp);
  });
});

describe('config sanity', () => {
  it('has unique ids and sensible numbers', () => {
    expect(new Set(WEAPONS.map((w) => w.id)).size).toBe(WEAPONS.length);
    expect(new Set(UPGRADES.map((u) => u.id)).size).toBe(UPGRADES.length);
    for (const w of WEAPONS) {
      expect(w.fireRate).toBeGreaterThan(0);
      expect(w.magSize).toBeGreaterThan(0);
      expect(w.range).toBeGreaterThan(0);
    }
    expect(WEAPONS[0].id).toBe('pistol');
    expect(WEAPONS[0].cost).toBe(0);
  });
});
