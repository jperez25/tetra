import { COLORS, make, type Material } from '../sprites';

/** Crystal liquid: see-through glass blocks holding coloured liquid. */

const SIZE = 96;
const INSET = 4;
/** Where the liquid stands, measured from the top of the sprite. */
const LEVEL = 34;

/** A colour mixed towards white (amount > 0) or black (amount < 0). */
function tone(hex: string, amount: number, alpha = 1): string {
  const to = amount > 0 ? 255 : 0;
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16);
    return Math.round(c + (to - c) * Math.abs(amount));
  });
  return `rgba(${r},${g},${b},${alpha})`;
}

function box(inset: number, radius: number): Path2D {
  const path = new Path2D();
  path.roundRect(inset, inset, SIZE - inset * 2, SIZE - inset * 2, radius);
  return path;
}

/** Only alpha below 1 is used inside the rim, so the grid stays visible through the block. */
export function glassBlock(material: Material): HTMLCanvasElement {
  return make(`crystal-${material}`, (ctx, random) => {
    const murky = material === 'junk';
    // Junk holds cloudy silt rather than a bright drink.
    const color = murky ? '#8b887c' : COLORS[material];
    const outer = box(INSET, 18);
    const inner = box(INSET + 6, 12);

    // The empty glass: barely tinted, so the grid reads through it.
    ctx.fillStyle = tone(color, 0.35, murky ? 0.3 : 0.14);
    ctx.fill(outer);

    // Liquid, inside the glass walls.
    ctx.save();
    ctx.clip(inner);
    const liquid = new Path2D();
    liquid.moveTo(0, LEVEL);
    liquid.bezierCurveTo(30, LEVEL - 7, 62, LEVEL + 7, SIZE, LEVEL - 2);
    liquid.lineTo(SIZE, SIZE);
    liquid.lineTo(0, SIZE);
    liquid.closePath();
    const fill = ctx.createLinearGradient(0, LEVEL, 0, SIZE);
    fill.addColorStop(0, tone(color, 0.1, murky ? 0.9 : 0.8));
    fill.addColorStop(0.6, tone(color, 0, murky ? 0.92 : 0.88));
    fill.addColorStop(1, tone(color, -0.22, 0.95));
    ctx.fillStyle = fill;
    ctx.fill(liquid);

    if (murky) {
      // Clouds and sediment.
      for (let i = 0; i < 14; i++) {
        ctx.fillStyle = i % 2 ? 'rgba(205,200,180,0.22)' : 'rgba(45,42,34,0.28)';
        ctx.beginPath();
        ctx.arc(random() * SIZE, LEVEL + 8 + random() * (SIZE - LEVEL), 5 + random() * 9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(35,32,26,0.6)';
      for (let i = 0; i < 40; i++) {
        ctx.beginPath();
        ctx.arc(random() * SIZE, SIZE - 10 - random() ** 2 * 34, 1 + random() * 2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Light gathering at the bottom of the vessel.
      const glow = ctx.createRadialGradient(56, 82, 2, 56, 82, 34);
      glow.addColorStop(0, tone(color, 0.55, 0.65));
      glow.addColorStop(1, tone(color, 0.55, 0));
      ctx.fillStyle = glow;
      ctx.fillRect(0, LEVEL + 6, SIZE, SIZE);
    }

    // The surface: a pale meniscus with a bright line along it.
    const surface = new Path2D();
    surface.moveTo(0, LEVEL);
    surface.bezierCurveTo(30, LEVEL - 7, 62, LEVEL + 7, SIZE, LEVEL - 2);
    ctx.strokeStyle = tone(color, 0.35, 0.75);
    ctx.lineWidth = 9;
    ctx.stroke(surface);
    ctx.translate(0, -3);
    ctx.strokeStyle = tone(color, murky ? 0.4 : 0.8, murky ? 0.75 : 0.95);
    ctx.lineWidth = 4;
    ctx.stroke(surface);
    ctx.translate(0, 3);

    if (!murky) {
      for (const [x, y, r] of [[66, 66, 7], [76, 50, 4], [34, 76, 4.5], [57, 80, 2.5], [62, 20, 2.5]] as const) {
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();

    // Thickness of the walls, then a crisp rim on both faces.
    const wall = new Path2D(outer);
    wall.addPath(inner);
    ctx.fillStyle = tone(color, 0.25, 0.32);
    ctx.fill(wall, 'evenodd');
    ctx.strokeStyle = tone(color, murky ? 0.1 : 0.3, 0.55);
    ctx.lineWidth = 2;
    ctx.stroke(inner);
    const rim = ctx.createLinearGradient(0, 0, SIZE, SIZE);
    rim.addColorStop(0, tone(color, murky ? 0.35 : 0.75));
    rim.addColorStop(0.45, tone(color, murky ? 0 : 0.15));
    rim.addColorStop(1, tone(color, murky ? 0.2 : 0.5));
    ctx.strokeStyle = rim;
    ctx.lineWidth = 5;
    ctx.stroke(outer);

    // Reflections: frosted glass keeps only a faint one.
    ctx.lineCap = 'round';
    ctx.strokeStyle = `rgba(255,255,255,${murky ? 0.25 : 0.85})`;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(18, 56);
    ctx.lineTo(18, 26);
    ctx.quadraticCurveTo(18, 18, 26, 18);
    ctx.lineTo(40, 18);
    ctx.stroke();
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(18, 68);
    ctx.lineTo(18, 72);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${murky ? 0.12 : 0.4})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(80, 48);
    ctx.lineTo(80, 72);
    ctx.stroke();
  });
}
