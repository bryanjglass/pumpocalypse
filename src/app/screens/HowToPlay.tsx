import { MONSTERS } from '../../shared/config';
import { Button, Panel } from '../components/Panel';
import { useGameStore } from '../stores/gameStore';

const CONTROLS: [string, string, string][] = [
  ['Move', 'Left stick', 'WASD / arrows'],
  ['Aim and fire', 'Right stick', 'Mouse'],
  ['Reload', 'Reload button', 'R'],
  ['Switch weapon', 'Tap weapon slot', '1–4, Q or wheel'],
  ['Dodge', 'Dodge button', 'Space'],
  ['Interact', 'Context button', 'E'],
  ['Start wave early', 'Start button', 'N'],
  ['Pause', 'Pause button', 'Esc'],
  ['Minimap on/off', 'Settings', 'M'],
];

const BLURB: Record<string, string> = {
  grunt: 'Slow and stupid. Comes in crowds.',
  runner: 'Fast and frail. Hops straight over barricades.',
  brute: 'Slow, tough, and hits the station hard.',
  spitter: 'Spits acid at you and the station from range.',
  boomer: 'Chases you and explodes. Pop it near its friends.',
  tank: 'Boss. Arrives every fifth wave.',
};

export function HowToPlay() {
  const setScreen = useGameStore((s) => s.setScreen);
  return (
    <Panel title="How to play" wide>
      <div className="scroll">
        <p>
          Monsters want your gas station. <b>The run ends when the station&apos;s health hits zero</b>, not when you
          do: if you go down you respawn a few seconds later, but the station is undefended meanwhile.
        </p>
        <p>
          Kill monsters for cash, then spend it between waves on weapons, ammo, repairs and defenses. Shoot the red
          barrels to blow up groups. Don&apos;t wander too far from the pumps.
        </p>
        <p>
          The <b>minimap</b> shows the whole lot: monsters as dots (pulsing red while they chew on the station or a
          barricade), your barricades from green to red, and orange arrows at the edges where the next monsters will
          come from.
        </p>
        <table className="controls">
          <thead>
            <tr>
              <th>Action</th>
              <th>Touch</th>
              <th>Keyboard &amp; mouse</th>
            </tr>
          </thead>
          <tbody>
            {CONTROLS.map(([a, t, k]) => (
              <tr key={a}>
                <td>{a}</td>
                <td>{t}</td>
                <td>{k}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="bestiary">
          {MONSTERS.map((m) => (
            <div key={m.id} className="beast">
              <span className="swatch" style={{ background: m.color }} />
              <b>{m.name}</b>
              <span>{BLURB[m.id] ?? ''}</span>
            </div>
          ))}
        </div>
      </div>
      <Button primary onClick={() => setScreen('menu')}>
        Back
      </Button>
    </Panel>
  );
}
