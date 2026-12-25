export const SOUND_NAMES = [
  'discgun',
  'enemy_death',
  'machinegun',
  'mine_explode',
  'minegun',
  'pickup',
  'pistol',
  'player_death',
  'rocket_explode',
  'rocket_launch',
  'shotgun',
] as const;

export type SoundName = (typeof SOUND_NAMES)[number];
