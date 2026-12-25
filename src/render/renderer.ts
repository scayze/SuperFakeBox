import type { Body } from '../physics/body.ts';
import { ENEMIES, type Enemy } from '../game/enemies.ts';
import { DRAWERS, FIRE, WORLD_HEIGHT, WORLD_WIDTH } from '../game/level.ts';
import type { ProjectileKind } from '../game/projectiles.ts';
import { PIXEL_SCALE, SPRITES, type SpriteName } from '../game/sprites.ts';
import { EXPLOSION_TICKS_PER_FRAME, type World } from '../game/world.ts';
import { paintDrawer } from './drawer.ts';
import { getImage, type Images } from './images.ts';

const FONT = 'Pixeled, monospace';
const BACKDROP_COLOR = '#1d0f07';
const MAX_PIXEL_RATIO = 2;
/** The backdrop is larger than the world, so parallax and screen shake never reveal its edge. */
const BACKDROP_SCALE = 1.5;
const BACKDROP_OFFSET = { x: -90, y: -40 };

const PROJECTILE_SPRITES: Record<ProjectileKind, SpriteName> = {
  bullet: 'bullet',
  disc: 'disc',
  rocket: 'rocket',
  mine: 'mine',
};

interface SpriteOptions {
  frame?: number;
  flip?: boolean;
  rotation?: number;
  scale?: number;
  alpha?: number;
}

export class Renderer {
  readonly #canvas: HTMLCanvasElement;
  readonly #ctx: CanvasRenderingContext2D;
  readonly #backdrop: HTMLImageElement;
  readonly #sheets: Record<SpriteName, HTMLImageElement>;
  readonly #drawers: readonly { canvas: HTMLCanvasElement; x: number; y: number }[];
  readonly #reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  /** Where the world sits on the canvas, in device pixels. */
  #view = { x: 0, y: 0, scale: 1 };
  /** The transform sprites are drawn with: the view plus screen shake. */
  #origin = { x: 0, y: 0 };

  constructor(canvas: HTMLCanvasElement, images: Images) {
    this.#canvas = canvas;
    this.#ctx = canvas.getContext('2d', { alpha: false })!;
    this.#backdrop = getImage(images, 'kitchen');
    this.#sheets = Object.fromEntries(
      Object.entries(SPRITES).map(([name, { file }]) => [name, getImage(images, file)]),
    ) as Record<SpriteName, HTMLImageElement>;
    this.#drawers = DRAWERS.map((box) => ({
      canvas: paintDrawer(images, box),
      x: box.x - box.w / 2,
      y: box.y - box.h / 2,
    }));
    this.resize();
  }

  /** Fits the world into the canvas: centred in landscape, at the top in portrait. */
  resize(): void {
    const ratio = Math.min(devicePixelRatio || 1, MAX_PIXEL_RATIO);
    const width = (this.#canvas.width = Math.round(this.#canvas.clientWidth * ratio));
    const height = (this.#canvas.height = Math.round(this.#canvas.clientHeight * ratio));
    const scale = Math.min(width / WORLD_WIDTH, height / WORLD_HEIGHT);
    const spareHeight = height - WORLD_HEIGHT * scale;
    this.#view = {
      x: Math.round((width - WORLD_WIDTH * scale) / 2),
      y: Math.round(height > width ? spareHeight * 0.3 : spareHeight / 2),
      scale,
    };
  }

  /** `alpha` is how far we are between the previous tick (0) and the current one (1). */
  render(world: World, alpha: number, showPlayer: boolean): void {
    const ctx = this.#ctx;
    const { x, y, scale } = this.#view;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = BACKDROP_COLOR;
    ctx.fillRect(0, 0, this.#canvas.width, this.#canvas.height);

    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, WORLD_WIDTH * scale, WORLD_HEIGHT * scale);
    ctx.clip();

    const shake = this.#reducedMotion.matches ? 0 : world.shake * scale;
    const phase = (world.tick + alpha) / 2.5;
    this.#origin = { x: x + shake * Math.sin(phase), y: y + shake * Math.cos(phase) };

    this.#drawBackdrop(lerp(world.player.body, alpha).x);
    ctx.imageSmoothingEnabled = false;
    this.#drawScenery(world);
    this.#drawEntities(world, alpha);
    if (showPlayer) {
      this.#drawPlayer(world, alpha);
      this.#drawHud(world);
    }
    this.#drawEffects(world);
    ctx.restore();
  }

  #worldTransform(): void {
    const { scale } = this.#view;
    this.#ctx.setTransform(scale, 0, 0, scale, this.#origin.x, this.#origin.y);
  }

  #drawBackdrop(playerX: number): void {
    this.#worldTransform();
    this.#ctx.imageSmoothingEnabled = true;
    const image = this.#backdrop;
    this.#ctx.drawImage(
      image,
      BACKDROP_OFFSET.x - (playerX - WORLD_WIDTH / 2) / 10,
      BACKDROP_OFFSET.y,
      image.width * BACKDROP_SCALE,
      image.height * BACKDROP_SCALE,
    );
    // The kitchen is bright, and so is our egg. Dim it to keep the action readable.
    this.#ctx.fillStyle = BACKDROP_COLOR;
    this.#ctx.globalAlpha = 0.35;
    this.#ctx.fillRect(-100, -100, WORLD_WIDTH + 200, WORLD_HEIGHT + 200);
    this.#ctx.globalAlpha = 1;
  }

  #drawScenery(world: World): void {
    // Two flames side by side fill the pit, out of step so they don't look like twins.
    const frame = Math.floor(world.tick / 3);
    this.#sprite('fireplace', FIRE.x - 22, FIRE.y, { frame });
    this.#sprite('fireplace', FIRE.x + 22, FIRE.y, { frame: frame + 3, flip: true });
    this.#worldTransform();
    for (const { canvas, x, y } of this.#drawers) {
      this.#ctx.drawImage(canvas, x, y, canvas.width * PIXEL_SCALE, canvas.height * PIXEL_SCALE);
    }
  }

  #drawEntities(world: World, alpha: number): void {
    this.#sprite('crate', world.crate.x, world.crate.y);

    for (const { kind, body } of world.projectiles) {
      const { x, y } = lerp(body, alpha);
      this.#sprite(PROJECTILE_SPRITES[kind], x, y, { flip: body.vx < 0 });
    }
    for (const enemy of world.enemies) this.#drawEnemy(enemy, alpha);
  }

  #drawEffects(world: World): void {
    for (const { x, y, age } of world.explosions) {
      this.#sprite('explosion', x, y, { frame: Math.floor(age / EXPLOSION_TICKS_PER_FRAME) });
    }
    for (const p of world.particles.items) {
      this.#sprite(p.sprite, p.x, p.y, { scale: p.scale, alpha: p.life / p.lifetime });
    }
    this.#ctx.globalAlpha = 1;
  }

  #drawEnemy(enemy: Enemy, alpha: number): void {
    const { body, enraged, dying, age } = enemy;
    const def = ENEMIES[enemy.kind];
    const { x, y } = lerp(body, alpha);
    // Enraged enemies are animated 6 times as fast, except for the flies, which don't care.
    const ticksPerFrame = enraged && !def.flies ? Math.ceil(def.ticksPerFrame / 6) : def.ticksPerFrame;
    this.#sprite(enraged ? def.enragedSprite : def.sprite, x, y, {
      frame: Math.floor(age / ticksPerFrame),
      flip: body.vx < 0,
      rotation: dying ? tumble(body) : 0,
    });
  }

  #drawPlayer(world: World, alpha: number): void {
    const { player, tick, weapon } = world;
    const { body, facing, grounded, dead } = player;
    const { x, y } = lerp(body, alpha);
    const flip = facing < 0;

    if (dead) this.#sprite('playerIdle', x, y, { flip, rotation: tumble(body) });
    else if (!grounded) this.#sprite('playerJump', x, y, { frame: Math.floor(tick / 5), flip });
    else if (Math.abs(body.vx) < 2) this.#sprite('playerIdle', x, y, { frame: Math.floor(tick / 5), flip });
    else this.#sprite('playerWalk', x, y, { frame: Math.floor(tick / 4), flip });

    if (!dead) this.#sprite(weapon.sprite, x + weapon.reach * facing, y + 7, { flip });
  }

  #drawHud(world: World): void {
    const { player, score, notification } = world;
    if (player.dead) this.#text(String(score), WORLD_HEIGHT / 2, 150);
    else this.#text(String(score), 100, 36);
    if (notification.alpha > 0) this.#text(notification.text, 175, 30, notification.alpha);
  }

  #text(text: string, y: number, size: number, alpha = 1): void {
    const ctx = this.#ctx;
    this.#worldTransform();
    ctx.globalAlpha = alpha;
    ctx.font = `${size}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = BACKDROP_COLOR;
    ctx.fillText(text, WORLD_WIDTH / 2 + size / 10, y + size / 10);
    ctx.fillStyle = '#fff';
    ctx.fillText(text, WORLD_WIDTH / 2, y);
    ctx.globalAlpha = 1;
  }

  /** Draws a sprite centred on a world position. Frames wrap around. */
  #sprite(name: SpriteName, x: number, y: number, options: SpriteOptions = {}): void {
    const { frame = 0, flip = false, rotation = 0, scale = PIXEL_SCALE, alpha = 1 } = options;
    const { w, h, frames } = SPRITES[name];
    const ctx = this.#ctx;
    const size = scale * this.#view.scale;
    const cos = Math.cos(rotation) * size;
    const sin = Math.sin(rotation) * size;
    const mirror = flip ? -1 : 1;
    ctx.setTransform(
      cos * mirror,
      sin * mirror,
      -sin,
      cos,
      this.#origin.x + x * this.#view.scale,
      this.#origin.y + y * this.#view.scale,
    );
    ctx.globalAlpha = alpha;
    ctx.drawImage(this.#sheets[name], (frame % frames) * w, 0, w, h, -w / 2, -h / 2, w, h);
  }
}

function lerp(body: Body, alpha: number): { x: number; y: number } {
  return {
    x: body.px + (body.x - body.px) * alpha,
    y: body.py + (body.y - body.py) * alpha,
  };
}

/** Falling corpses point where they are going. */
function tumble({ vx, vy }: Body): number {
  return Math.atan2(vy, vx) + Math.PI / 2;
}
