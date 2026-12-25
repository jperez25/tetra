/** The Friendly grid: a bright cartoon cabinet with boxed readouts around a dark dotted well. */

type Ctx = CanvasRenderingContext2D;

const INK = '#2b4a68';

export function outlinedText(ctx: Ctx, text: string, x: number, y: number, size: number, fill: string, maxWidth?: number) {
  ctx.font = `900 ${size}px "Arial Rounded MT Bold", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(3, size * 0.24);
  ctx.strokeStyle = '#16212e';
  ctx.strokeText(text, x, y, maxWidth);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y, maxWidth);
}

function box(ctx: Ctx, x: number, y: number, w: number, h: number, radius: number, fill: string | CanvasGradient, stroke: string, line: number) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = line;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  ctx.stroke();
}

/** The white shell behind everything. */
export function friendlyCabinet(ctx: Ctx, x: number, y: number, w: number, h: number) {
  const shell = ctx.createLinearGradient(0, y, 0, y + h);
  shell.addColorStop(0, '#ffffff');
  shell.addColorStop(1, '#c9d8e6');
  box(ctx, x, y, w, h, 22, shell, INK, 3);
}

/** A readout box: dark inside, with its name across the top edge. */
export function friendlyPanel(ctx: Ctx, x: number, y: number, w: number, h: number, title = '') {
  box(ctx, x, y, w, h, 12, '#eef4fa', INK, 2.5);
  box(ctx, x + 7, y + 7, w - 14, h - 14, 7, '#10202f', INK, 1.5);
  if (title) outlinedText(ctx, title, x + w / 2, y + 9, 17, '#ffd83d', w - 18);
}

export function friendlyScoreBar(ctx: Ctx, x: number, y: number, w: number, score: number) {
  box(ctx, x, y, w, 38, 10, '#10202f', INK, 2.5);
  outlinedText(ctx, 'SCORE', x + 56, y + 27, 21, '#ffd83d');
  outlinedText(ctx, `${score}`, x + w - 90, y + 29, 26, '#ffffff', 160);
}

export function friendlyBoard(ctx: Ctx, left: number, top: number, size: number, width: number, height: number) {
  box(ctx, left - 5, top - 5, width * size + 10, height * size + 10, 6, '#14222f', INK, 3);
  // A dot where every four cells meet.
  ctx.fillStyle = 'rgba(160,190,215,0.28)';
  for (let y = 1; y < height; y++) {
    for (let x = 1; x < width; x++) ctx.fillRect(left + x * size - 1.5, top + y * size - 1.5, 3, 3);
  }
}
