import { TICKS_PER_SECOND } from './game/level.ts';

const TICK_MS = 1000 / TICKS_PER_SECOND;
/** After a long hiccup, slow the game down instead of fast-forwarding through it. */
const MAX_FRAME_MS = 100;

/**
 * Runs `tick` at a fixed rate and `render` once per display frame. `render` gets how
 * far the time has advanced towards the next tick (0..1), to smooth movement on any
 * refresh rate.
 */
export function startLoop(tick: () => void, render: (alpha: number) => void): void {
  let previous = performance.now();
  let pending = 0;

  const frame = (now: number) => {
    pending += Math.min(Math.max(now - previous, 0), MAX_FRAME_MS);
    previous = now;
    while (pending >= TICK_MS) {
      tick();
      pending -= TICK_MS;
    }
    render(pending / TICK_MS);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
