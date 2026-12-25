export type Action = 'left' | 'right' | 'jump' | 'fire';

const KEYS: Partial<Record<string, Action>> = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'jump',
  KeyW: 'jump',
  Space: 'jump',
  KeyX: 'fire',
  KeyK: 'fire',
};

export interface ActionSink {
  press(action: Action, source: string): void;
  release(source: string): void;
}

export function listenToKeyboard(sink: ActionSink): void {
  addEventListener('keydown', (event) => {
    const action = KEYS[event.code];
    if (!action) return;
    event.preventDefault();
    if (!event.repeat) sink.press(action, event.code);
  });
  addEventListener('keyup', (event) => sink.release(event.code));
}
