import { type Body, createBody } from '../physics/body.ts';

export type ProjectileKind = 'bullet' | 'disc' | 'rocket' | 'mine';

export interface Projectile {
  kind: ProjectileKind;
  body: Body;
  damage: number;
  /** Horizontal velocity is divided by this every tick. */
  drag: number;
  bounced: boolean;
  dead: boolean;
}

const SIZES: Record<ProjectileKind, readonly [w: number, h: number]> = {
  bullet: [4, 4],
  disc: [6, 1],
  rocket: [4, 4],
  mine: [12, 4],
};

export interface ProjectileOptions {
  vx?: number;
  vy?: number;
  damage?: number;
  drag?: number;
}

export function createProjectile(
  kind: ProjectileKind,
  x: number,
  y: number,
  { vx = 0, vy = 0, damage = 0, drag = 1 }: ProjectileOptions = {},
): Projectile {
  const [w, h] = SIZES[kind];
  return { kind, body: createBody(x, y, w, h, vx, vy), damage, drag, bounced: false, dead: false };
}
