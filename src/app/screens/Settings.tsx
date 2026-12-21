import { Button, Panel } from '../components/Panel';
import { SettingsPanel } from '../components/SettingsPanel';
import { useGameStore } from '../stores/gameStore';

export function SettingsScreen() {
  const setScreen = useGameStore((s) => s.setScreen);
  return (
    <Panel title="Settings">
      <SettingsPanel />
      <Button primary onClick={() => setScreen('menu')}>
        Back
      </Button>
    </Panel>
  );
}
