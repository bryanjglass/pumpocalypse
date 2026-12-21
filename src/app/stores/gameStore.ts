import { create } from 'zustand';
import { insertScore, loadScores, loadSettings, saveScores, saveSettings } from '../../shared/storage';
import type { Hud, RunSnapshot, ScoreEntry, Settings, Summary } from '../../shared/types';

export type Screen = 'menu' | 'howto' | 'scores' | 'settings' | 'playing' | 'shop' | 'paused' | 'gameover';

export const emptyHud = (): Hud => ({
  hp: 100,
  maxHp: 100,
  alive: true,
  respawnT: 0,
  stationHp: 600,
  stationMaxHp: 600,
  stationAlert: false,
  cash: 0,
  score: 0,
  wave: 0,
  phase: 'idle',
  prepT: 0,
  remaining: 0,
  slot: 0,
  slots: [null, null, null, null],
  reload: 0,
  dodge: 1,
  interact: null,
  boss: null,
  banner: null,
});

interface GameStore {
  screen: Screen;
  /** True once the player is using a touchscreen: shows the on-screen controls. */
  touch: boolean;
  settings: Settings;
  scores: ScoreEntry[];
  hud: Hud;
  run: RunSnapshot | null;
  summary: Summary | null;
  setScreen: (screen: Screen) => void;
  setTouch: (touch: boolean) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  /** Records a finished run and returns its rank (0 = not on the board). */
  addScore: (entry: ScoreEntry) => number;
  clearScores: () => void;
}

/**
 * UI state shared between React (menus, HUD) and Phaser (the simulation).
 * Phaser pushes HUD snapshots in; React never drives the real-time loop.
 */
export const useGameStore = create<GameStore>((set, get) => ({
  screen: 'menu',
  touch: typeof window !== 'undefined' && !!window.matchMedia?.('(hover: none) and (pointer: coarse)').matches,
  settings: loadSettings(),
  scores: loadScores(),
  hud: emptyHud(),
  run: null,
  summary: null,
  setScreen: (screen) => set({ screen }),
  setTouch: (touch) => set({ touch }),
  updateSettings: (patch) => {
    const settings = { ...get().settings, ...patch };
    saveSettings(settings);
    set({ settings });
  },
  addScore: (entry) => {
    const { scores, rank } = insertScore(get().scores, entry);
    saveScores(scores);
    set({ scores });
    return rank;
  },
  clearScores: () => {
    saveScores([]);
    set({ scores: [] });
  },
}));
