import type { Box, Solid } from '../physics/body.ts';

export const WORLD_WIDTH = 1200;
export const WORLD_HEIGHT = 800;
export const TICKS_PER_SECOND = 60;

const drawer = (x: number, y: number, w: number, h: number): Solid => ({ x, y, w, h, border: false });
const border = (x: number, y: number, w: number, h: number): Solid => ({ x, y, w, h, border: true });

/** The kitchen drawers you can stand on. Crates spawn on top of these. */
export const DRAWERS: readonly Solid[] = [
  drawer(600, 210, 600, 50),
  drawer(600, 560, 600, 50),
  drawer(150, 380, 300, 50),
  drawer(1050, 380, 300, 50),
  drawer(180, 750, 360, 100),
  drawer(1020, 750, 360, 100),
  drawer(454, 770, 190, 60),
  drawer(746, 770, 190, 60),
];

const BORDERS: readonly Solid[] = [
  border(WORLD_WIDTH / 2, -100, WORLD_WIDTH + 400, 200),
  border(WORLD_WIDTH / 2, WORLD_HEIGHT + 100, WORLD_WIDTH + 400, 200),
  border(-100, WORLD_HEIGHT / 2, 200, WORLD_HEIGHT),
  border(WORLD_WIDTH + 100, WORLD_HEIGHT / 2, 200, WORLD_HEIGHT),
];

export const SOLIDS: readonly Solid[] = [...DRAWERS, ...BORDERS];

/** Kills the player, and sends enemies back to the top in a worse mood. */
export const FIRE: Box = { x: 600, y: 785, w: 100, h: 1 };

export const ENEMY_SPAWN = { x: 600, y: 40 };
export const PLAYER_SPAWN = { x: 600, y: 450 };
