import type { Controls } from '../game/world.ts';
import type { Action, ActionSink } from './keyboard.ts';

/** Merges keyboard keys and fingers into one set of controls. */
export class Input implements ActionSink {
  /** Which key or finger currently holds which action. */
  readonly #held = new Map<string, Action>();
  /** Actions pressed since the last tick, so taps shorter than a tick still count. */
  readonly #pressed = new Set<Action>();

  press(action: Action, source: string): void {
    // Re-adding moves the source to the end: the most recent direction wins.
    this.#held.delete(source);
    this.#held.set(source, action);
    this.#pressed.add(action);
  }

  release(source: string): void {
    this.#held.delete(source);
  }

  reset(): void {
    this.#held.clear();
    this.#pressed.clear();
  }

  /** Reads the controls for one tick. */
  sample(): Controls {
    let move: Controls['move'] = 0;
    let jump = this.#pressed.has('jump');
    let fire = this.#pressed.has('fire');
    if (this.#pressed.has('left')) move = -1;
    if (this.#pressed.has('right')) move = 1;
    for (const action of this.#held.values()) {
      if (action === 'left') move = -1;
      else if (action === 'right') move = 1;
      else if (action === 'jump') jump = true;
      else fire = true;
    }
    const firePressed = this.#pressed.has('fire');
    this.#pressed.clear();
    return { move, jump, fire, firePressed };
  }
}
