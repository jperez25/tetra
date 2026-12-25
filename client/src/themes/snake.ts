/** Snakes: every piece is one snake in its usual colour. Junk is a coiled stone snake. */
import type { Shape } from '../../../core/src';
import { COLORS, make, type Material } from '../sprites';

const SIZE = 96;
const MID = SIZE / 2;
const WIDE = 62;
/** Unit steps for the link bits 1, 2, 4, 8. */
const SIDES = [[1, 0, -1], [2, 1, 0], [4, 0, 1], [8, -1, 0]] as const;

type Ctx = CanvasRenderingContext2D;

/** Strokes a path as snake skin: dark edge, colour, scales and a shine. */
function skin(ctx: Ctx, path: Path2D, color: string) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const stroke = (style: string, width: number, dash: number[] = []) => {
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.stroke(path);
  };
  stroke('rgba(6,20,8,0.9)', WIDE + 8);
  stroke(color, WIDE);
  stroke('rgba(0,25,5,0.3)', WIDE * 0.55, [6, 18]);
  stroke('rgba(255,255,220,0.35)', WIDE * 0.18, [12, 12]);
  ctx.setLineDash([]);
}

function disc(ctx: Ctx, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** Drawn facing right, then turned: (dx, dy) is the way the snake looks. */
function head(ctx: Ctx, color: string, dx: number, dy: number) {
  ctx.save();
  ctx.translate(MID, MID);
  ctx.rotate(Math.atan2(dy, dx));
  ctx.strokeStyle = '#e8404e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(30, 0);
  ctx.lineTo(40, 0);
  ctx.lineTo(47, -6);
  ctx.moveTo(40, 0);
  ctx.lineTo(47, 6);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.strokeStyle = 'rgba(6,20,8,0.9)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(2, 0, 37, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  for (const side of [-1, 1]) {
    disc(ctx, 12, side * 16, 11, '#fbf6c8');
    disc(ctx, 15, side * 16, 6, '#10160c');
    disc(ctx, 31, side * 6, 2.5, 'rgba(6,20,8,0.8)');
  }
  ctx.restore();
}

function coil(ctx: Ctx, color: string) {
  for (const [r, shade] of [[42, 0], [28, 0.12], [15, 0.24]] as const) {
    disc(ctx, MID, MID, r, 'rgba(6,20,8,0.9)');
    disc(ctx, MID, MID, r - 3.5, color);
    disc(ctx, MID, MID, r - 3.5, `rgba(255,255,220,${shade})`);
  }
}

export function snake(material: Material, shape?: Shape): HTMLCanvasElement {
  const links = shape?.links ?? 0;
  const isHead = shape?.head ?? false;
  return make(`snake-${material}-${links}-${isHead}`, (ctx) => {
    const color = COLORS[material];
    const ends = SIDES.filter(([bit]) => links & bit);
    // A body runs just past the cell edge, so neighbours join without a seam.
    const edge = (dx: number, dy: number) => [MID + dx * (MID + 2), MID + dy * (MID + 2)] as const;
    if (!ends.length) {
      // A lone piece of a cut snake, or junk.
      coil(ctx, color);
      if (isHead) head(ctx, color, 0, -1);
      return;
    }
    const path = new Path2D();
    if (ends.length === 1) {
      const [, dx, dy] = ends[0]!;
      if (isHead) {
        path.moveTo(...edge(dx, dy));
        path.lineTo(MID, MID);
        skin(ctx, path, color);
        head(ctx, color, -dx, -dy);
        return;
      }
      // The tail narrows to a curled tip.
      ctx.translate(MID, MID);
      ctx.rotate(Math.atan2(dy, dx));
      ctx.fillStyle = color;
      ctx.strokeStyle = 'rgba(6,20,8,0.9)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(MID + 2, -WIDE / 2);
      ctx.quadraticCurveTo(0, -WIDE / 2, -34, 8);
      ctx.quadraticCurveTo(0, WIDE / 2, MID + 2, WIDE / 2);
      ctx.fill();
      ctx.stroke();
      for (const [x, r] of [[30, 9], [6, 7], [-14, 4]] as const) disc(ctx, x, 1, r, 'rgba(0,25,5,0.3)');
      return;
    }
    if (ends.length === 2) {
      path.moveTo(...edge(ends[0]![1], ends[0]![2]));
      path.quadraticCurveTo(MID, MID, ...edge(ends[1]![1], ends[1]![2]));
    } else {
      for (const [, dx, dy] of ends) {
        path.moveTo(MID, MID);
        path.lineTo(...edge(dx, dy));
      }
    }
    skin(ctx, path, color);
  });
}
