/** The Bunker grid: a concrete blast chamber in a riveted steel frame with hazard stripes. */

type Ctx = CanvasRenderingContext2D;

function rivet(ctx: Ctx, x: number, y: number) {
  ctx.fillStyle = '#b9b4a4';
  ctx.beginPath();
  ctx.arc(x, y, 2, 0, Math.PI * 2);
  ctx.fill();
}

export function bunkerPanel(ctx: Ctx, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = 'rgba(30,31,28,0.93)';
  ctx.strokeStyle = '#77735f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 4);
  ctx.fill();
  ctx.stroke();
  for (const rx of [x + 7, x + w - 7]) for (const ry of [y + 7, y + h - 7]) rivet(ctx, rx, ry);
}

const boards = new Map<string, HTMLCanvasElement>();
const FRAME = 5;

/** Painted once per size, then stamped, so the texture costs nothing per frame. */
function paintBoard(size: number, width: number, height: number, scale: number): HTMLCanvasElement {
  const w = width * size + FRAME * 2;
  const h = height * size + FRAME * 2;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w * scale);
  canvas.height = Math.ceil(h * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);

  // Hazard stripes all round; the chamber covers the middle of them.
  ctx.fillStyle = '#d9a927';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#1b1a16';
  ctx.lineWidth = 7;
  ctx.beginPath();
  for (let d = 0; d < w + h; d += 20) {
    ctx.moveTo(d, 0);
    ctx.lineTo(d - h, h);
  }
  ctx.stroke();

  ctx.fillStyle = '#23231f';
  ctx.fillRect(FRAME, FRAME, width * size, height * size);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const left = FRAME + x * size;
      const top = FRAME + y * size;
      if ((x + y) % 2) {
        ctx.fillStyle = 'rgba(255,245,210,0.025)';
        ctx.fillRect(left, top, size, size);
      }
      // A shallow round socket for each bomb to sit in.
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.arc(left + size / 2, top + size / 2, size * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,240,200,0.09)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(left + size / 2, top + size / 2, size * 0.34, 0.1, Math.PI - 0.1);
      ctx.stroke();
    }
  }
  // Shadow falling into the chamber.
  const shade = ctx.createLinearGradient(0, FRAME, 0, FRAME + size * 3);
  shade.addColorStop(0, 'rgba(0,0,0,0.5)');
  shade.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = shade;
  ctx.fillRect(FRAME, FRAME, width * size, size * 3);
  ctx.strokeStyle = '#0c0c0a';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(FRAME, FRAME, width * size, height * size);
  return canvas;
}

export function bunkerBoard(ctx: Ctx, left: number, top: number, size: number, width: number, height: number) {
  // Match the screen's pixel density.
  const scale = ctx.getTransform().a || 1;
  const key = `${size}x${width}x${height}@${scale}`;
  let board = boards.get(key);
  if (!board) {
    // A resize makes new sizes; drop the old ones.
    if (boards.size > 4) boards.clear();
    boards.set(key, (board = paintBoard(size, width, height, scale)));
  }
  ctx.drawImage(board, left - FRAME, top - FRAME, width * size + FRAME * 2, height * size + FRAME * 2);
}
