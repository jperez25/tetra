import {
  DEFAULT_RULES, ghostY, nextPieces, pieceCells, pieceShapes,
  type Board, type Cell, type GameState, type PieceSpec, type Shape,
} from '../../core/src';
import { BANNER_MS, FLASH_MS, FLIGHT_MS, GLARE_MS, PERFECT_MS, POP_MS, RUBBLE_GRAVITY, SURGE_MS, type Effects } from './fx';
import type { Session } from './session';
import { BOMB_CENTER, bomb, COLORS, glow, pearl, pebble, setPearl, type Material } from './sprites';
import type { PieceTheme, GridTheme } from './themes';
import { friendlyBoard, friendlyCabinet, friendlyPanel, friendlyScoreBar, outlinedText } from './themes/friendly';
import { mountainBoard, mountainPanel, rockBlock, ROCK_COLORS } from './themes/mountain';
import { bunkerBoard, bunkerPanel } from './themes/bunker';
import { glassBlock } from './themes/glass';
import { jungleBoard, junglePanel } from './themes/jungle';
import { snake } from './themes/snake';
import { solidBlock } from './themes/solid';
import { voidBlock, voidBoard, voidPanel } from './themes/void';

export interface Look {
  pieces: PieceTheme;
  grid: GridTheme;
}

const CELL = 32;
const SIDE = 128;
/** Space above and below the board for its frame. */
const MARGIN = 6;
export const VIEW_WIDTH = SIDE * 2 + CELL * DEFAULT_RULES.width;
export const VIEW_HEIGHT = CELL * DEFAULT_RULES.height + MARGIN * 2;
/** The Friendly grid adds a score bar across the top, and a rim of cabinet below the well. */
const SCORE_BAR = 50;
const RIM = 10;
const headroom = (grid: GridTheme) => (grid === 'friendly' ? SCORE_BAR : 0);
export const viewHeight = (grid: GridTheme) => VIEW_HEIGHT + headroom(grid) + (grid === 'friendly' ? RIM : 0);
const RIVAL_CELL = 20;
const RIVAL_WIDTH = RIVAL_CELL * DEFAULT_RULES.width + 24;
export const viewWidth = (versus: boolean) => VIEW_WIDTH + (versus ? RIVAL_WIDTH : 0);

type Ctx = CanvasRenderingContext2D;

export function stone(ctx: Ctx, look: Look, x: number, y: number, size: number, material: Material, hasPearl: boolean, shape?: Shape) {
  if (look.pieces === 'snake') {
    ctx.drawImage(snake(material, shape), x, y, size, size);
    // Smaller than elsewhere, so it does not hide a head's eyes.
    if (hasPearl) ctx.drawImage(pearl(), x + size * 0.22, y + size * 0.22, size * 0.56, size * 0.56);
    return;
  }
  if (look.pieces === 'glass' || look.pieces === 'solid' || look.pieces === 'mountain' || look.pieces === 'void') {
    const block = { glass: glassBlock, solid: solidBlock, mountain: rockBlock, void: voidBlock }[look.pieces];
    ctx.drawImage(block(material), x, y, size, size);
    if (hasPearl) ctx.drawImage(pearl(), x + size * 0.12, y + size * 0.12, size * 0.76, size * 0.76);
    return;
  }
  if (look.pieces === 'bomb') {
    ctx.drawImage(bomb(material), x, y, size, size);
    const d = size * 0.7;
    if (hasPearl) ctx.drawImage(setPearl(), x + size * BOMB_CENTER.x - d / 2, y + size * BOMB_CENTER.y - d / 2, d, d);
    return;
  }
  ctx.drawImage(pebble(material), x, y, size, size);
  if (hasPearl) ctx.drawImage(pearl(), x + size * 0.12, y + size * 0.12, size * 0.76, size * 0.76);
}

function label(ctx: Ctx, text: string, x: number, y: number, size = 13, color = '#a9d3e4') {
  ctx.fillStyle = color;
  ctx.font = `700 ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y);
}

function panel(ctx: Ctx, look: Look, x: number, y: number, w: number, h: number) {
  if (look.grid === 'bunker') return bunkerPanel(ctx, x, y, w, h);
  if (look.grid === 'jungle') return junglePanel(ctx, x, y, w, h);
  if (look.grid === 'mountain') return mountainPanel(ctx, x, y, w, h);
  if (look.grid === 'void') return voidPanel(ctx, x, y, w, h);
  ctx.fillStyle = 'rgba(3,20,34,0.66)';
  ctx.strokeStyle = 'rgba(140,210,235,0.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.stroke();
}

/** A locked cell's joints, dropping any to a neighbour that has since been cleared away. */
export function joined(board: Board, x: number, y: number, cell: Cell): Shape | undefined {
  const { body } = cell;
  if (!body) return undefined;
  let links = 0;
  for (const [bit, dx, dy, back] of [[1, 0, -1, 4], [2, 1, 0, 8], [4, 0, 1, 1], [8, -1, 0, 2]] as const) {
    const other = board[y + dy]?.[x + dx]?.body;
    if (body.links & bit && other?.id === body.id && other.links & back) links |= bit;
  }
  return { links, head: body.head };
}

/** One board with its effects. `left`/`top` is the corner of the first visible row.
 * Anything above that row is hidden behind the frame. */
export function drawBoard(
  ctx: Ctx, state: GameState, fx: Effects, now: number,
  left: number, top: number, size: number, look: Look,
) {
  const { width, height, hiddenRows } = state.rules;
  const px = (x: number) => left + x * size;
  const py = (y: number) => top + (y - hiddenRows) * size;

  const bombs = look.pieces === 'bomb';
  if (look.grid === 'bunker') {
    bunkerBoard(ctx, left, top, size, width, height);
  } else if (look.grid === 'jungle') {
    jungleBoard(ctx, left, top, size, width, height);
  } else if (look.grid === 'mountain') {
    mountainBoard(ctx, left, top, size, width, height);
  } else if (look.grid === 'void') {
    voidBoard(ctx, left, top, size, width, height);
  } else if (look.grid === 'friendly') {
    friendlyBoard(ctx, left, top, size, width, height);
  } else {
    panel(ctx, look, left - 4, top - 4, width * size + 8, height * size + 8);
    ctx.strokeStyle = 'rgba(140,210,235,0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 1; x < width; x++) {
      ctx.moveTo(px(x), top);
      ctx.lineTo(px(x), top + height * size);
    }
    for (let y = 1; y < height; y++) {
      ctx.moveTo(left, top + y * size);
      ctx.lineTo(left + width * size, top + y * size);
    }
    ctx.stroke();
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(left, top, width * size, height * size);
  ctx.clip();

  state.board.forEach((row, y) => {
    const drawY = y + fx.offset(y, now);
    row.forEach((c, x) => {
      if (c && drawY > hiddenRows - 1) stone(ctx, look, px(x), py(drawY), size, c.kind, c.pearl, joined(state.board, x, y, c));
    });
  });

  if (state.status === 'playing') {
    const color = (look.pieces === 'mountain' ? ROCK_COLORS : COLORS)[state.piece.kind];
    const ghost = state.rules.ghost ? pieceCells({ ...state.piece, y: ghostY(state) }) : [];
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    for (const [x, y] of ghost) {
      ctx.beginPath();
      // Bombs get a round ghost that follows their shape.
      if (bombs) ctx.arc(px(x) + size * BOMB_CENTER.x, py(y) + size * BOMB_CENTER.y, size * 0.36, 0, Math.PI * 2);
      else ctx.roundRect(px(x) + 3, py(y) + 3, size - 6, size - 6, look.pieces === 'void' ? 0 : size / 4);
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = color;
      ctx.fill();
      ctx.globalAlpha = 0.85;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    const shapes = pieceShapes(state.piece);
    pieceCells(state.piece).forEach(([x, y], i) => {
      if (y >= hiddenRows) stone(ctx, look, px(x), py(y), size, state.piece.kind, i === state.piece.pearl, shapes[i]);
    });
  }

  if (fx.flash && now - fx.flash.born < FLASH_MS && !(fx.style === 'bombs' && fx.reduced)) {
    ctx.fillStyle = `rgba(255,255,255,${(bombs ? 0.4 : 0.55) * (1 - (now - fx.flash.born) / FLASH_MS)})`;
    for (const [x, y] of fx.flash.cells) {
      if (!bombs) {
        ctx.fillRect(px(x) + 2, py(y) + 2, size - 4, size - 4);
        continue;
      }
      ctx.beginPath();
      ctx.arc(px(x) + size * BOMB_CENTER.x, py(y) + size * BOMB_CENTER.y, size * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Cleared pieces swell, glow and vanish. Rocks sit whole until their turn to break.
  const rocks = fx.style === 'mountain';
  for (const pop of fx.pops) {
    // Bombs further from the middle of a row wait their turn.
    const t = Math.max(0, now - pop.born) / POP_MS;
    const grown = size * (fx.reduced || rocks ? 1 : 1 + t * 0.5);
    // With rubble flying, the whole stone is gone as soon as it breaks.
    ctx.globalAlpha = Math.max(0, rocks && !fx.reduced ? (now < pop.born ? 1 : 1 - t * 4) : 1 - t);
    stone(ctx, look, px(pop.x) - (grown - size) / 2, py(pop.y) - (grown - size) / 2, grown, pop.cell.kind, pop.cell.pearl, pop.cell.body);
    // The white square would show round pieces and snakes as tiles.
    if (fx.style !== 'bubbles' || bombs || look.pieces === 'snake') continue;
    ctx.fillStyle = '#e8fbff';
    ctx.globalAlpha = Math.max(0, 0.9 - t * 1.6);
    ctx.fillRect(px(pop.x), py(pop.y), size, size);
  }
  ctx.globalAlpha = 1;

  const surge = (now - fx.surgeAt) / SURGE_MS;
  if (surge >= 0 && surge < 1 && !fx.reduced) {
    const y = py(state.board.length) - surge * height * size;
    const wave = ctx.createLinearGradient(0, y - 40, 0, y + 60);
    wave.addColorStop(0, 'rgba(150,240,255,0)');
    wave.addColorStop(0.4, `rgba(190,250,255,${0.7 * (1 - surge)})`);
    wave.addColorStop(1, 'rgba(60,170,220,0)');
    ctx.fillStyle = wave;
    ctx.fillRect(left, y - 40, width * size, 100);
  }
  if (fx.glare && !fx.reduced && now - fx.glare.born < GLARE_MS) {
    const fade = 1 - (now - fx.glare.born) / GLARE_MS;
    ctx.fillStyle = `rgba(${fx.glare.rgb},${fx.glare.strength * fade})`;
    ctx.fillRect(left, top, width * size, height * size);
  }
  if (fx.perfect && !fx.reduced) drawPerfectGlow(ctx, now - fx.perfect.born, left, top, width * size, height * size);
  ctx.restore();
  drawExplosions(ctx, fx, now, px, py, size);
  drawRubble(ctx, fx, now, px, py, size);

  // Bubbles may drift outside the well.
  for (const b of fx.bubbles) {
    const age = (now - b.born) / 1000;
    const x = px(b.x + b.vx * age * 0.6 + Math.sin(age * 9 + b.x * 5) * 0.08);
    const y = py(b.y + b.vy * age);
    ctx.globalAlpha = Math.max(0, 1 - (now - b.born) / b.life);
    ctx.strokeStyle = '#d5f6ff';
    ctx.fillStyle = 'rgba(190,235,255,0.25)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(x, y, b.r * size, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(x - b.r * size * 0.35, y - b.r * size * 0.35, b.r * size * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Junk waiting to rise, as a red bar beside the board.
  const rows = Math.min(height, state.pendingJunk.reduce((a, b) => a + b, 0));
  ctx.fillStyle = '#ff5c6c';
  ctx.fillRect(left - 11, py(state.board.length) - rows * size, 5, rows * size);

  if (fx.perfect) {
    drawPerfectBanner(ctx, now - fx.perfect.born, fx.reduced, left + (width * size) / 2, top + height * size * 0.17, width * size, size);
  }
}

/** One slow golden swell with a band of light rising once through the well. Nothing blinks. */
function drawPerfectGlow(ctx: Ctx, age: number, left: number, top: number, w: number, h: number) {
  const t = age / PERFECT_MS;
  if (t < 0 || t >= 1) return;
  ctx.fillStyle = `rgba(255,214,110,${0.2 * Math.sin(Math.PI * t)})`;
  ctx.fillRect(left, top, w, h);
  const sweep = age / 900;
  if (sweep >= 1) return;
  const band = h * 0.22;
  const y = top + h - sweep * (h + band);
  const light = ctx.createLinearGradient(0, y, 0, y + band);
  light.addColorStop(0, 'rgba(255,240,180,0)');
  light.addColorStop(0.5, `rgba(255,250,220,${0.4 * (1 - sweep)})`);
  light.addColorStop(1, 'rgba(160,240,255,0)');
  ctx.fillStyle = light;
  ctx.fillRect(left, y, w, band);
}

/** "PERFECT CLEAR!" in gold, shrunk as needed to stay inside the board. */
function drawPerfectBanner(
  ctx: Ctx, age: number, reduced: boolean, x: number, y: number, boardWidth: number, cell: number,
) {
  if (age < 0 || age >= PERFECT_MS) return;
  const text = 'PERFECT CLEAR!';
  const font = (px: number) => `900 ${px}px system-ui, sans-serif`;
  let px = cell * 1.25;
  ctx.save();
  ctx.font = font(px);
  px *= Math.min(1, (boardWidth - cell * 0.6) / ctx.measureText(text).width);
  // Grows into place, so it is never wider than its fitted size.
  if (!reduced) px *= 0.6 + 0.4 * Math.min(1, age / 180);
  ctx.font = font(px);
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = Math.min(1, (PERFECT_MS - age) / 350);
  ctx.lineWidth = px * 0.24;
  ctx.strokeStyle = 'rgba(40,20,0,0.9)';
  ctx.strokeText(text, x, y);
  const gold = ctx.createLinearGradient(0, y - px * 0.75, 0, y);
  gold.addColorStop(0, '#fffbe0');
  gold.addColorStop(0.55, '#ffd75e');
  gold.addColorStop(1, '#ff9d2e');
  ctx.fillStyle = gold;
  ctx.fillText(text, x, y);
  ctx.restore();
}

/** Fireballs, smoke, shockwaves and sparks. They may spill past the well. */
function drawExplosions(
  ctx: Ctx, fx: Effects, now: number,
  px: (x: number) => number, py: (y: number) => number, size: number,
) {
  if (!fx.blasts.length && !fx.sparks.length && !fx.rings.length) return;
  ctx.save();
  for (const b of fx.blasts) {
    const t = (now - b.born) / b.life;
    if (t < 0 || t >= 1) continue;
    const smoke = b.kind === 'smoke' || b.kind === 'dust';
    // Fire bursts quickly to full size; smoke swells slowly and drifts up.
    const r = b.r * size * (smoke ? 0.6 + t * 0.8 : 0.35 + 0.65 * (1 - (1 - t) ** 3));
    ctx.globalCompositeOperation = smoke ? 'source-over' : 'lighter';
    ctx.globalAlpha = (smoke ? Math.min(1, t * 4) : 1) * (1 - t) * (smoke ? 0.8 : 0.9);
    ctx.drawImage(glow(b.kind), px(b.x) - r, py(b.y - (smoke ? t * 1.5 : 0)) - r, r * 2, r * 2);
  }
  ctx.globalCompositeOperation = 'source-over';
  for (const ring of fx.rings) {
    const t = (now - ring.born) / ring.life;
    if (t < 0 || t >= 1) continue;
    const reach = ring.implode ? 1 - t * t : 1 - (1 - t) ** 3;
    ctx.globalAlpha = ring.implode ? 0.3 + t * 0.6 : 1 - t;
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = Math.max(1, ring.width * size * (ring.implode ? 1 : 1 - t * 0.6));
    ctx.beginPath();
    ctx.arc(px(ring.x), py(ring.y), ring.r * size * reach, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.lineCap = 'round';
  for (const s of fx.sparks) {
    const age = (now - s.born) / 1000;
    const t = (now - s.born) / s.life;
    if (t < 0 || t >= 1) continue;
    const x = s.x + s.vx * age;
    const y = s.y + s.vy * age + (s.gravity * age * age) / 2;
    ctx.globalAlpha = 1 - t * t;
    ctx.strokeStyle = s.color;
    ctx.lineWidth = s.size * size;
    // A short tail back along the way it came.
    ctx.beginPath();
    ctx.moveTo(px(x), py(y));
    ctx.lineTo(px(x - s.vx * 0.03), py(y - (s.vy + s.gravity * age) * 0.03));
    ctx.stroke();
  }
  ctx.restore();
}

/** Chunks of broken rock, tumbling as they fall. */
function drawRubble(
  ctx: Ctx, fx: Effects, now: number,
  px: (x: number) => number, py: (y: number) => number, size: number,
) {
  for (const rock of fx.rubble) {
    const age = (now - rock.born) / 1000;
    const t = (now - rock.born) / rock.life;
    if (t < 0 || t >= 1) continue;
    ctx.save();
    ctx.globalAlpha = Math.min(1, (1 - t) * 3);
    ctx.translate(px(rock.x + rock.vx * age), py(rock.y + rock.vy * age + (RUBBLE_GRAVITY * age * age) / 2));
    ctx.rotate(rock.angle + rock.spin * age);
    ctx.beginPath();
    rock.shape.forEach((reach, i) => {
      const angle = (i / rock.shape.length) * Math.PI * 2;
      const r = reach * rock.r * size;
      ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
    });
    ctx.closePath();
    ctx.fillStyle = rock.color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,12,6,0.8)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }
}

export function draw(
  ctx: Ctx, session: Session, fx: Effects, rivalFx: Effects, now: number, stats: [string, string][], look: Look,
): void {
  const { state } = session;
  const { width, hiddenRows } = state.rules;
  const friendly = look.grid === 'friendly';
  // The Void grid keeps its text and pearl slots grey.
  const plain = look.grid === 'void';
  const ink = plain ? '#8a8a8a' : undefined;
  const top = MARGIN + headroom(look.grid);
  ctx.clearRect(0, 0, viewWidth(!!session.opponent), viewHeight(look.grid));
  if (friendly) {
    friendlyCabinet(ctx, 2, 2, VIEW_WIDTH - 4, viewHeight(look.grid) - 4);
    friendlyScoreBar(ctx, SIDE - 5, 8, width * CELL + 10, state.score);
  }

  const shake = (now - fx.shakeAt) / fx.shakeMs;
  ctx.save();
  if (shake >= 0 && shake < 1 && !fx.reduced) {
    const push = fx.shakeSize * (1 - shake);
    // Only the bigger blasts also rattle sideways.
    const side = fx.shakeSize > 6 ? Math.sin(shake * Math.PI * 6) * push * 0.4 : 0;
    ctx.translate(side, Math.sin(shake * Math.PI * 4) * push);
  }
  drawBoard(ctx, state, fx, now, SIDE, top, CELL, look);
  ctx.restore();

  const preview = (spec: PieceSpec, centerX: number, y: number, dim = false) => {
    const size = 21;
    const cells = pieceCells({ ...spec, rotation: 0, x: 0, y: 0 });
    const xs = cells.map(([x]) => x);
    const ys = cells.map(([, cy]) => cy);
    const left = centerX - ((Math.min(...xs) + Math.max(...xs) + 1) / 2) * size;
    ctx.globalAlpha = dim ? 0.35 : 1;
    const shapes = pieceShapes({ ...spec, rotation: 0, x: 0, y: 0 });
    cells.forEach(([x, cy], i) => {
      stone(ctx, look, left + x * size, y + (cy - Math.min(...ys)) * size, size, spec.kind, i === spec.pearl, shapes[i]);
    });
    ctx.globalAlpha = 1;
  };

  // Friendly boxes sit further in, clear of the cabinet's edge.
  const inset = friendly ? 0 : 4;
  const leftX = SIDE / 2 - inset;
  const rightX = VIEW_WIDTH - SIDE / 2 + inset;
  const pearls = state.rules.pearlsPerBag > 0;
  const next = nextPieces(state);
  // Where the pearl counter goes.
  let slotY = top + 338;

  if (friendly) {
    if (state.rules.pocket) {
      friendlyPanel(ctx, leftX - 52, top + 4, 104, 92, 'POCKET');
      if (state.pocket) preview(state.pocket, leftX, top + 34, state.pocketUsed);
    }
    friendlyPanel(ctx, rightX - 52, top + 4, 104, 92, 'NEXT');
    if (next[0]) preview(next[0], rightX, top + 34);
    if (next.length > 1) {
      friendlyPanel(ctx, rightX - 52, top + 106, 104, (next.length - 1) * 72 + 24);
      next.slice(1).forEach((spec, i) => preview(spec, rightX, top + 130 + i * 72));
    }
    // The score has its own bar, so it is not repeated here.
    stats.filter(([name]) => name !== 'SCORE').forEach(([name, value], i) => {
      const y = top + 120 + i * 100;
      friendlyPanel(ctx, leftX - 52, y, 104, 84, name);
      outlinedText(ctx, value, leftX, y + 56, 30, '#ffffff', 92);
    });
    slotY = top + 456;
    if (pearls) friendlyPanel(ctx, leftX - 52, slotY - 34, 104, 56, 'PEARLS');
  } else {
    if (state.rules.pocket) {
      panel(ctx, look, leftX - 56, top - 4, 112, 92);
      label(ctx, 'POCKET', leftX, top + 18, 13, ink);
      if (state.pocket) preview(state.pocket, leftX, top + 34, state.pocketUsed);
    }

    panel(ctx, look, rightX - 56, top - 4, 112, 250);
    label(ctx, 'NEXT', rightX, top + 18, 13, ink);
    next.forEach((spec, i) => preview(spec, rightX, top + 36 + i * 72));

    panel(ctx, look, leftX - 56, top + 102, 112, 270);
    const stat = (name: string, value: string, y: number) => {
      label(ctx, name, leftX, y, 13, ink);
      label(ctx, value, leftX, y + 24, 20, plain ? '#ffffff' : '#f2fbff');
    };
    stats.forEach(([name, value], i) => stat(name, value, top + 126 + i * 56));
    if (pearls) label(ctx, 'PEARLS', leftX, top + 314, 13, ink);
  }

  // Closer together in the Friendly box, which is narrower.
  const gap = friendly ? 17 : 20;
  const slotX = (i: number) => leftX + (i - 2) * gap;
  for (let i = 0; pearls && i < state.rules.pearlsPerSurge; i++) {
    ctx.fillStyle = plain ? '#2a2a2a' : '#17425c';
    ctx.beginPath();
    ctx.arc(slotX(i), slotY, 7, 0, Math.PI * 2);
    ctx.fill();
    if (i < state.pearls) ctx.drawImage(pearl(), slotX(i) - 13, slotY - 13, 26, 26);
  }
  for (const flight of fx.flights) {
    const t = Math.min(1, (now - flight.born) / FLIGHT_MS);
    const ease = t * t * (3 - 2 * t);
    const fromX = SIDE + (flight.x + 0.5) * CELL;
    const fromY = top + (flight.y - hiddenRows + 0.5) * CELL;
    const x = fromX + (slotX(flight.slot) - fromX) * ease;
    const y = fromY + (slotY - fromY) * ease - Math.sin(t * Math.PI) * 50;
    ctx.drawImage(pearl(), x - 15, y - 15, 30, 30);
  }

  if (session.opponent) {
    const rival = session.opponent.state;
    const left = VIEW_WIDTH + 12;
    if (friendly) outlinedText(ctx, 'COMPUTER', left + (width * RIVAL_CELL) / 2, top + 16, 15, '#ffd83d');
    else label(ctx, 'COMPUTER', left + (width * RIVAL_CELL) / 2, top + 12, 13, ink);
    drawBoard(ctx, rival, rivalFx, now, left, top + 26, RIVAL_CELL, look);
  }

  const middle = SIDE + (width * CELL) / 2;
  const outlined = (text: string, y: number, size: number) => {
    ctx.font = `800 ${size}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 6;
    ctx.strokeStyle = plain ? '#000000' : 'rgba(3,24,40,0.85)';
    ctx.strokeText(text, middle, y);
    ctx.fillStyle = plain ? '#ffffff' : '#f4fdff';
    ctx.fillText(text, middle, y);
  };
  if (session.countdownMs > 0) {
    outlined(`${Math.ceil(session.countdownMs / 500)}`, top + 220, 80);
  } else if (fx.banner && now - fx.banner.born < BANNER_MS) {
    const t = (now - fx.banner.born) / BANNER_MS;
    ctx.globalAlpha = Math.min(1, (1 - t) * 3);
    const pop = fx.reduced ? 1 : 1 + Math.max(0, 0.15 - t) * 3;
    // Makes room for the perfect clear banner above.
    const textY = top + (fx.perfect ? 180 : 140);
    outlined(fx.banner.text, textY - (fx.reduced ? 0 : t * 30), 30 * pop);
    ctx.globalAlpha = 1;
  }
}
