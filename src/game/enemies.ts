import type { Body } from '../physics/body.ts';
import type { SpriteName } from './sprites.ts';

export type EnemyKind = 'fork' | 'massiveFork' | 'fly';

export interface EnemyDef {
  w: number;
  h: number;
  hp: number;
  speed: number;
  flies: boolean;
  sprite: SpriteName;
  enragedSprite: SpriteName;
  ticksPerFrame: number;
}

export interface Enemy {
  kind: EnemyKind;
  body: Body;
  hp: number;
  /** Signed walking speed. The sign is the walking direction. */
  speed: number;
  enraged: boolean;
  dying: boolean;
  age: number;
}

export const ENRAGED_SPEED_FACTOR = 1.5;

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  fork: {
    w: 20,
    h: 54,
    hp: 2,
    speed: 4.5,
    flies: false,
    sprite: 'fork',
    enragedSprite: 'forkEnraged',
    ticksPerFrame: 10,
  },
  massiveFork: {
    w: 36,
    h: 72,
    hp: 4,
    speed: 3.85678,
    flies: false,
    sprite: 'massiveFork',
    enragedSprite: 'massiveForkEnraged',
    ticksPerFrame: 6,
  },
  fly: {
    w: 30,
    h: 21,
    hp: 2,
    speed: 1.5,
    flies: true,
    sprite: 'fly',
    enragedSprite: 'fly',
    ticksPerFrame: 7,
  },
};

/** Out of 11 spawns: 6 forks, 4 massive forks, 1 fly. */
export function pickEnemyKind(random: () => number): EnemyKind {
  const roll = Math.floor(random() * 11);
  if (roll <= 5) return 'fork';
  if (roll <= 9) return 'massiveFork';
  return 'fly';
}
