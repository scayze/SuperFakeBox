import {
  beginTick,
  type Body,
  type Box,
  createBody,
  moveAndCollide,
  overlaps,
  sweep,
  teleport,
} from '../physics/body.ts';
import { ENEMIES, ENRAGED_SPEED_FACTOR, type Enemy, type EnemyKind, pickEnemyKind } from './enemies.ts';
import { DRAWERS, ENEMY_SPAWN, FIRE, PLAYER_SPAWN, SOLIDS, WORLD_HEIGHT, WORLD_WIDTH } from './level.ts';
import { Particles } from './particles.ts';
import type { Projectile } from './projectiles.ts';
import type { SoundName } from './sounds.ts';
import { WEAPON_IDS, WEAPONS, type WeaponDef, type WeaponId } from './weapons.ts';

/** What the player wants to do this tick, independent of keyboard or touch. */
export interface Controls {
  move: -1 | 0 | 1;
  jump: boolean;
  fire: boolean;
  /** True only on the tick the fire button went down. */
  firePressed: boolean;
}

export const NO_CONTROLS: Controls = { move: 0, jump: false, fire: false, firePressed: false };

export interface Player {
  body: Body;
  facing: 1 | -1;
  grounded: boolean;
  dead: boolean;
  weapon: WeaponId;
  cooldown: number;
}

export interface Explosion {
  x: number;
  y: number;
  age: number;
}

const GRAVITY = 0.35;
const AIR_DRAG = 1.2;
const CORPSE = { gravity: 2, drag: 1.01 };

const PLAYER_ACCELERATION = 2;
const PLAYER_MAX_SPEED = 9;
const PLAYER_DRAG = 1.4;
const JUMP_VELOCITY = -18;
/** Holding jump makes the player float up, letting go pulls them down. */
const PLAYER_GRAVITY = { rising: 2.1, floating: 3, falling: 4 };

const MUZZLE_OFFSET_Y = 7;
const CRATE_SIZE = { w: 21, h: 33 };
const MIN_CRATE_DISTANCE = 150;

export const EXPLOSION_TICKS_PER_FRAME = 4;
export const EXPLOSION_DURATION = 36;
const EXPLOSION_RADIUS = 120;
const EXPLOSION_DAMAGE = 10;

const MAX_SHAKE = 60;
const NOTIFICATION_FADE = 2 / 255;

/**
 * The whole game state and its rules. It knows nothing about the browser: feed it
 * controls once per tick, then read the public fields to draw and play sounds.
 */
export class World {
  readonly player: Player;
  readonly enemies: Enemy[] = [];
  readonly projectiles: Projectile[] = [];
  readonly explosions: Explosion[] = [];
  readonly particles: Particles;
  /** Sounds triggered since they were last drained. */
  readonly sounds = new Set<SoundName>();
  readonly notification = { text: '', alpha: 0 };

  crate: Box = { x: 0, y: 0, ...CRATE_SIZE };
  score = 0;
  tick = 0;
  ticksSinceDeath = 0;

  readonly #random: () => number;
  #shakes: number[] = [];
  #ticksUntilSpawn = 0;

  constructor(random: () => number = Math.random) {
    this.#random = random;
    this.particles = new Particles(random);
    this.player = {
      body: createBody(PLAYER_SPAWN.x, PLAYER_SPAWN.y, 30, 45),
      facing: 1,
      grounded: false,
      dead: false,
      weapon: 'pistol',
      cooldown: 0,
    };
    this.restart();
  }

  restart(): void {
    this.enemies.length = 0;
    this.projectiles.length = 0;
    this.explosions.length = 0;
    this.particles.clear();
    this.#shakes = [];
    this.notification.alpha = 0;

    const { player } = this;
    teleport(player.body, PLAYER_SPAWN.x, PLAYER_SPAWN.y);
    player.body.vx = player.body.vy = 0;
    player.grounded = false;
    player.dead = false;
    player.weapon = 'pistol';
    player.cooldown = 0;

    this.score = 0;
    this.tick = 0;
    this.ticksSinceDeath = 0;
    this.#ticksUntilSpawn = 100;
    this.#placeCrate();
  }

  get weapon(): WeaponDef {
    return WEAPONS[this.player.weapon];
  }

  /** Strength of the screen shake in world pixels. */
  get shake(): number {
    let sum = 0;
    for (const shake of this.#shakes) sum += shake;
    return Math.min(sum, MAX_SHAKE) / 2.6;
  }

  update(controls: Controls): void {
    this.tick++;
    if (this.player.dead) this.ticksSinceDeath++;
    if (--this.#ticksUntilSpawn <= 0) {
      this.spawnEnemy(pickEnemyKind(this.#random));
      this.#ticksUntilSpawn = 20 + Math.floor(this.#random() * 101);
    }

    this.#updatePlayer(controls);
    this.#updateEnemies();
    this.#updateProjectiles();
    this.#updateExplosions();
    this.#checkPlayer();
    this.particles.update();

    this.#shakes = this.#shakes.map((shake) => shake - 1).filter((shake) => shake > 0);
    this.notification.alpha = Math.max(0, this.notification.alpha - NOTIFICATION_FADE);
  }

  spawnEnemy(kind: EnemyKind): Enemy {
    const def = ENEMIES[kind];
    const enemy: Enemy = {
      kind,
      body: createBody(ENEMY_SPAWN.x, ENEMY_SPAWN.y, def.w, def.h),
      hp: def.hp,
      speed: this.#random() < 0.5 ? -def.speed : def.speed,
      enraged: false,
      dying: false,
      age: 0,
    };
    this.enemies.push(enemy);
    return enemy;
  }

  equip(weapon: WeaponId): void {
    this.player.weapon = weapon;
    this.player.cooldown = 0;
    this.notification.text = WEAPONS[weapon].name;
    this.notification.alpha = 1;
  }

  #updatePlayer(controls: Controls): void {
    const { player } = this;
    const { body } = player;
    beginTick(body);
    if (player.dead) {
      if (body.y < WORLD_HEIGHT * 2) fall(body);
      return;
    }

    player.cooldown--;

    let gravity = PLAYER_GRAVITY.falling;
    if (controls.jump) {
      gravity = body.vy < -3 ? PLAYER_GRAVITY.rising : PLAYER_GRAVITY.floating;
      if (player.grounded) {
        body.vy += JUMP_VELOCITY;
        this.particles.emit('cloud', body.x, body.y + 22, {
          count: 1,
          maxSpeed: 0.25,
          angle: -Math.PI / 2,
          spread: 0,
        });
      }
    }

    if (controls.move !== 0) {
      body.vx += PLAYER_ACCELERATION * controls.move;
      player.facing = controls.move;
    }

    if ((this.weapon.automatic ? controls.fire : controls.firePressed) && player.cooldown <= 0) {
      this.#shoot();
    }

    body.vx = clamp(body.vx, -PLAYER_MAX_SPEED, PLAYER_MAX_SPEED);
    player.grounded = moveAndCollide(body, SOLIDS).floor;
    body.vx /= PLAYER_DRAG;
    body.vy += GRAVITY * gravity;
  }

  #shoot(): void {
    const { player, weapon } = this;
    const { body, facing: dir } = player;
    const muzzle = { x: body.x + weapon.reach * dir, y: body.y + MUZZLE_OFFSET_Y, dir };
    for (const projectile of weapon.fire(muzzle, this.#random)) {
      // Next to a wall the gun pokes into it, so mines are dropped at the player's feet instead.
      if (projectile.kind === 'mine' && SOLIDS.some((solid) => overlaps(projectile.body, solid))) {
        teleport(projectile.body, body.x, projectile.body.y);
      }
      this.projectiles.push(projectile);
    }
    body.vx -= weapon.knockback * dir;
    player.cooldown = weapon.cooldown;
    this.#addShake(weapon.shake);
    this.sounds.add(weapon.sound);
  }

  #updateEnemies(): void {
    for (const enemy of this.enemies) {
      const { body } = enemy;
      beginTick(body);
      enemy.age++;
      if (enemy.dying) fall(body);
      else if (ENEMIES[enemy.kind].flies) this.#fly(enemy);
      else walk(enemy);

      if (enemy.dying) continue;
      if (overlaps(body, FIRE)) this.#returnToTop(enemy);
      if (enemy.enraged && !ENEMIES[enemy.kind].flies && this.#random() < 0.5) {
        this.particles.emit('flame', body.x, body.y - body.h / 4, {
          count: 1,
          maxSpeed: 0.35 * Math.abs(enemy.speed),
          angle: enemy.speed > 0 ? Math.PI : 0,
          spread: Math.PI / 4,
          scale: 2.5,
        });
      }
    }
    removeWhere(this.enemies, ({ body }) => isFarOutside(body));
  }

  #fly({ body, speed }: Enemy): void {
    const target = this.player.body;
    const dx = target.x - body.x;
    const dy = target.y - body.y;
    const distance = Math.hypot(dx, dy) || 1;
    body.vx = (dx / distance) * Math.abs(speed);
    body.vy = (dy / distance) * Math.abs(speed);
    body.x += body.vx;
    body.y += body.vy;
  }

  #returnToTop(enemy: Enemy): void {
    teleport(enemy.body, ENEMY_SPAWN.x, enemy.body.h / 2);
    enemy.body.vx = enemy.body.vy = 0;
    if (this.#random() < 0.5) enemy.speed = -enemy.speed;
    if (!enemy.enraged) {
      enemy.enraged = true;
      if (!ENEMIES[enemy.kind].flies) enemy.speed *= ENRAGED_SPEED_FACTOR;
    }
  }

  #damage(enemy: Enemy, amount: number, vx: number, vy: number): void {
    enemy.hp -= amount;
    if (enemy.hp > 0 || enemy.dying) return;
    enemy.dying = true;
    enemy.body.vx = vx;
    enemy.body.vy = vy;
    this.sounds.add('enemy_death');
  }

  #updateProjectiles(): void {
    for (const projectile of this.projectiles) {
      if (projectile.kind === 'mine') this.#updateMine(projectile);
      else this.#updateShot(projectile);
    }
    removeWhere(this.projectiles, (projectile) => projectile.dead);
  }

  #updateMine(mine: Projectile): void {
    const { body } = mine;
    beginTick(body);
    moveAndCollide(body, SOLIDS);
    body.vx /= mine.drag;
    body.vy += GRAVITY;
    if (this.enemies.some((enemy) => !enemy.dying && overlaps(body, enemy.body))) {
      mine.dead = true;
      this.#explode(body.x, body.y, 'mine_explode');
    }
  }

  /** Bullets, discs and rockets are swept along their path, so they can't skip past thin enemies. */
  #updateShot(shot: Projectile): void {
    const { body } = shot;
    beginTick(body);

    let wall: Box | null = null;
    let travel = 1;
    for (const solid of SOLIDS) {
      const t = sweep(body, body.x, body.y, body.vx, body.vy, solid);
      if (t !== null && (wall === null || t < travel)) {
        wall = solid;
        travel = t;
      }
    }

    let victim: Enemy | null = null;
    for (const enemy of this.enemies) {
      if (enemy.dying) continue;
      const target = enemy.body;
      const t = sweep(
        body,
        body.x,
        body.y,
        body.vx - (target.x - target.px),
        body.vy - (target.y - target.py),
        target,
        target.px,
        target.py,
      );
      if (t === null || t > travel) continue;
      if (shot.kind === 'disc') {
        this.#damage(enemy, shot.damage, Math.sign(body.vx) * 10, -10);
      } else {
        victim = enemy;
        travel = t;
      }
    }

    body.x += body.vx * travel;
    body.y += body.vy * travel;

    if (victim || wall) {
      if (shot.kind === 'disc') this.#bounceDisc(shot, wall!);
      else this.#hit(shot, victim);
      return;
    }

    body.vx /= shot.drag;
    body.vy /= AIR_DRAG;
    if (body.vx ** 2 + body.vy ** 2 < 0.05) shot.dead = true;
  }

  #hit(shot: Projectile, victim: Enemy | null): void {
    const { body } = shot;
    shot.dead = true;
    if (shot.kind === 'rocket') {
      this.#explode(body.x, body.y, 'rocket_explode');
      return;
    }
    if (victim) this.#damage(victim, shot.damage, Math.sign(body.vx) * 10, -10);
    this.#addShake(6);
    this.particles.emit('impact', body.x, body.y, { count: 6, maxSpeed: 0.8 });
  }

  /** Discs come back once. Better not be in the way. */
  #bounceDisc(disc: Projectile, wall: Box): void {
    if (disc.bounced) {
      disc.dead = true;
      return;
    }
    const { body } = disc;
    const side = Math.sign(body.vx);
    disc.bounced = true;
    body.x = wall.x - (side * (wall.w + body.w)) / 2 - side;
    body.vx = -body.vx;
    this.sounds.add('discgun');
  }

  #explode(x: number, y: number, sound: SoundName): void {
    this.explosions.push({ x, y, age: 0 });
    this.#addShake(30);
    this.sounds.add(sound);
  }

  #updateExplosions(): void {
    for (const explosion of this.explosions) {
      explosion.age++;
      for (const enemy of this.enemies) {
        if (enemy.dying) continue;
        const dx = enemy.body.x - explosion.x;
        const dy = enemy.body.y - explosion.y;
        if (dx * dx + dy * dy >= EXPLOSION_RADIUS ** 2) continue;
        if (Math.abs(dx) > Math.abs(dy)) this.#damage(enemy, EXPLOSION_DAMAGE, Math.sign(dx) * 10, -10);
        else this.#damage(enemy, EXPLOSION_DAMAGE, 0, -15);
      }
    }
    removeWhere(this.explosions, ({ age }) => age >= EXPLOSION_DURATION);
  }

  #checkPlayer(): void {
    const { player } = this;
    if (player.dead) return;
    const { body } = player;

    if (overlaps(body, this.crate)) {
      this.score++;
      this.sounds.add('pickup');
      this.equip(this.#pick(WEAPON_IDS));
      this.#placeCrate();
    }

    const killed =
      overlaps(body, FIRE) ||
      this.enemies.some((enemy) => !enemy.dying && overlaps(body, enemy.body)) ||
      this.projectiles.some((shot) => shot.kind === 'disc' && overlaps(body, shot.body));
    if (!killed) return;

    player.dead = true;
    player.grounded = false;
    this.ticksSinceDeath = 0;
    body.vx = 0;
    body.vy = -15;
    this.#addShake(20);
    this.sounds.add('player_death');
  }

  #placeCrate(): void {
    const { w, h } = CRATE_SIZE;
    // A few tries to avoid handing out a free crate right next to the player.
    for (let attempt = 0; attempt < 8; attempt++) {
      const drawer = this.#pick(DRAWERS);
      const x = drawer.x + (this.#random() - 0.5) * (drawer.w - w);
      const y = drawer.y - (drawer.h + h) / 2;
      this.crate = { x, y, w, h };
      const { body } = this.player;
      if (Math.hypot(x - body.x, y - body.y) >= MIN_CRATE_DISTANCE) return;
    }
  }

  #addShake(strength: number): void {
    if (strength > 0) this.#shakes.push(strength);
  }

  #pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.#random() * items.length)]!;
  }
}

function walk(enemy: Enemy): void {
  const { body } = enemy;
  body.vx = enemy.speed;
  const { side } = moveAndCollide(body, SOLIDS);
  if (side?.border) enemy.speed = -enemy.speed;
  body.vy += GRAVITY;
}

/** Corpses tumble out of the level without touching anything. */
function fall(body: Body): void {
  body.x += body.vx;
  body.y += body.vy;
  body.vx /= CORPSE.drag;
  body.vy += GRAVITY * CORPSE.gravity;
}

function isFarOutside({ x, y }: Body): boolean {
  return x < -100 || x > WORLD_WIDTH + 100 || y > WORLD_HEIGHT + 100;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function removeWhere<T>(items: T[], shouldRemove: (item: T) => boolean): void {
  let kept = 0;
  for (const item of items) if (!shouldRemove(item)) items[kept++] = item;
  items.length = kept;
}
