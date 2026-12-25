/** Axis-aligned box physics. Positions are box centres, velocities are pixels per tick. */

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Body extends Box {
  /** Position at the start of the tick, used for sweeping and render interpolation. */
  px: number;
  py: number;
  vx: number;
  vy: number;
}

export interface Solid extends Box {
  /** Level borders make walking enemies turn around, drawers do not. */
  border: boolean;
}

export interface Contacts {
  floor: boolean;
  /** The solid that blocked sideways movement, if any. */
  side: Solid | null;
}

const EPSILON = 1e-3;

export function createBody(x: number, y: number, w: number, h: number, vx = 0, vy = 0): Body {
  return { x, y, w, h, px: x, py: y, vx, vy };
}

/** Moves a body without sweeping or interpolating through the space in between. */
export function teleport(body: Body, x: number, y: number): void {
  body.x = body.px = x;
  body.y = body.py = y;
}

export function overlaps(a: Box, b: Box): boolean {
  return (
    Math.abs(a.x - b.x) * 2 < a.w + b.w - EPSILON && Math.abs(a.y - b.y) * 2 < a.h + b.h - EPSILON
  );
}

export function beginTick(body: Body): void {
  body.px = body.x;
  body.py = body.y;
}

/**
 * Moves a body by its velocity and pushes it out of solids, one axis at a time.
 * Expects the body to start the tick outside of every solid.
 */
export function moveAndCollide(body: Body, solids: readonly Solid[]): Contacts {
  const contacts: Contacts = { floor: false, side: null };

  body.x += body.vx;
  for (const solid of solids) {
    if (!overlaps(body, solid)) continue;
    const side = body.px < solid.x ? -1 : 1;
    body.x = solid.x + (side * (solid.w + body.w)) / 2;
    body.vx = 0;
    contacts.side = solid;
  }

  body.y += body.vy;
  for (const solid of solids) {
    if (!overlaps(body, solid)) continue;
    const side = body.py < solid.y ? -1 : 1;
    body.y = solid.y + (side * (solid.h + body.h)) / 2;
    body.vy = 0;
    if (side < 0) contacts.floor = true;
  }

  return contacts;
}

/**
 * Sweeps `mover` along (dx, dy) against `target` and returns the fraction of the
 * path travelled at first contact (0..1), or null if they never touch.
 */
export function sweep(
  mover: Box,
  startX: number,
  startY: number,
  dx: number,
  dy: number,
  target: Box,
  targetX = target.x,
  targetY = target.y,
): number | null {
  const reachX = (mover.w + target.w) / 2;
  const reachY = (mover.h + target.h) / 2;
  let enter = 0;
  let exit = 1;

  for (const [offset, delta, reach] of [
    [targetX - startX, dx, reachX],
    [targetY - startY, dy, reachY],
  ] as const) {
    if (delta === 0) {
      if (Math.abs(offset) >= reach) return null;
      continue;
    }
    const a = (offset - reach) / delta;
    const b = (offset + reach) / delta;
    enter = Math.max(enter, Math.min(a, b));
    exit = Math.min(exit, Math.max(a, b));
    if (enter > exit) return null;
  }
  return enter;
}
