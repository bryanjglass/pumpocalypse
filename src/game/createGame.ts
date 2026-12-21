import Phaser from 'phaser';
import { GameScene } from './scenes/GameScene';

let game: Phaser.Game | null = null;

export function createGame(parent: HTMLElement) {
  if (game) return game;
  game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    backgroundColor: '#0b1410',
    scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
    scene: [GameScene],
    input: { activePointers: 3 },
    audio: { noAudio: true },
    render: { antialias: true, powerPreference: 'high-performance' },
    fps: { target: 60 },
    banner: false,
    disableContextMenu: true,
  });
  return game;
}

export function destroyGame() {
  game?.destroy(true);
  game = null;
}

/** The running scene, or null until Phaser has booted. */
export function getScene(): GameScene | null {
  const scene = game?.scene.getScene('game') as GameScene | undefined;
  return scene && scene.sys.settings.status >= Phaser.Scenes.CREATING ? scene : null;
}
