import { COLORS, make, type Material } from '../sprites';

const SIZE = 96;
const INSET = 2;

/** Classic solid blocks with a little shade in the corners. */
export function solidBlock(material: Material): HTMLCanvasElement {
  return make(`solid-${material}`, (ctx) => {
    const mid = SIZE / 2;
    const block = new Path2D();
    block.roundRect(INSET, INSET, SIZE - INSET * 2, SIZE - INSET * 2, 5);
    ctx.fillStyle = COLORS[material];
    ctx.fill(block);

    // Clear through the middle, deepening only as it reaches the corners.
    const shade = ctx.createRadialGradient(mid, mid, SIZE * 0.3, mid, mid, SIZE * 0.69);
    shade.addColorStop(0, 'rgba(0,10,30,0)');
    shade.addColorStop(0.45, 'rgba(0,10,30,0.07)');
    shade.addColorStop(1, 'rgba(0,10,30,0.42)');
    ctx.fillStyle = shade;
    ctx.fill(block);

    // A fine edge keeps neighbours of one colour countable.
    ctx.strokeStyle = 'rgba(0,10,30,0.28)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(INSET + 1.5, INSET + 1.5, SIZE - INSET * 2 - 3, SIZE - INSET * 2 - 3, 4);
    ctx.stroke();
  });
}
