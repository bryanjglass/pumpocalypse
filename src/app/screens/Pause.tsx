import { getScene } from '../../game/createGame';
import { Button, Panel } from '../components/Panel';
import { SettingsPanel } from '../components/SettingsPanel';
import { useGameStore } from '../stores/gameStore';

export function Pause() {
  const setScreen = useGameStore((s) => s.setScreen);
  return (
    <Panel title="Paused">
      <SettingsPanel />
      <div className="row">
        <Button primary onClick={() => getScene()?.resume()} testId="resume">
          Resume
        </Button>
        <Button
          onClick={() => {
            if (!window.confirm('Abandon this run?')) return;
            getScene()?.toMenu();
            setScreen('menu');
          }}
        >
          Quit to menu
        </Button>
      </div>
    </Panel>
  );
}
