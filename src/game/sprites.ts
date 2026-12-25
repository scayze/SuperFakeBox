/** Sprite sheets are horizontal strips. Sizes are in source pixels, drawn at `PIXEL_SCALE`. */
export interface SpriteDef {
  file: string;
  w: number;
  h: number;
  frames: number;
}

export const PIXEL_SCALE = 3;

const sheet = (file: string, w: number, h: number, frames = 1): SpriteDef => ({ file, w, h, frames });

export const SPRITES = {
  playerIdle: sheet('player_idle', 12, 15, 5),
  playerWalk: sheet('player_walk', 12, 15, 5),
  playerJump: sheet('player_jump', 14, 14, 3),
  fork: sheet('fork', 7, 18, 5),
  forkEnraged: sheet('e_fork', 7, 18, 5),
  massiveFork: sheet('m_fork', 12, 24, 5),
  massiveForkEnraged: sheet('e_m_fork', 12, 24, 5),
  fly: sheet('fly', 10, 7, 2),
  crate: sheet('maggi', 7, 11),
  fireplace: sheet('fireplace', 22, 23, 8),
  explosion: sheet('explosion', 55, 55, 10),
  pistol: sheet('pistol', 5, 3),
  machineGun: sheet('machinegun', 10, 4),
  shotgun: sheet('shotgun', 10, 2),
  dualPistols: sheet('dualpistol', 16, 3),
  mineDropper: sheet('minegun', 18, 10),
  discGun: sheet('discgun', 8, 6),
  rocketLauncher: sheet('rocketlauncher', 10, 5),
  bullet: sheet('bullet', 4, 4),
  disc: sheet('disc', 7, 2),
  mine: sheet('mine', 8, 3),
  rocket: sheet('rocket', 6, 6),
  impact: sheet('BulletImpact', 4, 4),
  cloud: sheet('cloud', 8, 4),
  flame: sheet('fire', 5, 6),
} satisfies Record<string, SpriteDef>;

export type SpriteName = keyof typeof SPRITES;
