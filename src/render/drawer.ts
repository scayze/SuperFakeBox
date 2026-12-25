import type { Box } from '../physics/body.ts';
import { PIXEL_SCALE } from '../game/sprites.ts';
import { getImage, type Images } from './images.ts';

/** Builds a drawer front of any size out of its edge, corner and knob tiles. */
export function paintDrawer(images: Images, box: Box): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const w = (canvas.width = Math.floor(box.w / PIXEL_SCALE));
  const h = (canvas.height = Math.floor(box.h / PIXEL_SCALE));
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const top = getImage(images, 'drawer_top');
  const bottom = getImage(images, 'drawer_bot');
  const side = getImage(images, 'drawer_side');
  const topCorner = getImage(images, 'drawer_top_corner');
  const bottomCorner = getImage(images, 'drawer_bot_corner');
  const knob = getImage(images, 'drawer_knob2');

  ctx.drawImage(getImage(images, 'drawer_bg'), 0, 0, w, h);
  ctx.drawImage(top, 0, 0, w, top.height);
  ctx.drawImage(bottom, 0, h - bottom.height, w, bottom.height);

  const paintSide = () => {
    ctx.drawImage(side, 0, 0, side.width, h);
    ctx.drawImage(topCorner, 0, 0);
    ctx.drawImage(bottomCorner, 0, h - bottomCorner.height);
  };
  paintSide();
  ctx.save();
  ctx.translate(w, 0);
  ctx.scale(-1, 1);
  paintSide();
  ctx.restore();

  ctx.drawImage(knob, Math.round(w / 2 - 6), Math.round(h / 2 - 5.5));
  return canvas;
}
