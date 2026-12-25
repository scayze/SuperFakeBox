import { beforeEach, describe, expect, it } from 'vitest';
import { overlaps, teleport } from '../src/physics/body.ts';
import { DRAWERS, SOLIDS } from '../src/game/level.ts';
import { createProjectile } from '../src/game/projectiles.ts';
import { WEAPON_IDS, type WeaponId } from '../src/game/weapons.ts';
import { type Controls, NO_CONTROLS, World } from '../src/game/world.ts';

/** Small seedable generator (mulberry32), so every run plays out the same. */
function seeded(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const press = (controls: Partial<Controls>): Controls => ({ ...NO_CONTROLS, ...controls });

let world: World;

function run(ticks: number, controls: Controls = NO_CONTROLS): void {
  for (let i = 0; i < ticks; i++) world.update(controls);
}

/** Keeps the player out of trouble so a test can look at everything else. */
function parkPlayer(): void {
  teleport(world.player.body, 30, 332.5);
  world.player.body.vx = world.player.body.vy = 0;
}

/** A world where nothing spawns within the first 100 ticks and the player stands on the middle drawer. */
beforeEach(() => {
  world = new World(seeded(1));
  world.crate = { ...world.crate, x: 1150, y: 338.5 };
  run(20);
});

describe('player', () => {
  it('stands on the drawer below the spawn point', () => {
    expect(world.player.grounded).toBe(true);
    expect(world.player.body.y).toBe(535 - 22.5);
  });

  it('runs at 7 pixels per tick', () => {
    run(20, press({ move: 1 }));
    const { x } = world.player.body;
    run(1, press({ move: 1 }));
    expect(world.player.body.x - x).toBeCloseTo(7, 1);
  });

  it('jumps higher when jump is held, high enough for the next drawer', () => {
    const peak = (hold: number) => {
      world.restart();
      run(20);
      const start = world.player.body.y;
      let top = start;
      for (let i = 0; i < 60; i++) {
        world.update(press({ jump: i < hold }));
        top = Math.min(top, world.player.body.y);
      }
      return start - top;
    };
    expect(peak(60)).toBeGreaterThan(180);
    expect(peak(1)).toBeLessThan(120);
  });

  it('dies in the fire, and can restart', () => {
    teleport(world.player.body, 600, 750);
    run(10);
    expect(world.player.dead).toBe(true);
    expect(world.sounds).toContain('player_death');
    world.restart();
    expect(world.player.dead).toBe(false);
    expect(world.score).toBe(0);
  });

  it('dies when touching an enemy', () => {
    const fork = world.spawnEnemy('fork');
    teleport(fork.body, 560, 500);
    run(10);
    expect(world.player.dead).toBe(true);
  });
});

describe('crates', () => {
  it('give a point and a new weapon, and appear on top of a drawer', () => {
    for (let i = 1; i <= 100; i++) {
      teleport(world.player.body, Math.max(15, Math.min(1185, world.crate.x)), world.crate.y - 6);
      world.enemies.length = 0;
      world.update(NO_CONTROLS);
      expect(world.score).toBe(i);
      const feet = world.crate.y + world.crate.h / 2;
      expect(DRAWERS.some((d) => d.y - d.h / 2 === feet)).toBe(true);
      expect(SOLIDS.some((solid) => overlaps(world.crate, solid))).toBe(false);
    }
  });
});

describe('enemies', () => {
  it('always find their way into the fire, then come back enraged', () => {
    for (const kind of ['fork', 'massiveFork'] as const) {
      for (const direction of [-1, 1]) {
        world = new World(seeded(2));
        const enemy = world.spawnEnemy(kind);
        const calmSpeed = Math.abs(enemy.speed);
        enemy.speed = calmSpeed * direction;
        for (let i = 0; i < 1500 && !enemy.enraged; i++) {
          parkPlayer();
          world.update(NO_CONTROLS);
        }
        expect(enemy.enraged).toBe(true);
        expect(Math.abs(enemy.speed)).toBeCloseTo(calmSpeed * 1.5);
        expect(enemy.body.y).toBeLessThan(100);
      }
    }
  });

  it('flies chase the player through drawers', () => {
    const fly = world.spawnEnemy('fly');
    run(50);
    const { body } = world.player;
    expect(Math.hypot(fly.body.x - body.x, fly.body.y - body.y)).toBeLessThan(400);
  });
});

describe('weapons', () => {
  /** Puts an enemy that holds still in front of the player. */
  function target(kind: 'fork' | 'massiveFork', distance: number) {
    const enemy = world.spawnEnemy(kind);
    teleport(enemy.body, world.player.body.x + distance, 535 - enemy.body.h / 2);
    enemy.speed = 0;
    return enemy;
  }

  it('the pistol fires once per press and kills a fork with one shot', () => {
    const fork = target('fork', 150);
    world.update(press({ fire: true, firePressed: true }));
    run(20, press({ fire: true }));
    expect(world.projectiles).toHaveLength(0);
    expect(fork.dying).toBe(true);
  });

  it('the machine gun keeps firing while held', () => {
    world.equip('machineGun');
    run(1, press({ fire: true }));
    expect(world.projectiles).toHaveLength(1);
    world.projectiles.length = 0;
    run(3, press({ fire: true }));
    expect(world.projectiles).toHaveLength(0);
    run(1, press({ fire: true }));
    expect(world.projectiles).toHaveLength(1);
  });

  it('dual pistols hit both sides', () => {
    world.equip('dualPistols');
    const left = target('fork', -150);
    const right = target('fork', 150);
    world.update(press({ firePressed: true }));
    run(20);
    expect([left.hp, right.hp]).toEqual([1, 1]);
  });

  it('discs cut through several enemies, bounce once, and kill a careless thrower', () => {
    world.equip('discGun');
    const first = target('massiveFork', 100);
    const second = target('massiveFork', 180);
    world.update(press({ fire: true }));
    run(20);
    expect(first.dying && second.dying).toBe(true);
    expect(world.player.dead).toBe(false);
    for (let i = 0; i < 80; i++) {
      world.enemies.length = 0;
      world.update(NO_CONTROLS);
    }
    expect(world.player.dead).toBe(true);
  });

  it('rockets explode and take out everything nearby', () => {
    world.equip('rocketLauncher');
    const near = target('massiveFork', 200);
    const behind = target('fork', 260);
    world.update(press({ fire: true }));
    run(20);
    expect(near.dying && behind.dying).toBe(true);
    expect(world.sounds).toContain('rocket_explode');
  });

  it('mines wait for an enemy', () => {
    world.equip('mineDropper');
    world.update(press({ fire: true }));
    teleport(world.player.body, 30, 332.5);
    run(40);
    expect(world.projectiles).toHaveLength(1);
    const fork = target('fork', 595);
    run(3);
    expect(world.projectiles).toHaveLength(0);
    expect(fork.dying).toBe(true);
  });

  it('never leave anything stuck inside a wall when fired right next to it', () => {
    for (const weapon of WEAPON_IDS) {
      if (weapon === 'discGun') continue;
      world.restart();
      teleport(world.player.body, 1185, 332.5);
      world.equip(weapon);
      world.update(press({ move: 1, fire: true, firePressed: true }));
      run(5);
      for (const { body } of world.projectiles) {
        expect(SOLIDS.some((solid) => overlaps(body, solid))).toBe(false);
      }
    }
  });
});

describe('robustness', () => {
  it('survives a long random game without leaking or escaping bodies', () => {
    const random = seeded(7);
    world = new World(random);
    let controls = NO_CONTROLS;
    for (let i = 0; i < 60 * 60 * 10; i++) {
      if (i % 12 === 0) {
        controls = press({
          move: (Math.floor(random() * 3) - 1) as Controls['move'],
          jump: random() < 0.6,
          fire: random() < 0.7,
          firePressed: random() < 0.7,
        });
        if (random() < 0.05) world.equip(WEAPON_IDS[Math.floor(random() * WEAPON_IDS.length)] as WeaponId);
      }
      world.update(controls);
      const { body, dead } = world.player;
      if (!dead) expect(body.x > 14 && body.x < 1186 && body.y > 22 && body.y < 778).toBe(true);
      if (world.ticksSinceDeath > 60) world.restart();
    }
    expect(world.projectiles.length).toBeLessThan(200);
    expect(world.particles.items.length).toBeLessThanOrEqual(400);
  });

  it('simulates a hopelessly crowded kitchen well within a frame', () => {
    for (let i = 0; i < 300; i++) world.spawnEnemy('massiveFork').hp = Infinity;
    const start = performance.now();
    for (let i = 0; i < 300; i++) {
      parkPlayer();
      while (world.projectiles.length < 200) {
        world.projectiles.push(createProjectile('bullet', 600, 300, { vx: 15, damage: 1 }));
      }
      world.update(NO_CONTROLS);
    }
    const msPerTick = (performance.now() - start) / 300;
    console.log(`300 enemies and 200 bullets: ${msPerTick.toFixed(2)} ms per tick`);
    expect(msPerTick).toBeLessThan(1000 / 60);
  });
});
