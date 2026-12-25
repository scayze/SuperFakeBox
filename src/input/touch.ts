import type { Action, ActionSink } from './keyboard.ts';

/**
 * Touch controls. The whole screen listens: the left half steers and the right half
 * jumps or fires, always picking whichever button is closest to the finger. That way
 * thumbs can slide between buttons and never miss one by a few pixels.
 */
export function listenToTouch(area: HTMLElement, sink: ActionSink): void {
  const buttons = [...area.querySelectorAll<HTMLElement>('[data-action]')].map((element) => ({
    element,
    action: element.dataset.action as Action,
    steers: element.dataset.action === 'left' || element.dataset.action === 'right',
  }));
  const fingers = new Map<number, { steers: boolean; action: Action | null }>();

  const update = (event: PointerEvent, steers: boolean) => {
    const closest = buttons
      .filter((button) => button.steers === steers)
      .map(({ action, element }) => {
        const rect = element.getBoundingClientRect();
        const dx = event.clientX - (rect.left + rect.width / 2);
        const dy = event.clientY - (rect.top + rect.height / 2);
        // Steering only cares about left and right, however high the thumb sits.
        return { action, distance: steers ? Math.abs(dx) : Math.hypot(dx, dy) };
      })
      .reduce((a, b) => (b.distance < a.distance ? b : a));

    const source = `touch${event.pointerId}`;
    if (fingers.get(event.pointerId)?.action !== closest.action) {
      sink.release(source);
      sink.press(closest.action, source);
      fingers.set(event.pointerId, { steers, action: closest.action });
      highlight();
    }
  };

  const highlight = () => {
    const active = new Set([...fingers.values()].map(({ action }) => action));
    for (const { element, action } of buttons) element.classList.toggle('active', active.has(action));
  };

  area.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse') return;
    event.preventDefault();
    area.setPointerCapture(event.pointerId);
    update(event, event.clientX < innerWidth / 2);
  });

  area.addEventListener('pointermove', (event) => {
    const finger = fingers.get(event.pointerId);
    if (finger) update(event, finger.steers);
  });

  const lift = (event: PointerEvent) => {
    if (!fingers.delete(event.pointerId)) return;
    sink.release(`touch${event.pointerId}`);
    highlight();
  };
  area.addEventListener('pointerup', lift);
  area.addEventListener('pointercancel', lift);
  area.addEventListener('contextmenu', (event) => event.preventDefault());
}
