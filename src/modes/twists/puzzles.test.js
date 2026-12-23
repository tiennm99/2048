import { describe, expect, it } from 'vitest';
import { swipe } from '../core/test-kit.js';
import { LEVELS } from './puzzle-levels.js';
import modes from './puzzles.js';
import { find, play, stateWith } from './twists-kit.js';

const mode = find(modes, 'one-tile-left');
const WAYS = ['left', 'right', 'up', 'down'];
/** Cells of every line from the wall end, as places in a string of 16 marks. */
const LINES = Object.fromEntries(
  WAYS.map((way) => [
    way,
    [0, 1, 2, 3].map((line) => {
      const places = [0, 1, 2, 3].map((at) => (way === 'left' || way === 'right' ? line * 4 + at : at * 4 + line));
      return way === 'left' || way === 'up' ? places : places.reverse();
    }),
  ]),
);

/**
 * Slides a board written like the levels, apart from the engine of the game.
 * @param {string} marks All rows in one string.
 * @param {string} way Direction id.
 * @returns {string} The board after it.
 */
function slide(marks, way) {
  const next = [...marks];
  for (const line of LINES[way]) {
    const parts = line.map((place) => marks[place]).join('').split('#');
    const packed = parts.map((part) =>
      part
        .replaceAll('.', '')
        .replace(/(.)\1/g, (pair) => String(Number(pair[0]) + 1))
        .padEnd(part.length, '.'),
    );
    [...packed.join('#')].forEach((mark, at) => (next[line[at]] = mark));
  }
  return next.join('');
}

/**
 * Finds a shortest solution by looking at all boards that can be reached, nearest first.
 * @param {string} start Board.
 * @returns {string[]} Directions.
 */
function solve(start) {
  /** @type {Map<string, { from: string, way: string } | null>} */
  const seen = new Map([[start, null]]);
  for (const marks of seen.keys()) {
    if (marks.replace(/[.#]/g, '').length === 1) {
      /** @type {string[]} */
      const path = [];
      for (let step = seen.get(marks); step; step = seen.get(step.from)) path.unshift(step.way);
      return path;
    }
    for (const way of WAYS) {
      const next = slide(marks, way);
      if (!seen.has(next)) seen.set(next, { from: marks, way });
    }
  }
  throw new Error('No solution');
}

/** @type {(id: string) => import('../contract.js').Action} */
const press = (id) => ({ type: 'tool', tool: id });

describe('one-tile-left', () => {
  it('merges to the next number and stops at blocks', () => {
    // Level 3 has blocks at the start of the second row and in the middle of it.
    const rows = LEVELS[2].rows;
    expect(rows[1]).toBe('#..#');
    const merged = swipe(mode, stateWith(mode, { '1,1': 6, '2,1': 6, '0,3': 1 }, { level: 2 }), 'left');
    expect(merged).toMatchObject({ tiles: { '1,1': 7, '0,3': 1 }, gained: 0 });
    // Level 2 has a block between the first and the third cell of its last rows.
    expect(LEVELS[1].rows[1]).toBe('#5##');
    expect(LEVELS[1].rows[2]).toBe('...#');
    const parted = stateWith(mode, { '0,0': 5, '0,2': 5 }, { level: 1 });
    expect(mode.play(parted, { type: 'dir', dir: 'up' })).toBeNull();
  });

  it('names its score, which is no points', () => {
    expect(mode.scoreName).toBe('Số sao');
  });

  it('goes from easy to hard', () => {
    expect(LEVELS.length).toBeGreaterThanOrEqual(15);
    const counts = LEVELS.map(({ best }) => best);
    expect(counts).toEqual([...counts].sort((a, b) => a - b));
    expect(new Set(LEVELS.map(({ rows }) => rows.join())).size).toBe(LEVELS.length);
  });

  it('can be solved in the least number of moves and no fewer, level by level', () => {
    let state = /** @type {any} */ (mode.newGame(1));
    for (const [index, { rows, best }] of LEVELS.entries()) {
      const path = solve(rows.join(''));
      expect(path, `level ${index + 1}`).toHaveLength(best);
      expect(state.won).toBe(false);
      for (const way of path) state = play(mode, state, way);
      expect(state.tiles).toHaveLength(1);
      expect(state.score).toBe(3 * (index + 1));
      expect(WAYS.some((dir) => mode.play(state, { type: 'dir', dir }))).toBe(false);
      if (index < LEVELS.length - 1) state = play(mode, state, press('next'));
    }
    expect(state).toMatchObject({ won: true, over: false });
    expect(mode.isState(state)).toBe(true);
    expect(mode.play(state, press('next'))).toBeNull();
  });

  it('keeps the best solution of a level and rates it', () => {
    const solved = play(mode, stateWith(mode, { '0,3': 5, '1,3': 5 }, { moves: 5 }), 'left');
    expect(solved).toMatchObject({ score: 1 });
    expect(solved.records[0]).toBe(6);
    const better = play(mode, { ...stateWith(mode, { '0,3': 5, '1,3': 5 }, { moves: 2 }), records: solved.records, score: 1 }, 'left');
    expect(better).toMatchObject({ score: 2 });
    const worse = play(mode, { ...stateWith(mode, { '0,3': 5, '1,3': 5 }, { moves: 4 }), records: better.records, score: 2 }, 'left');
    expect(worse).toMatchObject({ score: 2, records: better.records });
  });

  it('stops at the move limit, but a solution on the last move counts', () => {
    const spent = stateWith(mode, { '0,3': 5, '1,3': 5 }, { moves: 6 });
    expect(mode.play(spent, { type: 'dir', dir: 'left' })).toBeNull();
    expect(mode.view(spent).note).toBe('Đã hết lượt. Bấm Làm lại để thử lần nữa.');
    const again = play(mode, spent, press('again'));
    expect(again).toMatchObject({ moves: 0, over: false });
    expect(again.tiles.map(({ cell, value }) => [cell, value])).toEqual(
      /** @type {any} */ (mode.newGame(1)).tiles.map((/** @type {any} */ { cell, value }) => [cell, value]),
    );
  });

  it('chooses levels', () => {
    const start = /** @type {any} */ (mode.newGame(1));
    expect(mode.play(start, press('previous'))).toBeNull();
    const second = play(mode, start, press('next'));
    expect(second.level).toBe(1);
    expect(mode.view(second).cells.filter(({ kind }) => kind === 'blocked')).toHaveLength(4);
    expect(play(mode, second, press('previous')).level).toBe(0);
  });
});
