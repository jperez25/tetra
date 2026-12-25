/** The Mountain theme: blocky rock pieces, a peak behind the grid and a mountain scene behind the game. */
import { nextRandom } from '../../../core/src';
import { COLORS, make, type Material } from '../sprites';

type Ctx = CanvasRenderingContext2D;

const SIZE = 96;

function mix(a: string, b: string, t: number): string {
  const channel = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2].map((i) => Math.round(channel(a, i) * (1 - t) + channel(b, i) * t).toString(16).padStart(2, '0')).join('')}`;
}

/** The piece colours, weathered towards stone but still easy to tell apart. */
export const ROCK_COLORS = Object.fromEntries(
  Object.entries(COLORS).map(([material, color]) => [material, material === 'junk' ? '#55504b' : mix(color, '#7d7266', 0.32)]),
) as Record<Material, string>;

function polygon(ctx: Ctx, points: (readonly [number, number])[], color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

/** A square-cut boulder with chipped corners and bevelled faces. */
export function rockBlock(material: Material): HTMLCanvasElement {
  return make(`rock-${material}`, (ctx, random) => {
    const chip = () => 3 + random() * 9;
    const far = SIZE - 2;
    const [a, b, c, d, e, f, g, h] = Array.from({ length: 8 }, chip);
    const rim: [number, number][] = [
      [2 + a!, 2], [far - b!, 2], [far, 2 + c!], [far, far - d!],
      [far - e!, far], [2 + f!, far], [2, far - g!], [2, 2 + h!],
    ];
    // The flat front face, a little uneven.
    const edge = () => 15 + random() * 7;
    const face: [number, number][] = [
      [edge(), edge()], [SIZE - edge(), edge()], [SIZE - edge(), SIZE - edge()], [edge(), SIZE - edge()],
    ];
    const base = ROCK_COLORS[material];
    polygon(ctx, rim, base);
    polygon(ctx, [rim[0]!, rim[1]!, face[1]!, face[0]!], mix(base, '#ffffff', 0.34));
    polygon(ctx, [rim[6]!, rim[7]!, rim[0]!, face[0]!, face[3]!], mix(base, '#ffffff', 0.16));
    polygon(ctx, [rim[2]!, rim[3]!, face[2]!, face[1]!, rim[1]!], mix(base, '#000000', 0.24));
    polygon(ctx, [rim[4]!, rim[5]!, face[3]!, face[2]!, rim[3]!], mix(base, '#000000', 0.42));
    polygon(ctx, face, base);

    ctx.save();
    ctx.beginPath();
    rim.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.closePath();
    ctx.clip();
    for (let i = 0; i < 110; i++) {
      ctx.fillStyle = random() < 0.45 ? 'rgba(255,245,230,0.22)' : 'rgba(25,15,5,0.25)';
      ctx.fillRect(random() * SIZE, random() * SIZE, 1.5 + random() * 3.5, 1.5 + random() * 3);
    }
    ctx.strokeStyle = 'rgba(25,15,8,0.55)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    let x = 20 + random() * 56;
    let y = 14;
    ctx.moveTo(x, y);
    for (let i = 0; i < 3; i++) ctx.lineTo((x += (random() - 0.5) * 30), (y += 10 + random() * 12));
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = 'rgba(20,12,6,0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    rim.forEach(([px, py]) => ctx.lineTo(px, py));
    ctx.closePath();
    ctx.stroke();
  });
}

function seeded(seed: number) {
  return () => {
    const [value, next] = nextRandom(seed);
    seed = next;
    return value;
  };
}

/** One peak with a shaded side and a jagged snow cap. */
function peak(ctx: Ctx, x: number, top: number, half: number, base: number, rock: string, shade: string) {
  const height = base - top;
  polygon(ctx, [[x - half, base], [x, top], [x + half, base]], rock);
  polygon(ctx, [[x, top], [x + half, base], [x + half * 0.2, base], [x + half * 0.08, top + height * 0.45]], shade);
  const snow = 0.24;
  polygon(ctx, [
    [x, top], [x + half * snow, top + height * snow], [x + half * 0.11, top + height * snow * 0.75],
    [x + half * 0.04, top + height * snow * 1.3], [x - half * 0.09, top + height * snow * 0.8],
    [x - half * snow, top + height * snow],
  ], '#eef4fa');
}

function pines(ctx: Ctx, random: () => number, w: number, base: number, count: number, tall: number, color: string) {
  for (let i = 0; i < count; i++) {
    const x = random() * w;
    const h = tall * (0.5 + random() * 0.5);
    polygon(ctx, [[x - h * 0.28, base], [x, base - h], [x + h * 0.28, base]], color);
  }
}

/** The full-window scene. It holds still, so it never distracts from the game. */
export function drawMountainScene(ctx: Ctx, w: number, h: number) {
  const random = seeded(4321);
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#2d5d9b');
  sky.addColorStop(0.6, '#a9c6e0');
  sky.addColorStop(1, '#e8d9c4');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  peak(ctx, w * 0.12, h * 0.36, w * 0.26, h, '#8496b0', '#7586a1');
  peak(ctx, w * 0.9, h * 0.3, w * 0.3, h, '#8496b0', '#7586a1');
  // The main mountain peeks out on both sides of the board.
  peak(ctx, w * 0.3, h * 0.14, w * 0.36, h, '#645f6b', '#4b4754');
  peak(ctx, w * 0.72, h * 0.42, w * 0.3, h, '#585563', '#43404c');
  pines(ctx, random, w, h * 0.93, Math.round(w / 22), h * 0.11, '#2b4a3c');
  ctx.fillStyle = '#20352a';
  ctx.fillRect(0, h * 0.92, w, h * 0.08);
  pines(ctx, random, w, h + 6, Math.round(w / 34), h * 0.18, '#172a21');
}

export function mountainPanel(ctx: Ctx, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = 'rgba(38,34,32,0.92)';
  ctx.strokeStyle = '#8d8478';
  ctx.lineWidth = 3;
  ctx.beginPath();
  // Cut corners, like a slab of stone.
  for (const [px, py] of [[x + 9, y], [x + w - 7, y], [x + w, y + 8], [x + w, y + h - 10], [x + w - 9, y + h], [x + 7, y + h], [x, y + h - 8], [x, y + 10]]) {
    ctx.lineTo(px!, py!);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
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
  const random = seeded(99);

  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#0f1f3d');
  sky.addColorStop(1, '#4a5b7a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.15 + random() * 0.3})`;
    ctx.fillRect(random() * w, random() * h * 0.4, 1.5, 1.5);
  }
  peak(ctx, w * 0.82, h * 0.52, w * 0.6, h, '#39415a', '#31384e');
  peak(ctx, w * 0.42, h * 0.3, w * 0.8, h, '#454250', '#35323f');
  pines(ctx, random, w, h, 14, size * 2.2, '#16261f');
  // Dim it all, so the pieces stand out.
  ctx.fillStyle = 'rgba(6,10,22,0.42)';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(235,230,220,0.08)';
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
  ctx.strokeStyle = '#8d8478';
  ctx.lineWidth = FRAME;
  ctx.strokeRect(FRAME / 2, FRAME / 2, w - FRAME, h - FRAME);
  return canvas;
}

export function mountainBoard(ctx: Ctx, left: number, top: number, size: number, width: number, height: number) {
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
