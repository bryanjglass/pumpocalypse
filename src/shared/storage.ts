import type { ScoreEntry, Settings } from './types';

const SETTINGS_KEY = 'pumpocalypse.settings.v1';
const SCORES_KEY = 'pumpocalypse.scores.v1';
export const MAX_SCORES = 10;

const isTouchDevice = () =>
  typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches;

export const defaultSettings = (): Settings => ({ music: 0.5, sfx: 0.8, shake: 1, autoAim: isTouchDevice(), minimap: true });

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable (private mode): play on without saving */
  }
}

export const loadSettings = (): Settings => ({ ...defaultSettings(), ...(read<Partial<Settings>>(SETTINGS_KEY) ?? {}) });
export const saveSettings = (s: Settings) => write(SETTINGS_KEY, s);

export const loadScores = (): ScoreEntry[] => {
  const list = read<ScoreEntry[]>(SCORES_KEY);
  return Array.isArray(list) ? list.slice(0, MAX_SCORES) : [];
};
export const saveScores = (list: ScoreEntry[]) => write(SCORES_KEY, list);

/** Inserts a score, returning the new table and the 1-based rank (0 = didn't place). */
export function insertScore(list: ScoreEntry[], entry: ScoreEntry) {
  const next = [...list, entry].sort((a, b) => b.score - a.score).slice(0, MAX_SCORES);
  const rank = next.indexOf(entry) + 1;
  return { scores: next, rank };
}
