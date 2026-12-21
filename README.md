# ⛽ Pumpocalypse

**Fill up. Fight back. Survive the night.**

A fast, top-down survival defense game. You are stranded at a remote gas station during a
monster apocalypse: shoot the horde, spend the cash on weapons and defenses between waves,
and keep the station standing as long as you can.

The run ends when the **station's** health reaches zero. If *you* go down you respawn a few
seconds later, but the station is undefended in the meantime.

## Play

```bash
npm install
npm run dev        # http://localhost:5173
```

| Action | Touch | Keyboard & mouse |
| --- | --- | --- |
| Move | Left stick | WASD / arrows |
| Aim and fire | Right stick | Mouse |
| Reload | Reload button | R |
| Switch weapon | Tap weapon slot | 1–4, Q or mouse wheel |
| Dodge | Dodge button | Space |
| Interact (shop door, med and ammo stations) | Context button | E |
| Start the next wave early | Button under the wave counter | N |
| Pause | Pause button | Esc |
| Minimap on/off | Settings | M |

"Auto aim & fire" (Settings) is on by default on touch devices and optional on desktop.

## Deploying to GitHub Pages

Deploys are automatic: every push to `main` runs
[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml), which runs the unit tests,
builds the site and publishes it to GitHub Pages.

One-time setup: in the repository on GitHub, open **Settings → Pages** and set
**Source** to **GitHub Actions**. After that, merging to `main` is all it takes. You can also
run the workflow by hand from the **Actions** tab.

The build uses relative URLs, so it works at `https://<user>.github.io/pumpocalypse/` or any
other path with no configuration.

## What's in the game

* **10 weapons**: pistol (unlimited ammo), shotgun, SMG, assault rifle, flamethrower, freeze
  gun, minigun, rocket launcher, tesla gun and the Gas Blaster.
* **6 monsters**: Grunt, Runner (jumps barricades), Brute, Spitter (ranged), Boomer (explodes)
  and The Tank, a boss every fifth wave.
* **Station upgrades**: repairs, reinforced walls, barricades, auto-turrets, electric fence,
  floodlights, fuel income, medical station and ammo station. Plus body armor, running shoes
  and faster respawns for the survivor.
* **Minimap** of the whole lot: monsters as dots (pulsing red while they attack the station or a
  barricade), barricade health, and arrows showing where the next monsters will come from.
* Explosive fuel barrels, endless waves that keep getting harder, local high scores.
* Installable PWA that works offline after the first load. No account, no backend.

## Tuning and adding content

The game is data-driven. Most changes are edits to the JSON in [`src/config`](src/config):

| File | Controls |
| --- | --- |
| `weapons.json` | Damage, fire rate, range, magazine, reload, spread, pellets, pierce, special effect, price |
| `monsters.json` | Health, speed, damage, behavior (`melee`, `ranged`, `bomber`), rewards |
| `waves.json` | Horde size and growth, when each monster first appears, boss cadence, spawn pacing |
| `upgrades.json` | Prices, maximum levels and the strength of each upgrade |

Adding a weapon that reuses an existing projectile and effect (`burn`, `freeze`, `chain`,
`explode`, `pool`) needs no code. A new monster also needs a drawing in
`src/game/systems/Textures.ts`. Map layout lives in `src/game/maps/gasStation.ts`.

## Project layout

```text
src/
├── app/                 React shell: menus, HUD, shop, touch controls
│   ├── components/
│   ├── screens/
│   └── stores/          Zustand store shared by React and Phaser
├── game/                Phaser 3 simulation
│   ├── scenes/          GameScene: the loop, waves, player
│   ├── entities/        Pooled Player / Monster / Projectile
│   ├── monsters/        Monster AI
│   ├── weapons/         Projectiles and weapon effects
│   ├── systems/         Economy, waves, pathfinding, defenses, effects, audio, art
│   ├── input/           Keyboard + mouse + touch behind one interface
│   └── maps/
├── config/              weapons / monsters / waves / upgrades JSON
└── shared/              Types, math, storage
tests/
├── unit/                Vitest: wave builder, economy, pathfinding
└── e2e/                 Playwright: a full play → shop → game over run
```

Phaser owns everything real-time; React and Zustand handle menus and the HUD. The art and
sound are generated in code (Canvas 2D and Web Audio), so there are no asset downloads.
Replacing them with sprite sheets or audio files later means loading textures with the same
keys in `Textures.ts` and swapping the calls in `AudioSystem.ts`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Type-check and build to `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm test` | Unit tests |
| `npm run test:e2e` | Browser test (`npx playwright install chromium` once first) |

Stack: Phaser 3, TypeScript, React, Zustand, Vite, vite-plugin-pwa, Vitest, Playwright.
