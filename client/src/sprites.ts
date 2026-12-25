import { nextRandom, type PieceKind } from '../../core/src';

export type Material = PieceKind | 'junk';

export const COLORS: Record<Material, string> = {
  I: '#35c5dc', O: '#e9bd45', T: '#9d6fe0', S: '#45bf7c',
  Z: '#e2606c', J: '#4c7fe0', L: '#e98a3c', junk: '#596773',
};

const SIZE = 96;
const cache = new Map<string, HTMLCanvasElement>();

export function make(key: string, paint: (ctx: CanvasRenderingContext2D, random: () => number) => void) {
  let sprite = cache.get(key);
  if (sprite) return sprite;
  sprite = document.createElement('canvas');
  sprite.width = sprite.height = SIZE;
  let seed = [...key].reduce((n, c) => n * 31 + c.charCodeAt(0), 7) >>> 0;
  paint(sprite.getContext('2d')!, () => {
    const [value, next] = nextRandom(seed);
    seed = next;
    return value;
  });
  cache.set(key, sprite);
  return sprite;
}

/** A shaded, speckled pebble. Drawn once per colour, then stamped. */
export function pebble(material: Material): HTMLCanvasElement {
  return make(material, (ctx, random) => {
    const outline = new Path2D();
    const inset = 4;
    // Slightly uneven corners keep it from looking like a plastic tile.
    outline.roundRect(inset, inset, SIZE - inset * 2, SIZE - inset * 2,
      [0, 1, 2, 3].map(() => 22 + random() * 16));

    ctx.fillStyle = COLORS[material];
    ctx.fill(outline);
    ctx.save();
    ctx.clip(outline);

    const shade = ctx.createRadialGradient(SIZE * 0.34, SIZE * 0.28, 4, SIZE * 0.5, SIZE * 0.5, SIZE * 0.72);
    shade.addColorStop(0, 'rgba(255,255,255,0.45)');
    shade.addColorStop(0.45, 'rgba(255,255,255,0)');
    shade.addColorStop(1, 'rgba(0,10,25,0.55)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, SIZE, SIZE);

    for (let i = 0; i < (material === 'junk' ? 150 : 90); i++) {
      ctx.fillStyle = random() < 0.5 ? 'rgba(255,255,255,0.2)' : 'rgba(0,20,40,0.22)';
      ctx.beginPath();
      ctx.arc(random() * SIZE, random() * SIZE, 0.8 + random() * 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    // A faint vein across the stone.
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, SIZE * (0.3 + random() * 0.4));
    ctx.quadraticCurveTo(SIZE / 2, random() * SIZE, SIZE, SIZE * (0.3 + random() * 0.4));
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = 'rgba(0,10,25,0.45)';
    ctx.lineWidth = 3;
    ctx.stroke(outline);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.ellipse(SIZE * 0.33, SIZE * 0.24, SIZE * 0.14, SIZE * 0.07, -0.5, 0, Math.PI * 2);
    ctx.fill();
  });
}

export function pearl(): HTMLCanvasElement {
  return make('pearl', (ctx) => {
    const mid = SIZE / 2;
    const body = ctx.createRadialGradient(mid - 12, mid - 14, 3, mid, mid, 34);
    body.addColorStop(0, '#ffffff');
    body.addColorStop(0.5, '#f1e9ff');
    body.addColorStop(0.8, '#c4dcea');
    body.addColorStop(1, '#8d9bb8');
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 8;
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(mid, mid, 26, 0, Math.PI * 2);
    ctx.fill();
  });
}

/** Where the middle of a bomb's round body sits, as a share of the cell. */
export const BOMB_CENTER = { x: 45 / SIZE, y: 54 / SIZE };

/** A round bomb with a cap and a lit fuse, in the piece's colour. Junk is a dud: flat grey, unlit. */
export function bomb(material: Material): HTMLCanvasElement {
  return make(`bomb-${material}`, (ctx) => {
    const x = SIZE * BOMB_CENTER.x;
    const y = SIZE * BOMB_CENTER.y;
    const r = 39;
    const dud = material === 'junk';
    const body = new Path2D();
    body.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = COLORS[material];
    ctx.fill(body);

    const shade = ctx.createRadialGradient(x - 13, y - 14, 3, x - 4, y - 4, r + 6);
    shade.addColorStop(0, dud ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.5)');
    shade.addColorStop(0.4, 'rgba(255,255,255,0)');
    shade.addColorStop(1, 'rgba(0,5,12,0.6)');
    ctx.fillStyle = shade;
    ctx.fill(body);
    ctx.strokeStyle = 'rgba(2,8,16,0.9)';
    ctx.lineWidth = 5;
    ctx.stroke(body);
    if (!dud) {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.ellipse(x - 17, y - 18, 10, 6, -0.7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Cap, tilted to the upper right.
    ctx.save();
    ctx.translate(x + 27, y - 27);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = dud ? '#3a424b' : '#2b333d';
    ctx.strokeStyle = dud ? '#7b858f' : '#c3ced8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-13, -9, 26, 18, 4);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = dud ? '#77716a' : '#e8c893';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + 33, y - 33);
    ctx.quadraticCurveTo(x + 35, y - 49, x + 43, y - 45);
    ctx.stroke();
    if (dud) return;
    const spark = ctx.createRadialGradient(x + 42, y - 44, 1, x + 42, y - 44, 11);
    spark.addColorStop(0, '#ffffff');
    spark.addColorStop(0.35, '#ffe27a');
    spark.addColorStop(1, 'rgba(255,110,20,0)');
    ctx.fillStyle = spark;
    ctx.beginPath();
    ctx.arc(x + 42, y - 44, 11, 0, Math.PI * 2);
    ctx.fill();
  });
}

/** A pearl in a dark setting, so it stands out even on a yellow bomb. */
export function setPearl(): HTMLCanvasElement {
  return make('set-pearl', (ctx) => {
    ctx.fillStyle = 'rgba(4,12,24,0.85)';
    ctx.beginPath();
    ctx.arc(SIZE / 2, SIZE / 2, 33, 0, Math.PI * 2);
    ctx.fill();
    ctx.drawImage(pearl(), 0, 0);
  });
}

const GLOWS = {
  fire: ['rgba(255,252,220,1)', 'rgba(255,190,60,0.85)', 'rgba(230,70,20,0.45)', 'rgba(120,20,0,0)'],
  plasma: ['rgba(255,240,255,1)', 'rgba(220,110,255,0.85)', 'rgba(110,70,230,0.45)', 'rgba(60,20,140,0)'],
  smoke: ['rgba(70,66,64,0.7)', 'rgba(60,58,60,0.5)', 'rgba(50,50,55,0.25)', 'rgba(40,40,45,0)'],
  dust: ['rgba(196,180,158,0.85)', 'rgba(170,154,134,0.6)', 'rgba(140,128,112,0.28)', 'rgba(120,110,96,0)'],
} as const;

/** A soft ball of fire, plasma, smoke or dust, stretched to size when drawn. */
export function glow(kind: keyof typeof GLOWS): HTMLCanvasElement {
  return make(`glow-${kind}`, (ctx) => {
    const mid = SIZE / 2;
    const fill = ctx.createRadialGradient(mid, mid, 0, mid, mid, mid);
    GLOWS[kind].forEach((color, i) => fill.addColorStop([0, 0.3, 0.65, 1][i]!, color));
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, SIZE, SIZE);
  });
}
