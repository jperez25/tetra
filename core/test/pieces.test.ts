import { describe, expect, it } from 'vitest';
import { collides, emptyBoard } from '../src/board';
import { createGame, ghostY, nextPieces, step, type GameState } from '../src/game';
import { pieceCells, PIECE_KINDS, type Rotation, pieceShapes } from '../src/pieces';
import { setup } from './helpers';

describe('pieces', () => {
  it('has 4 distinct cells in every rotation', () => {
    for (const kind of PIECE_KINDS) {
      for (const rotation of [0, 1, 2, 3] as Rotation[]) {
        const cells = pieceCells({ kind, rotation, pearl: -1, x: 0, y: 0 });
        expect(new Set(cells.map(String)).size).toBe(4);
      }
    }
  });

  it('returns to the same place after four rotations', () => {
    for (const kind of PIECE_KINDS) {
      let state = setup([], { kind, x: 3, y: 8, rotation: 0 });
      const start = state.piece;
      for (let i = 0; i < 4; i++) state = step(state, 'rotateCw').state;
      expect(state.piece).toEqual(start);
    }
  });

  it('spawns inside an empty board', () => {
    for (let seed = 0; seed < 50; seed++) {
      const state = createGame({ seed });
      expect(collides(emptyBoard(10, 24), state.piece)).toBe(false);
    }
  });
});

describe('movement', () => {
  it('stops at both walls', () => {
    let state = createGame({ seed: 3 });
    const columns = (s: GameState) => pieceCells(s.piece).map(([x]) => x);
    for (let i = 0; i < 10; i++) state = step(state, 'left').state;
    expect(Math.min(...columns(state))).toBe(0);
    for (let i = 0; i < 10; i++) state = step(state, 'right').state;
    expect(Math.max(...columns(state))).toBe(9);
  });

  it('kicks off a wall when rotating', () => {
    // Vertical I flush against the left wall.
    const state = setup([], { kind: 'I', rotation: 1, x: -2, y: 8 });
    const next = step(state, 'rotateCw').state;
    expect(next.piece.rotation).toBe(2);
    expect(collides(next.board, next.piece)).toBe(false);
  });

  it('previews where a hard drop lands', () => {
    const state = setup(['####.#####'], { kind: 'O', rotation: 0, x: 0, y: 2 });
    const ghost = ghostY(state);
    expect(pieceCells({ ...state.piece, y: ghost }).map(([, y]) => y)).toEqual([21, 21, 22, 22]);
    const dropped = step(state, 'hardDrop');
    expect(dropped.events[0]).toEqual({ type: 'lock', kind: state.piece.kind, cells: pieceCells({ ...state.piece, y: ghost }), tspin: false });
    expect(dropped.state.score).toBe((ghost - 2) * 2);
  });

  it('scores soft drops and never edits the previous state', () => {
    const state = createGame({ seed: 4 });
    const copy = JSON.stringify(state);
    expect(step(state, 'softDrop').state.score).toBe(1);
    step(state, 'hardDrop');
    expect(JSON.stringify(state)).toBe(copy);
  });
});

describe('queue and pocket', () => {
  it('deals every piece once per bag of 7, with 2 pearls', () => {
    let state = createGame({ seed: 7, rules: { nextCount: 20 } });
    const dealt = [state.piece, ...state.queue];
    for (let bag = 0; bag < 2; bag++) {
      const pieces = dealt.slice(bag * 7, bag * 7 + 7);
      expect(pieces.map((p) => p.kind).sort()).toEqual([...PIECE_KINDS].sort());
      expect(pieces.filter((p) => p.pearl >= 0)).toHaveLength(2);
    }
    state = createGame({ seed: 7 });
    expect(nextPieces(state)).toHaveLength(3);
  });

  it('deals the same order for the same seed, even after receiving junk', () => {
    const order = (seed: number, junk: boolean) => {
      let state = createGame({ seed });
      const kinds: string[] = [];
      for (let i = 0; i < 6; i++) {
        kinds.push(state.piece.kind);
        if (junk && i === 0) state = { ...state, pendingJunk: [{ rows: 1, at: 0 }] };
        state = step(state, 'hardDrop').state;
      }
      return kinds.join('');
    };
    expect(order(11, false)).toBe(order(11, true));
    expect(order(11, false)).not.toBe(order(12, false));
  });

  it('swaps with the pocket only once per piece', () => {
    const start = createGame({ seed: 5 });
    const held = step(start, 'pocket').state;
    expect(held.pocket?.kind).toBe(start.piece.kind);
    expect(held.piece.kind).toBe(start.queue[0]!.kind);
    expect(step(held, 'pocket').state.piece).toEqual(held.piece);

    const locked = step(held, 'hardDrop').state;
    const swapped = step(locked, 'pocket').state;
    expect(swapped.piece.kind).toBe(start.piece.kind);
    expect(swapped.pocket?.kind).toBe(locked.piece.kind);
  });
});

describe('piece shapes', () => {
  it('join every cell of a piece into one body with one head, in any rotation', () => {
    for (const kind of PIECE_KINDS) {
      for (const rotation of [0, 1, 2, 3] as const) {
        const piece = { kind, pearl: -1, rotation, x: 0, y: 0 };
        const cells = pieceCells(piece).map(([x, y]) => `${x},${y}`);
        const shapes = pieceShapes(piece);
        const seen = new Set([cells[0]!]);
        for (const at of seen) {
          const [x, y] = at.split(',').map(Number) as [number, number];
          const { links } = shapes[cells.indexOf(at)]!;
          for (const [bit, dx, dy] of [[1, 0, -1], [2, 1, 0], [4, 0, 1], [8, -1, 0]] as const) {
            if (!(links & bit)) continue;
            expect(cells).toContain(`${x + dx},${y + dy}`);
            seen.add(`${x + dx},${y + dy}`);
          }
        }
        expect(seen.size).toBe(4);
        expect(shapes.filter((s) => s.head)).toHaveLength(1);
      }
    }
  });
});
