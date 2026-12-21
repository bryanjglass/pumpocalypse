import { useGameStore } from '../stores/gameStore';

function Slider({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <label className="setting">
      <span>{label}</span>
      <input type="range" min={0} max={100} step={5} value={Math.round(value * 100)} onChange={(e) => onChange(Number(e.target.value) / 100)} />
      <b>{Math.round(value * 100)}%</b>
    </label>
  );
}

export function SettingsPanel() {
  const settings = useGameStore((s) => s.settings);
  const update = useGameStore((s) => s.updateSettings);
  return (
    <div className="settings">
      <Slider label="Music" value={settings.music} onChange={(music) => update({ music })} />
      <Slider label="Sound effects" value={settings.sfx} onChange={(sfx) => update({ sfx })} />
      <Slider label="Screen shake" value={settings.shake} onChange={(shake) => update({ shake })} />
      <label className="setting">
        <span>Auto aim &amp; fire</span>
        <input type="checkbox" checked={settings.autoAim} onChange={(e) => update({ autoAim: e.target.checked })} />
        <b>{settings.autoAim ? 'On' : 'Off'}</b>
      </label>
      <label className="setting">
        <span>Minimap</span>
        <input type="checkbox" checked={settings.minimap} onChange={(e) => update({ minimap: e.target.checked })} />
        <b>{settings.minimap ? 'On' : 'Off'}</b>
      </label>
    </div>
  );
}
