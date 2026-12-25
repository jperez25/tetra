/** The Jungle grid: a shaded forest floor inside a bamboo frame hung with leaves. */
import { nextRandom } from '../../../core/src';

type Ctx = CanvasRenderingContext2D;

function leaf(ctx: Ctx, x: number, y: number, r: number, angle: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.42, angle, 0, Math.PI * 2);
  ctx.fill();
}

function bamboo(ctx: Ctx, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = '#a58a3c';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(255,240,170,0.35)';
  if (w > h) ctx.fillRect(x, y + 1, w, 1.5);
  else ctx.fillRect(x + 1, y, 1.5, h);
  ctx.fillStyle = '#5d4a1c';
  for (let d = 14; d < Math.max(w, h); d += 30) {
    if (w > h) ctx.fillRect(x + d, y, 3, h);
    else ctx.fillRect(x, y + d, w, 3);
  }
}

export function junglePanel(ctx: Ctx, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = 'rgba(10,38,22,0.93)';
  ctx.strokeStyle = '#a58a3c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
  leaf(ctx, x + 9, y + 5, 11, 0.5, '#3f9d4c');
  leaf(ctx, x + w - 9, y + 5, 11, -0.5, '#5cb85a');
}

const boards = new Map<string, HTMLCanvasElement>();
const FRAME = 5;

/** Painted once per size, then stamped. */
function paintBoard(size: number, width: number, height: number, scale: number): HTMLCanvasElement {
  const w = width * size + FRAME * 2;
  const h = height * size + FRAME * 2;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w * scale);
  canvas.height = Math.ceil(h * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  let seed = 77;
  const random = () => {
    const [value, next] = nextRandom(seed);
    seed = next;
    return value;
  };

  const ground = ctx.createLinearGradient(0, 0, 0, h);
  ground.addColorStop(0, '#0c2a1a');
  ground.addColorStop(1, '#14240f');
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, w, h);
  // Fallen leaves, kept faint so the snakes stand out.
  for (let i = 0; i < width * height * 0.6; i++) {
    leaf(ctx, random() * w, random() * h, size * (0.25 + random() * 0.4), random() * 3, `rgba(80,160,70,${0.05 + random() * 0.09})`);
  }
  ctx.strokeStyle = 'rgba(200,255,180,0.07)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 1; x < width; x++) {
    ctx.moveTo(FRAME + x * size, FRAME);
    ctx.lineTo(FRAME + x * size, h - FRAME);
  }
  for (let y = 1; y < height; y++) {
    ctx.moveTo(FRAME, FRAME + y * size);
    ctx.lineTo(w - FRAME, FRAME + y * size);
  }
  ctx.stroke();

  bamboo(ctx, 0, 0, FRAME, h);
  bamboo(ctx, w - FRAME, 0, FRAME, h);
  bamboo(ctx, 0, 0, w, FRAME);
  bamboo(ctx, 0, h - FRAME, w, FRAME);
  for (let i = 0; i < 26; i++) {
    const side = i % 2 ? w - 3 : 3;
    leaf(ctx, side, random() * h, 6 + random() * 4, (i % 2 ? -1 : 1) * (0.3 + random()), i % 3 ? '#3f9d4c' : '#6cc45a');
  }
  return canvas;
}

export function jungleBoard(ctx: Ctx, left: number, top: number, size: number, width: number, height: number) {
  // Match the screen's pixel density.
  const scale = ctx.getTransform().a || 1;
  const key = `${size}x${width}x${height}@${scale}`;
  let board = boards.get(key);
  if (!board) {
    if (boards.size > 4) boards.clear();
    boards.set(key, (board = paintBoard(size, width, height, scale)));
  }
  ctx.drawImage(board, left - FRAME, top - FRAME, width * size + FRAME * 2, height * size + FRAME * 2);
}
