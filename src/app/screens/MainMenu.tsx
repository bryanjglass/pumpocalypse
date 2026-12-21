import { getScene } from '../../game/createGame';
import { Button } from '../components/Panel';
import { useGameStore } from '../stores/gameStore';

export function MainMenu() {
  const setScreen = useGameStore((s) => s.setScreen);
  const best = useGameStore((s) => s.scores[0]);
  const play = () => {
    const scene = getScene();
    if (!scene) return;
    scene.startRun();
    setScreen('playing');
  };
  return (
    <div className="overlay menu">
      <div className="title">
        <span className="pump">⛽</span>
        <h1>Pumpocalypse</h1>
        <p>Fill up. Fight back. Survive the night.</p>
      </div>
      <div className="menu-buttons">
        <Button primary onClick={play} testId="play">
          Play
        </Button>
        <Button onClick={() => setScreen('howto')}>How to play</Button>
        <Button onClick={() => setScreen('scores')}>High scores</Button>
        <Button onClick={() => setScreen('settings')}>Settings</Button>
      </div>
      {best && (
        <div className="best">
          Best: {best.score.toLocaleString()} pts · wave {best.wave}
        </div>
      )}
    </div>
  );
}
