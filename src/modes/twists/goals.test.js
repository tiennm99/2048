import { describe, expect, it } from 'vitest';
import { rowCells, swipeLine } from '../core/test-kit.js';
import modes from './goals.js';
import { board, find, play, ROW, shares, stateWith, STUCK } from './twists-kit.js';

describe('dead-tile', () => {
  const mode = find(modes, 'dead-tile');

  it('slides but never merges', () => {
    expect(swipeLine(mode, ROW, [null, 0, 2, 2], 'left')).toEqual({ line: ['✕', 4, null, null], gained: 4 });
    expect(swipeLine(mode, ROW, [2, 0, 2, null], 'left')).toBeNull();
  });

  it('is there from the start, once', () => {
    for (let seed = 0; seed < 50; seed += 1) {
      const { tiles } = /** @type {any} */ (mode.newGame(seed));
      expect(tiles).toHaveLength(3);
      expect(tiles.filter((/** @type {any} */ { value }) => value === 0)).toHaveLength(1);
    }
  });
});

describe('avoid-128', () => {
  const mode = find(modes, 'avoid-128');

  it('is lost by making 128', () => {
    expect(play(mode, stateWith(mode, { '0,0': 64, '1,0': 64 }), 'left')).toMatchObject({ over: true, won: false });
  });

  it('is won by a board without moves', () => {
    // The gap ends up beside an 8 and a 64, so any new tile fills the board for good.
    const state = stateWith(mode, board([[null, 32, 16, 64], [16, 8, 32, 8], ...STUCK.slice(2)]));
    expect(play(mode, state, 'left')).toMatchObject({ over: true, won: true });
  });
});

describe('lock-in', () => {
  const mode = find(modes, 'lock-in');

  it('starts with 512 points and takes the result of a merge away', () => {
    expect(mode.newGame(1).score).toBe(512);
    const state = stateWith(mode, board([[2, 2, 4, null]]), { score: 512 });
    expect(play(mode, state, 'left').score).toBe(508);
  });

  it('is lost without points and won without moves', () => {
    expect(play(mode, stateWith(mode, { '0,0': 32, '1,0': 32 }, { score: 60 }), 'left')).toMatchObject({ score: -4, over: true, won: false });
    expect(play(mode, stateWith(mode, { '0,0': 32, '1,0': 32 }, { score: 64 }), 'left')).toMatchObject({ score: 0, over: true, won: false });
    const last = board([[null, 32, 16, 64], [16, 8, 32, 8], ...STUCK.slice(2)]);
    expect(play(mode, stateWith(mode, last, { score: 5 }), 'left')).toMatchObject({ score: 5, over: true, won: true });
  });

  it('adds twos beside other twos', () => {
    // After the slide two 2s frame the cell 0,1, and three other cells touch one of them.
    const odds = shares(mode, stateWith(mode, { '1,0': 2, '0,2': 2 }, { score: 512 }), 'left', ({ cell, value }) => `${cell} ${value}`);
    expect(Object.keys(odds).sort()).toEqual(['0,1 2', '0,3 2', '1,0 2', '1,2 2']);
    expect(odds['0,1 2']).toBeCloseTo(0.4, 1);
    expect(odds['1,0 2']).toBeCloseTo(0.2, 1);
    const alone = shares(mode, stateWith(mode, { '1,0': 8 }, { score: 512 }), 'left', ({ cell }) => cell);
    expect(Object.keys(alone)).toHaveLength(15);
  });
});

describe('full-chain-3x3', () => {
  const mode = find(modes, 'full-chain-3x3');

  it('merges from 1 up', () => {
    expect(swipeLine(mode, rowCells(0, 3), [1, 1, 2], 'left')).toEqual({ line: [2, 2, null], gained: 2 });
  });

  it('is won by the full set only', () => {
    // A slide leaves the last gap, and only a new 1 completes the set.
    const state = stateWith(mode, board([[256, 128, 64], [8, 16, 32], [null, 4, 2]]));
    const ends = Array.from({ length: 60 }, (_, rng) => play(mode, { ...state, rng: rng * 7919 }, 'left'));
    const isSet = (/** @type {any} */ after) => after.tiles.some((/** @type {any} */ { value }) => value === 1);
    expect(new Set(ends.map(isSet))).toEqual(new Set([true, false]));
    for (const after of ends) expect(after.won).toBe(isSet(after));
    const full = ends.find(isSet);
    expect(full?.over).toBe(true);
    expect(mode.view(/** @type {any} */ (full)).stats).toEqual([{ label: 'Số khác nhau', value: '9/9' }]);
  });
});

describe('hidden-numbers', () => {
  const mode = find(modes, 'hidden-numbers');

  it('shows only the tiles of the last move', () => {
    const { state, frames } = /** @type {any} */ (mode.play(stateWith(mode, board([[2, 2, 8, null]])), { type: 'dir', dir: 'left' }));
    expect(frames[0].tiles).toMatchObject([
      { cell: '0,0', text: '4', hidden: false },
      { cell: '1,0', text: '8', hidden: true },
    ]);
    const shown = mode.view(state).tiles.filter(({ hidden }) => !hidden);
    expect(shown.map(({ key }) => key)).toEqual([1, 4]);
    expect(state.score).toBe(4);
  });

  it('shows the first tiles, and nothing more for a refused move', () => {
    const start = mode.newGame(1);
    expect(mode.view(start).tiles.map(({ hidden }) => hidden)).toEqual([false, false]);
    expect(mode.play(stateWith(mode, { '0,0': 2 }), { type: 'dir', dir: 'left' })).toBeNull();
  });

  it('turns every tile over at the end', () => {
    const state = stateWith(mode, board([[null, 32, 16, 64], [16, 8, 32, 8], ...STUCK.slice(2)]));
    const { state: end, frames } = /** @type {any} */ (mode.play(state, { type: 'dir', dir: 'left' }));
    expect(end.over).toBe(true);
    expect(frames.at(-1).tiles.every((/** @type {any} */ { hidden }) => !hidden)).toBe(true);
  });
});
