/** The Retro theme: an 8-bit console look, with bevelled pixel blocks, silver frames and a pixel font. */
import { make, type Material } from '../sprites';

type Ctx = CanvasRenderingContext2D;

/** One art pixel of a block, which is 8 by 8. The last row and column stay empty as a gap. */
const DOT = 12;

/** Body, lit edge and shaded edge. `hollow` blocks have a pale middle. */
const VIOLET = { body: '#6a46e8', lit: '#a894ff', shade: '#3a2296' };
const PLUM = { body: '#b23cb8', lit: '#e98aec', shade: '#6c1c74' };
const BLOCKS: Record<Material, { body: string; lit: string; shade: string; hollow?: boolean }> = {
  I: { ...VIOLET, hollow: true }, O: { ...PLUM, hollow: true }, T: { ...VIOLET, hollow: true },
  J: VIOLET, S: VIOLET, L: PLUM, Z: PLUM,
  junk: { body: '#7c7c7c', lit: '#bcbcbc', shade: '#484848' },
};

export function retroBlock(material: Material): HTMLCanvasElement {
  return make(`retro-${material}`, (ctx) => {
    const { body, lit, shade, hollow } = BLOCKS[material];
    const fill = (color: string, x: number, y: number, w: number, h: number) => {
      ctx.fillStyle = color;
      ctx.fillRect(x * DOT, y * DOT, w * DOT, h * DOT);
    };
    fill(shade, 0, 0, 7, 7);
    fill(lit, 0, 0, 6, 6);
    fill(body, 1, 1, 5, 5);
    if (hollow) fill('#efeaff', 2, 2, 3, 3);
    else {
      fill('#efeaff', 1, 1, 2, 1);
      fill('#efeaff', 1, 2, 1, 1);
    }
  });
}

/** 5 by 7 letters: one base-32 digit per row. */
const GLYPHS: Record<string, string> = {
  0: 'ehjlphe', 1: '4c4444e', 2: 'eh1248v', 3: 'v2421he', 4: '26aiv22', 5: 'vgu11he', 6: '68guhhe',
  7: 'v124888', 8: 'ehhehhe', 9: 'ehhf12c', A: 'ehhvhhh', B: 'uhhuhhu', C: 'ehggghe', D: 'uhhhhhu',
  E: 'vgguggv', F: 'vgguggg', G: 'ehgnhhf', H: 'hhhvhhh', I: 'e44444e', J: '72222ic', K: 'hikokih',
  L: 'ggggggv', M: 'hrllhhh', N: 'hhpljhh', O: 'ehhhhhe', P: 'uhhuggg', Q: 'ehhhlid', R: 'uhhukih',
  S: 'fgge11u', T: 'v444444', U: 'hhhhhhe', V: 'hhhhha4', W: 'hhhllla', X: 'hha4ahh', Y: 'hha4444',
  Z: 'v1248gv', '-': '000v000', ':': '0cc0cc0', '.': '00000cc', '/': '122488g', '!': '4444404',
};

/** Pixel text centred on `x`, with its top at `y`. Shrinks to stay within `maxWidth`. */
export function pixelText(ctx: Ctx, text: string, x: number, y: number, dot = 2, color = '#fcfcfc', maxWidth = Infinity) {
  const chars = [...text.toUpperCase()];
  const size = Math.min(dot, maxWidth / (chars.length * 6 - 1));
  const left = x - (size * (chars.length * 6 - 1)) / 2;
  ctx.fillStyle = color;
  chars.forEach((char, i) => {
    [...(GLYPHS[char] ?? '')].forEach((row, line) => {
      const bits = parseInt(row, 32);
      for (let col = 0; col < 5; col++) {
        if (bits & (16 >> col)) ctx.fillRect(left + (i * 6 + col) * size, y + line * size, size, size);
      }
    });
  });
}

/** A black box inside a silver frame. The frame sits 6 units outside the box given. */
export function retroPanel(ctx: Ctx, x: number, y: number, w: number, h: number) {
  [['#3c3c3c', 6], ['#bcbcbc', 5], ['#fcfcfc', 3], ['#747474', 2], ['#000000', 0]].forEach(([color, out]) => {
    ctx.fillStyle = color as string;
    ctx.fillRect(x - +out!, y - +out!, w + +out! * 2, h + +out! * 2);
  });
  // A rivet on each corner.
  for (const [cx, cy] of [[x - 6, y - 6], [x + w, y - 6], [x - 6, y + h], [x + w, y + h]] as const) {
    ctx.fillStyle = '#3c3c3c';
    ctx.fillRect(cx, cy, 6, 6);
    ctx.fillStyle = '#fcfcfc';
    ctx.fillRect(cx + 2, cy + 2, 2, 2);
  }
}

/** The grey woven wall behind the game. */
export function drawRetroScene(ctx: Ctx, width: number, height: number) {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 16;
  const paint = tile.getContext('2d')!;
  paint.fillStyle = '#2c2c2c';
  paint.fillRect(0, 0, 16, 16);
  // Two planks lying flat and two standing, in a checkerboard.
  for (const [x, y, flat] of [[0, 0, true], [8, 0, false], [0, 8, false], [8, 8, true]] as const) {
    for (const offset of [0, 4]) {
      const [left, top, w, h] = flat ? [x, y + offset, 7, 3] : [x + offset, y, 3, 7];
      paint.fillStyle = '#8c8c8c';
      paint.fillRect(left, top, w, h);
      paint.fillStyle = '#585858';
      paint.fillRect(left + 1, top + 1, w - 1, h - 1);
    }
  }
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.scale(3, 3);
  ctx.fillStyle = ctx.createPattern(tile, 'repeat')!;
  ctx.fillRect(0, 0, width / 3, height / 3);
  ctx.restore();
}
