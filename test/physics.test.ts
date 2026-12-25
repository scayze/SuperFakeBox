import { describe, expect, it } from 'vitest';
import { beginTick, createBody, moveAndCollide, type Solid, sweep } from '../src/physics/body.ts';

const floor: Solid = { x: 100, y: 110, w: 200, h: 20, border: false };
const wall: Solid = { x: 210, y: 50, w: 20, h: 100, border: true };

describe('moveAndCollide', () => {
  it('lands a falling body exactly on the floor', () => {
    const body = createBody(100, 85, 20, 20, 0, 12);
    const contacts = moveAndCollide(body, [floor, wall]);
    expect(contacts.floor).toBe(true);
    expect(body).toMatchObject({ x: 100, y: 90, vy: 0 });
  });

  it('slides along the floor without snagging', () => {
    const body = createBody(20, 90, 20, 20, 5, 1);
    for (let i = 0; i < 10; i++) {
      beginTick(body);
      body.vy = 1;
      expect(moveAndCollide(body, [floor, wall])).toEqual({ floor: true, side: null });
    }
    expect(body.x).toBe(70);
  });

  it('stops at walls and reports them', () => {
    const body = createBody(185, 50, 20, 20, 9, 0);
    expect(moveAndCollide(body, [floor, wall]).side).toBe(wall);
    expect(body).toMatchObject({ x: 190, vx: 0 });
  });

  it('bumps its head without becoming grounded', () => {
    const body = createBody(100, 135, 20, 20, 0, -9);
    expect(moveAndCollide(body, [floor]).floor).toBe(false);
    expect(body).toMatchObject({ y: 130, vy: 0 });
  });
});

describe('sweep', () => {
  const target = { x: 100, y: 0, w: 10, h: 10 };
  const bullet = { x: 0, y: 0, w: 2, h: 2 };

  it('hits thin targets even when a single step jumps past them', () => {
    expect(sweep(bullet, 0, 0, 1000, 0, target)).toBeCloseTo(0.094);
  });

  it('misses targets beside, behind and out of reach', () => {
    expect(sweep(bullet, 0, 20, 1000, 0, target)).toBeNull();
    expect(sweep(bullet, 0, 0, -1000, 0, target)).toBeNull();
    expect(sweep(bullet, 0, 0, 50, 0, target)).toBeNull();
  });

  it('reports immediate contact when starting inside', () => {
    expect(sweep(bullet, 100, 0, 5, 0, target)).toBe(0);
  });
});
