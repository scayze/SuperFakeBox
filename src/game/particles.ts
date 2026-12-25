import type { SpriteName } from './sprites.ts';

export interface Particle {
  sprite: SpriteName;
  x: number;
  y: number;
  vx: number;
  vy: number;
  scale: number;
  life: number;
  lifetime: number;
}

export interface Burst {
  count: number;
  maxSpeed: number;
  /** Direction in radians, and how far particles may stray from it to either side. */
  angle?: number;
  spread?: number;
  scale?: number;
}

const LIFETIME = 35;
const MAX_PARTICLES = 400;

export class Particles {
  readonly items: Particle[] = [];
  readonly #random: () => number;

  constructor(random: () => number) {
    this.#random = random;
  }

  emit(sprite: SpriteName, x: number, y: number, burst: Burst): void {
    const { count, maxSpeed, angle = 0, spread = Math.PI, scale = 3 } = burst;
    for (let i = 0; i < count && this.items.length < MAX_PARTICLES; i++) {
      const direction = angle + (this.#random() * 2 - 1) * spread;
      const speed = this.#random() * maxSpeed;
      this.items.push({
        sprite,
        x,
        y,
        vx: Math.cos(direction) * speed,
        vy: Math.sin(direction) * speed,
        scale,
        life: LIFETIME,
        lifetime: LIFETIME,
      });
    }
  }

  update(): void {
    let kept = 0;
    for (const p of this.items) {
      p.x += p.vx;
      p.y += p.vy;
      if (--p.life > 0) this.items[kept++] = p;
    }
    this.items.length = kept;
  }

  clear(): void {
    this.items.length = 0;
  }
}
