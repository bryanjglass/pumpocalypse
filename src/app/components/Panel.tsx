import type { ReactNode } from 'react';
import { audio } from '../../game/systems/AudioSystem';

export function Panel({ title, children, wide }: { title: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className="overlay">
      <div className={`panel${wide ? ' wide' : ''}`}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}

export function Button(props: { children: ReactNode; onClick: () => void; primary?: boolean; disabled?: boolean; small?: boolean; testId?: string }) {
  const cls = `btn${props.primary ? ' primary' : ''}${props.small ? ' small' : ''}`;
  return (
    <button
      className={cls}
      disabled={props.disabled}
      data-testid={props.testId}
      onClick={() => {
        audio.unlock();
        audio.play('click');
        props.onClick();
      }}
    >
      {props.children}
    </button>
  );
}
