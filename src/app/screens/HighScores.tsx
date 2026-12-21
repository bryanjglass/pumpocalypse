import { Button, Panel } from '../components/Panel';
import { useGameStore } from '../stores/gameStore';

export function HighScores() {
  const scores = useGameStore((s) => s.scores);
  const setScreen = useGameStore((s) => s.setScreen);
  const clear = useGameStore((s) => s.clearScores);
  return (
    <Panel title="High scores">
      {scores.length === 0 ? (
        <p className="muted">No runs yet. The station is waiting.</p>
      ) : (
        <div className="scroll">
          <table className="scores">
            <thead>
              <tr>
                <th>#</th>
                <th>Score</th>
                <th>Wave</th>
                <th>Kills</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {scores.map((s, i) => (
                <tr key={`${s.date}-${i}`}>
                  <td>{i + 1}</td>
                  <td>{s.score.toLocaleString()}</td>
                  <td>{s.wave}</td>
                  <td>{s.kills}</td>
                  <td>{new Date(s.date).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="row">
        <Button primary onClick={() => setScreen('menu')}>
          Back
        </Button>
        {scores.length > 0 && (
          <Button
            onClick={() => {
              if (window.confirm('Delete all saved high scores?')) clear();
            }}
          >
            Clear scores
          </Button>
        )}
      </div>
    </Panel>
  );
}
