import type { SoundName } from './sounds.ts';
import type { SpriteName } from './sprites.ts';
import { createProjectile, type Projectile } from './projectiles.ts';

export interface Muzzle {
  x: number;
  y: number;
  /** 1 when facing right, -1 when facing left. */
  dir: 1 | -1;
}

export interface WeaponDef {
  name: string;
  sprite: SpriteName;
  sound: SoundName;
  /** Ticks between shots. */
  cooldown: number;
  /** Automatic weapons keep firing while the button is held. */
  automatic: boolean;
  /** How hard a shot pushes the player back. */
  knockback: number;
  shake: number;
  /** Distance from the player's centre to the gun. */
  reach: number;
  fire(muzzle: Muzzle, random: () => number): Projectile[];
}

const BULLET_SPEED = 15;
const DISC_SPEED = 12;

function spread(speed: number, angle: number, dir: number): { vx: number; vy: number } {
  return { vx: Math.cos(angle) * speed * dir, vy: Math.sin(angle) * speed };
}

export const WEAPONS = {
  pistol: {
    name: 'PISTUUL',
    sprite: 'pistol',
    sound: 'pistol',
    cooldown: 7,
    automatic: false,
    knockback: 0.2,
    shake: 6,
    reach: 25,
    fire: ({ x, y, dir }) => [createProjectile('bullet', x, y, { vx: BULLET_SPEED * dir, damage: 2 })],
  },
  machineGun: {
    name: 'DRRRRRRRRRRRRR',
    sprite: 'machineGun',
    sound: 'machinegun',
    cooldown: 4,
    automatic: true,
    knockback: 1.5,
    shake: 3,
    reach: 25,
    fire: ({ x, y, dir }, random) => {
      const angle = (random() * 2 - 1) * 0.35;
      return [createProjectile('bullet', x, y, { ...spread(BULLET_SPEED, angle, dir), damage: 1 })];
    },
  },
  shotgun: {
    name: 'SCHROTZE',
    sprite: 'shotgun',
    sound: 'shotgun',
    cooldown: 45,
    automatic: false,
    knockback: 5.5,
    shake: 12,
    reach: 25,
    fire: ({ x, y, dir }, random) =>
      Array.from({ length: 10 }, () => {
        const angle = (random() * 2 - 1) / 4;
        const speed = 14 + random() * 9;
        return createProjectile('bullet', x, y, { ...spread(speed, angle, dir), damage: 1, drag: 1.15 });
      }),
  },
  dualPistols: {
    name: 'DUAL PISTUUL',
    sprite: 'dualPistols',
    sound: 'pistol',
    cooldown: 7,
    automatic: false,
    knockback: 0,
    shake: 5,
    reach: 0,
    fire: ({ x, y }) => [
      createProjectile('bullet', x, y, { vx: BULLET_SPEED, damage: 1 }),
      createProjectile('bullet', x, y, { vx: -BULLET_SPEED, damage: 1 }),
    ],
  },
  mineDropper: {
    name: 'DROP IT LIKE ITS HOT',
    sprite: 'mineDropper',
    sound: 'minegun',
    cooldown: 60,
    automatic: true,
    knockback: 0,
    shake: 0,
    reach: 25,
    fire: ({ x, y }) => [createProjectile('mine', x, y, { drag: 1.1 })],
  },
  discGun: {
    name: 'FRUIT NINJA',
    sprite: 'discGun',
    sound: 'discgun',
    cooldown: 25,
    automatic: true,
    knockback: 4,
    shake: 1,
    reach: 25,
    fire: ({ x, y, dir }) => [createProjectile('disc', x + 20 * dir, y, { vx: DISC_SPEED * dir, damage: 4 })],
  },
  rocketLauncher: {
    name: 'BOOM',
    sprite: 'rocketLauncher',
    sound: 'rocket_launch',
    cooldown: 60,
    automatic: true,
    knockback: 4,
    shake: 12,
    reach: 25,
    fire: ({ x, y, dir }) => [createProjectile('rocket', x, y, { vx: BULLET_SPEED * dir })],
  },
} satisfies Record<string, WeaponDef>;

export type WeaponId = keyof typeof WEAPONS;
export const WEAPON_IDS = Object.keys(WEAPONS) as WeaponId[];
