import { useEffect } from 'react';
import { createGame, destroyGame, getScene } from '../game/createGame';
import { audio } from '../game/systems/AudioSystem';
import { useGameStore } from './stores/gameStore';
import { GameOver } from './screens/GameOver';
import { HighScores } from './screens/HighScores';
import { HowToPlay } from './screens/HowToPlay';
import { Hud } from './screens/Hud';
import { MainMenu } from './screens/MainMenu';
import { Pause } from './screens/Pause';
import { SettingsScreen } from './screens/Settings';
import { Shop } from './screens/Shop';

export function App() {
  const screen = useGameStore((s) => s.screen);
  const settings = useGameStore((s) => s.settings);

  // Boot Phaser once, after the display font is ready (it is drawn into textures).
  useEffect(() => {
    let cancelled = false;
    const fonts = document.fonts?.load('34px Bangers').catch(() => undefined) ?? Promise.resolve();
    void Promise.race([fonts, new Promise((r) => setTimeout(r, 1500))]).then(() => {
      if (!cancelled) createGame(document.getElementById('game')!);
    });
    return () => {
      cancelled = true;
      destroyGame();
    };
  }, []);

  useEffect(() => audio.setVolumes(settings.sfx, settings.music), [settings.sfx, settings.music]);

  useEffect(() => {
    const unlock = () => {
      audio.unlock();
      audio.startMusic();
    };
    const onTouch = () => useGameStore.getState().setTouch(true);
    const pause = () => getScene()?.pause();
    const onVisibility = () => {
      if (document.hidden) {
        pause();
        audio.suspend();
      } else audio.resume();
    };
    const onKey = (e: KeyboardEvent) => {
      const s = useGameStore.getState().screen;
      if (e.key.toLowerCase() === 'm' && s === 'playing') {
        const st = useGameStore.getState();
        st.updateSettings({ minimap: !st.settings.minimap });
        return;
      }
      if (e.key !== 'Escape' && e.key.toLowerCase() !== 'p') return;
      if (s === 'playing') pause();
      else if (s === 'paused') getScene()?.resume();
    };
    const block = (e: Event) => e.preventDefault();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    window.addEventListener('touchstart', onTouch, { passive: true });
    window.addEventListener('blur', pause);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('keydown', onKey);
    // No pinch zoom, double-tap zoom or long-press menus mid-fight.
    document.addEventListener('gesturestart', block);
    document.addEventListener('contextmenu', block);
    document.addEventListener('dblclick', block);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('touchstart', onTouch);
      window.removeEventListener('blur', pause);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('gesturestart', block);
      document.removeEventListener('contextmenu', block);
      document.removeEventListener('dblclick', block);
    };
  }, []);

  const inGame = screen === 'playing' || screen === 'shop' || screen === 'paused';
  return (
    <>
      <div className="vignette" />
      {inGame && <Hud />}
      {screen === 'menu' && <MainMenu />}
      {screen === 'howto' && <HowToPlay />}
      {screen === 'scores' && <HighScores />}
      {screen === 'settings' && <SettingsScreen />}
      {screen === 'shop' && <Shop />}
      {screen === 'paused' && <Pause />}
      {screen === 'gameover' && <GameOver />}
      <div className="rotate-hint">
        <div className="rotate-icon">📱</div>
        Rotate your device to landscape
      </div>
    </>
  );
}
