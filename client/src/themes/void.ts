/** The Void theme: flat colour blocks on a bare black and grey grid. */
import { COLORS, make, type Material } from '../sprites';

type Ctx = CanvasRenderingContext2D;

const SIZE = 96;
/** The gap round each block, so neighbours of one colour stay countable. */
const INSET = 3;

export function voidBlock(material: Material): HTMLCanvasElement {
  return make(`void-${material}`, (ctx) => {
    ctx.fillStyle = COLORS[material];
    ctx.fillRect(INSET, INSET, SIZE - INSET * 2, SIZE - INSET * 2);
  });
}

export function voidPanel(ctx: Ctx, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = '#000000';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#3a3a3a';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
}

export function voidBoard(ctx: Ctx, left: number, top: number, size: number, width: number, height: number) {
  voidPanel(ctx, left, top, width * size, height * size);
  ctx.strokeStyle = '#262626';
  ctx.beginPath();
  for (let x = 1; x < width; x++) {
    ctx.moveTo(left + x * size, top);
    ctx.lineTo(left + x * size, top + height * size);
  }
  for (let y = 1; y < height; y++) {
    ctx.moveTo(left, top + y * size);
    ctx.lineTo(left + width * size, top + y * size);
  }
  ctx.stroke();
}
