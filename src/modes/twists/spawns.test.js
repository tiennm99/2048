import { describe, expect, it } from 'vitest';
import { rowCells, swipeLine } from '../core/test-kit.js';
import modes from './spawns.js';
import { added, board, find, play, ROW, shares, stateWith, valuesOf } from './twists-kit.js';

/** @type {(id: string, line: (number | null)[]) => ReturnType<typeof swipeLine>} */
const left = (id, line) => swipeLine(find(modes, id), rowCells(0, line.length), line, 'left');
const valueOf = (/** @type {{ value: number }} */ { value }) => value;
const cellOf = (/** @type {{ cell: string }} */ { cell }) => cell;

describe('always-two', () => {
  it('adds only twos', () => {
    const mode = find(modes, 'always-two');
    expect(swipeLine(mode, ROW, [2, 2, 4, null], 'left')?.line).toEqual([4, 4, null, null]);
    expect(shares(mode, stateWith(mode, { '1,0': 2 }), 'left', valueOf, 200)).toEqual({ 2: 1 });
  });
});

describe('growing-cycle', () => {
  const mode = find(modes, 'growing-cycle');

  it('starts with two ones and doubles the new tile after every move', () => {
    let state = /** @type {any} */ (mode.newGame(3));
    expect(state.tiles.map(valueOf)).toEqual([1, 1]);
    for (const next of [1, 2, 4, 8]) {
      expect(mode.view(state).pieces?.[0].tiles[0].text).toBe(String(next));
      const [action] = mode.actions(state);
      const after = play(mode, state, action);
      expect(added(state, after).map(valueOf)).toEqual([next]);
      state = after;
    }
  });

  it('starts over at 1 after 65536', () => {
    const before = stateWith(mode, { '1,0': 4 }, { moves: 16 });
    const after = play(mode, before, 'left');
    expect(added(before, after).map(valueOf)).toEqual([65536]);
    expect(shares(mode, { ...before, moves: 17 }, 'left', valueOf, 5)).toEqual({ 1: 1 });
  });

  it('merges like classic 2048', () => {
    const state = stateWith(mode, { '0,0': 1, '1,0': 1 });
    expect(play(mode, state, 'left').score).toBe(2);
    expect(swipeLine(mode, ROW, [8, 8, 16, null], 'left')).toEqual({ line: [16, 16, null, null], gained: 16 });
  });
});

describe('zero-tiles', () => {
  const mode = find(modes, 'zero-tiles');

  it('merges zeros into a zero without points', () => {
    expect(left('zero-tiles', [0, 0, 2, 2])).toEqual({ line: [0, 4, null, null], gained: 4 });
    expect(left('zero-tiles', [2, 0, 2, null])).toBeNull();
    expect(mode.isState(play(mode, stateWith(mode, { '0,0': 0, '1,0': 0 }), 'left'))).toBe(true);
  });

  it('adds a zero one time in ten, but not at the start', () => {
    const odds = shares(mode, stateWith(mode, { '1,0': 2 }), 'left', valueOf);
    expect(odds[0]).toBeCloseTo(0.1, 1);
    expect(odds[2]).toBeCloseTo(0.81, 1);
    for (let seed = 0; seed < 100; seed += 1) {
      const state = /** @type {any} */ (mode.newGame(seed));
      expect(state.tiles.map(valueOf)).not.toContain(0);
    }
  });
});

describe('edge-spawn', () => {
  const mode = find(modes, 'edge-spawn');

  it.each([
    ['left', ['3,0', '3,1', '3,2', '3,3']],
    ['right', ['0,0', '0,1', '0,2', '0,3']],
    ['up', ['0,3', '1,3', '2,3', '3,3']],
    ['down', ['0,0', '1,0', '2,0', '3,0']],
  ])('adds tiles behind a swipe %s', (dir, edge) => {
    expect(Object.keys(shares(mode, stateWith(mode, { '1,1': 2 }), dir, cellOf, 200)).sort()).toEqual(edge);
  });

  it('finds room there on the last empty cell', () => {
    const state = stateWith(mode, board([[null, 2, 8, 16], [2, 16, 4, 8], [8, 4, 32, 64], [4, 8, 16, 32]]));
    expect(shares(mode, state, 'up', cellOf, 50)).toEqual({ '0,3': 1 });
  });
});

describe('rising-pairs', () => {
  const mode = find(modes, 'rising-pairs');

  it('starts with four twos', () => {
    expect(/** @type {any} */ (mode.newGame(8)).tiles.map(valueOf)).toEqual([2, 2, 2, 2]);
  });

  it('doubles new tiles up to the largest merged tile', () => {
    const odds = shares(mode, stateWith(mode, { '1,0': 2 }, { largest: 8 }), 'left', valueOf);
    expect(odds[2]).toBeCloseTo(0.8, 1);
    expect(odds[4]).toBeCloseTo(0.16, 1);
    expect(odds[8]).toBeCloseTo(0.04, 1);
    expect(Object.keys(odds)).toEqual(['2', '4', '8']);
  });

  it('adds a single tile when only one cell is free, and says so', () => {
    const rows = Array.from({ length: 6 }, (_, y) => Array.from({ length: 6 }, (_, x) => ((x + y) % 2 ? 8 : 16)));
    const before = stateWith(mode, board([[null, ...rows[0].slice(1)], ...rows.slice(1)]));
    expect(added(before, play(mode, before, 'left'))).toHaveLength(1);
    expect(mode.rules.join(' ')).toContain('1 khối nếu bàn chỉ còn 1 ô trống');
  });

  it('adds two tiles and remembers the largest merge', () => {
    expect(left('rising-pairs', [2, 2, 4, null, null, null])).toMatchObject({ line: [4, 4, null, null, null, null], gained: 4 });
    const before = stateWith(mode, { '0,0': 16, '1,0': 16 }, { largest: 8 });
    const after = play(mode, before, 'left');
    expect(added(before, after)).toHaveLength(2);
    expect(after.largest).toBe(32);
  });
});

describe('two-chains-7x7', () => {
  const mode = find(modes, 'two-chains-7x7');

  it('merges only equal tiles', () => {
    expect(left('two-chains-7x7', [3, 3, 2, 2, null, null, null])).toEqual({ line: [6, 4, null, null, null, null, null], gained: 10 });
    expect(left('two-chains-7x7', [2, 3, null, null, null, null, null])).toBeNull();
  });

  it('is won in either chain', () => {
    for (const [half, won] of [[1024, true], [1536, true], [512, false]]) {
      const state = stateWith(mode, { '0,0': Number(half), '1,0': Number(half) });
      expect(play(mode, state, 'left').won).toBe(won);
    }
  });

  it('follows the odds', () => {
    const odds = shares(mode, stateWith(mode, { '1,0': 2 }), 'left', valueOf);
    expect(odds[4]).toBeGreaterThan(odds[6]);
    expect(odds[6]).toBeGreaterThan(odds[2]);
    expect(odds[3]).toBeCloseTo(0.094, 1);
  });
});

describe('no-luck', () => {
  it('always adds a 2 in the first empty cell of the first column', () => {
    const mode = find(modes, 'no-luck');
    const start = /** @type {any} */ (mode.newGame(77));
    expect(valuesOf(start)).toEqual({ '0,0': 2 });
    const right = play(mode, start, 'right');
    expect(valuesOf(right)).toEqual({ '3,0': 2, '0,0': 2 });
    const next = play(mode, right, 'left');
    expect(valuesOf(next)).toEqual({ '0,0': 4, '0,1': 2 });
    expect(next.score).toBe(4);
  });
});

describe('kind-spawn', () => {
  const mode = find(modes, 'kind-spawn');

  it('copies a neighbour or adds a 2', () => {
    // After the slide 64 and 8 frame one empty cell; only new tiles there are counted.
    const state = stateWith(mode, board([[null, 64], [null], [8]]));
    const odds = shares(mode, state, 'left', ({ cell, value }) => (cell === '0,1' ? value : 'elsewhere'), 20000);
    const all = odds[64] + odds[8] + odds[2];
    for (const value of [64, 8, 2]) expect(odds[value] / all).toBeCloseTo(1 / 3, 1);
  });

  it('looks at the corners when nothing is beside the cell', () => {
    const state = stateWith(mode, { '1,0': 64 });
    const odds = shares(mode, state, 'left', ({ cell, value }) => `${cell} ${value}`, 6000);
    expect(odds['1,1 64']).toBeGreaterThan(0);
    expect(odds['3,3 2']).toBeGreaterThan(0);
    expect(odds['3,3 64']).toBeUndefined();
  });
});

describe('giant-drops', () => {
  const mode = find(modes, 'giant-drops');

  it('merges dropped giants without a win', () => {
    const state = stateWith(mode, { '0,0': 4096, '1,0': 4096, '2,0': 2 });
    const after = play(mode, state, 'left');
    expect(valuesOf(after)).toMatchObject({ '0,0': 8192, '1,0': 2 });
    expect(after).toMatchObject({ score: 8192, won: false });
    expect(play(mode, stateWith(mode, { '0,0': 1024, '1,0': 1024 }), 'left').won).toBe(true);
  });

  it('drops a giant one time in a hundred, which is no win', () => {
    const state = stateWith(mode, { '1,0': 2 });
    const odds = shares(mode, state, 'left', valueOf);
    expect(odds[4096]).toBeGreaterThan(0.005);
    expect(odds[4096]).toBeLessThan(0.015);
    const drops = Array.from({ length: 1000 }, (_, rng) => play(mode, { ...state, rng }, 'left'));
    const giant = drops.find((after) => after.tiles.some(({ value }) => value === 4096));
    expect(giant?.won).toBe(false);
  });
});

describe('follow-largest', () => {
  const mode = find(modes, 'follow-largest');

  it.each([
    ['is classic below 32', { '1,0': 16, '1,1': 4 }, 2, 4],
    ['stays 16 times smaller than the largest tile', { '1,0': 256, '1,1': 32 }, 16, 32],
    ['gives leftovers a partner first', { '1,0': 256, '1,1': 4 }, 4, 8],
    ['is still 2 or 4 at 32', { '1,0': 32, '1,1': 8 }, 2, 4],
  ])('%s', (_, cells, low, high) => {
    const odds = shares(mode, stateWith(mode, cells), 'left', valueOf);
    expect(Object.keys(odds).map(Number)).toEqual([low, high]);
    expect(odds[low]).toBeCloseTo(0.9, 1);
    expect(mode.view(stateWith(mode, cells)).stats?.[0].value).toBe(`${low} hoặc ${high}`);
  });
});

describe('slow-spawns', () => {
  it('adds a tile after every second move', () => {
    const mode = find(modes, 'slow-spawns');
    const start = stateWith(mode, { '1,1': 2 });
    expect(mode.view(start).note).toBe('Lượt tới không có khối mới.');
    const first = play(mode, start, 'left');
    expect(added(start, first)).toHaveLength(0);
    expect(mode.view(first).note).toBe('Lượt tới có khối mới.');
    const second = play(mode, first, 'up');
    expect(added(first, second)).toHaveLength(1);
    expect(added(second, play(mode, second, mode.actions(second)[0]))).toHaveLength(0);
  });
});
