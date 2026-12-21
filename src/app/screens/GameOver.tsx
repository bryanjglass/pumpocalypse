import { getScene } from '../../game/createGame';
import { Button, Panel } from '../components/Panel';
import { useGameStore } from '../stores/gameStore';

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function GameOver() {
  const summary = useGameStore((s) => s.summary);
  const setScreen = useGameStore((s) => s.setScreen);
  if (!summary) return null;
  return (
    <Panel title="Station destroyed">
      <div className="final-score" data-testid="final-score">
        {summary.score.toLocaleString()}
        <small>points</small>
      </div>
      {summary.rank > 0 && <div className="rank">{summary.rank === 1 ? 'New high score!' : `#${summary.rank} on the board`}</div>}
      <div className="stats">
        <div>
          <b>{summary.wave}</b>Wave reached
        </div>
        <div>
          <b>{summary.kills}</b>Monsters
        </div>
        <div>
          <b>{summary.bossKills}</b>Bosses
        </div>
        <div>
          <b>{clock(summary.time)}</b>Survived
        </div>
      </div>
      <div className="row">
        <Button
          primary
          onClick={() => {
            getScene()?.startRun();
            setScreen('playing');
          }}
        >
          Play again
        </Button>
        <Button onClick={() => setScreen('scores')}>High scores</Button>
        <Button onClick={() => setScreen('menu')}>Menu</Button>
      </div>
    </Panel>
  );
}
