import { describe, expect, it } from 'vitest';
import { rowCells, stateWith, swipe, swipeLine } from '../core/test-kit.js';
import effects from './index.js';

/** @typedef {import('../core/recipes.js').Made} Made */
/** @typedef {import('../core/turn.js').SlideState} SlideState */

const _ = null;
const SEEDS = Array.from({ length: 400 }, (_unused, seed) => seed + 1);

const mode = (/** @type {string} */ id) => {
  const found = effects.find((one) => one.id === id);
  if (!found) throw new Error(`no mode ${id}`);
  return found;
};
const widthOf = (/** @type {string} */ id) => mode(id).view(mode(id).newGame(1)).width;

/**
 * Swipes one row of a mode to the left, on a board that is otherwise empty.
 * @param {string} id Mode.
 * @param {(Made | null)[]} line Contents from the left.
 * @param {Record<string, any>} [fields] Fields of the state.
 * @returns {any} Row after the slide, the finished state and the change of the score, or null.
 */
function left(id, line, fields = {}) {
  const cells = rowCells(0, widthOf(id));
  const tiles = Object.fromEntries(line.flatMap((made, x) => (made === null ? [] : [[cells[x], made]])));
  const result = swipe(mode(id), stateWith(mode(id), tiles, fields), 'left');
  return result && { ...result, line: cells.map((cell) => result.tiles[cell] ?? null) };
}

/** @type {(state: SlideState, cell: string) => any} */
const at = (state, cell) => state.tiles.find((tile) => tile.cell === cell);

/**
 * Finds a seed for the next draws of a state.
 * @param {string} id Mode.
 * @param {SlideState} state State.
 * @param {string} dir Swipe.
 * @param {(state: SlideState) => boolean} fits What the state after the swipe must be like.
 * @returns {SlideState} The first such state after the swipe.
 */
function seek(id, state, dir, fits) {
  for (const rng of SEEDS) {
    const next = /** @type {any} */ (mode(id).play({ ...state, rng }, { type: 'dir', dir }))?.state;
    if (next && fits(next)) return next;
  }
  throw new Error('no seed fits');
}

/**
 * Counts what new tiles hold.
 * @param {string} id Mode.
 * @param {Record<string, Made>} tiles Tiles before a swipe to the left that only moves them.
 * @param {Record<string, any>} [fields] Fields of the state.
 * @returns {Record<string, number>} Share of each text among the new tiles.
 */
function spawnShares(id, tiles, fields) {
  /** @type {Record<string, number>} */
  const counts = {};
  for (const seed of Array.from({ length: 4000 }, (_unused, index) => index * 7919)) {
    const start = { ...stateWith(mode(id), tiles, fields), rng: seed };
    const { state } = /** @type {any} */ (mode(id).play(start, { type: 'dir', dir: 'left' }));
    const { text } = /** @type {any} */ (mode(id).view(state).tiles.find(({ key }) => key === start.nextId));
    counts[text] = (counts[text] ?? 0) + 1 / 4000;
  }
  return counts;
}

const [x2, x4] = [2, 4].map((value) => ({ value, times: true }));
const HALF = { value: 1, halves: true };
const TIMES = { value: 1, times: true };
const plus = (/** @type {number} */ value) => ({ value, plus: true });
const sign = (/** @type {string} */ op) => ({ value: 0, op });
const red = (/** @type {number} */ value) => ({ value, colour: 'red' });
const blue = (/** @type {number} */ value) => ({ value, colour: 'blue' });
const set = (/** @type {number[]} */ ...numbers) => numbers.reduce((sum, number) => sum + number, 0);

describe('one row swiped to the left', () => {
  it.each(
    /** @type {[string, (Made | null)[], (string | number | null)[], number][]} */ ([
      ['merge-anything', [2, 4, 8, _], [6, 8, _, _], 6],
      ['merge-anything', [2, 4, 2, 2], [6, 4, _, _], 10],
      ['multiply-anything', [2, 2, 2, 4], [4, 8, _, _], 12],
      ['multiply-anything', [8, 0, 4, 1], [0, 4, _, _], 4],
      ['multiply-anything', [2 ** 52, 4, _, _], ['4P', _, _, _], 2 ** 52],
      ['plus-minus-64', [2, -2, -2, -2], [0, '−4', _, _], 4],
      ['plus-minus-64', [4, 4, -8, _], [8, '−8', _, _], 8],
      ['plus-minus-64', [0, 0, 2, _], [0, 2, _, _], 0],
      ['two-worlds', [-2, -2, 2, 2, _, 4], ['−4', 4, 4, _, _, _], 0],
      ['two-worlds', [4, -4, -4, _, _, _], [4, '−8', _, _, _, _], -8],
      ['signed-count-10', [2, 2, -1, 1, 1], [3, 2, _, _, _], 5],
      ['signed-count-10', [-3, 2, -3, _, 1], ['−4', 1, _, _, _], 4],
      ['signed-count-10', [-1, -1, 1, _, _], ['−2', 1, _, _, _], 2],
      ['times-tiles', [8, x2, 2, 2], [16, 4, _, _], 20],
      ['times-tiles', [x2, x2, 4, _], ['×4', 4, _, _], 4],
      ['times-tiles', [x2, 4, x4, _], [8, '×4', _, _], 8],
      ['halving-tiles', [8, HALF, 4, 4], [4, 8, _, _], 12],
      ['halving-tiles', [HALF, 2, 2, _], [1, 2, _, _], 1],
      ['halving-tiles', [HALF, HALF, 1, HALF], ['÷2', '1/2', _, _], 0.5],
      ['multiply-between', [2, TIMES, 6, TIMES, _], [12, '×', _, _, _], 0],
      ['multiply-between', [2, TIMES, TIMES, 6, 6], [12, 6, _, _, _], 0],
      ['multiply-between', [12, 6, _, _, _], [18, _, _, _, _], 18],
      ['multiply-between', [TIMES, TIMES, 2, _, _], ['×', 2, _, _, _], 0],
      ['multiply-between', [_, 4, TIMES, 2, 2], [4, '×', 2, 2, _], 0],
      ['coins', [2, 1, 2, 5, _], ['5¢', '5¢', _, _, _], 5],
      ['coins', [2, 2, 5, 5, _], ['2¢', '2¢', '10¢', _, _], 10],
      ['coins', [5, 10, 5, 10, 10], ['20¢', '20¢', _, _, _], 40],
      ['coins', [10, 5, 5, _, _], ['10¢', '10¢', _, _, _], 10],
      ['coins', [50, 50, 200, 100, 200], ['1€', '5€', _, _, _], 600],
      ['two-starts-255', [0, 0, 1, 1], [75, 105, _, _], 180],
      ['two-starts-255', [75, 75, 105, 105], [105, 135, _, _], 240],
      ['two-starts-255', [0, 1, 1, _], [0, 105, _, _], 105],
      ['fading-tiles', [8, 8, _], [16, _, _], 16],
      ['half-life', [32, 32, _, _], [64, _, _, _], 64],
      ['direction-rules', [1, 1, 2, _, _, _], [1, 3, _, _, _, _], 3],
      ['direction-rules-medium', [1, 3, _, _, _, _], [4, _, _, _, _, _], 4],
      ['direction-rules-hard', [4, 1, 3, 1, _, _], [5, 3, 1, _, _, _], 5],
      ['no-carry', [1, 2, _], [3, _, _], 3],
      ['no-carry', [3, 1, 4], [4, 4, _], 4],
      ['no-carry', [2, 2, 1], [2, 3, _], 3],
      ['wildcards', [set(1, 2), set(2, 4), _, _], [4, _, _, _], 4],
      ['wildcards', [set(1, 2, 4), set(2, 4), 1, _], ['4·8', 1, _, _], 12],
      ['quantum-sets', [set(2, 4), 2, _, _], [4, _, _, _], 4],
      ['quantum-sets', [set(2, 4), set(2, 4), _, _], ['4·8', _, _, _], 12],
      ['plus-one-tiles', [4, plus(1), 1, 1, _], [5, 2, _, _, _], 7],
      ['one-apart', [1, 2, 2, _], [3, 2, _, _], 3],
      ['one-apart', [3, 4, 7, 8], [7, 15, _, _], 22],
      ['one-apart', [3, 5, 5, _], [3, 10, _, _], 10],
      ['neighbour-ratios', [2, 3, 1, 1], [5, 2, _, _], 7],
      ['neighbour-ratios', [4, 6, 5, _], [10, 5, _, _], 10],
      ['neighbour-ratios', [1, 3, 3, _], [1, 6, _, _], 6],
      ['perfect-powers', [1, 1, 1, 1, 1], [4, 1, _, _, _], 4],
      ['perfect-powers', [4, 4, 1, 8, _], [9, 8, _, _, _], 9],
      ['perfect-powers', [1, 1, 8, 1, 4], [1, 9, 1, 4, _], 9],
      ['square-ratio', [2, 4, 3, _], [6, 3, _, _], 6],
      ['square-ratio', [6, 9, 2, 2], [15, 4, _, _], 19],
      ['square-ratio', [1, 2, 2, _], [1, 4, _, _], 4],
      ['double-or-triple', [1, 1, 2, _], [2, 2, _, _], 2],
      ['double-or-triple', [2, 6, 1, 3], [8, 4, _, _], 12],
      ['double-or-triple', [4, 4, 2, _], [4, 6, _, _], 6],
      ['catalyst-2047', [1, 1, 1, 1, _], [3, 1, _, _, _], 3],
      ['catalyst-2047', [3, 1, 3, 7, _], [7, 7, _, _, _], 7],
      ['catalyst-2047', [3, 3, 3, 1, _], [3, 7, _, _, _], 7],
      ['two-colour-2187', [red(3), blue(3), red(3), _], [6, 3, _, _], 6],
      ['leftovers-377', [1, 1, 1, 3, _, _], [3, 3, _, _, _, _], 3],
      ['leftovers-377', [3, 3, 3, 1, _, _], [8, 1, 1, _, _, _], 9],
      ['leftovers-377', [8, 8, 8, 3, 3, _], [21, 3, 3, 3, _, _], 24],
      ['leftovers-243', [2, 2, 1, 1, _], [3, 1, 2, _, _], 5],
      ['leftovers-243', [3, 3, _, _, _], [4, 2, _, _, _], 4],
      ['leftovers-243', [4, 4, 2, 2, _], [6, 2, 3, 1, _], 9],
      ['shrinking-tiles', [7, 8, 8, _], [15, 8, _, _], 15],
    ]),
  )('%s: %j', (id, line, after, gained) => {
    expect(left(id, line)).toMatchObject({ line: after, gained });
  });

  it.each(
    /** @type {[string, (Made | null)[]][]} */ ([
      ['signed-count-10', [2, 2, 1, -1, _]],
      ['wildcards', [1, 2, _, _]],
      ['two-colour-2187', [red(3), red(3), _, _]],
      ['two-colour-2187', [6, 6, _, _]],
      ['splitting-tiles', [4, 2, _, _]],
      ['no-carry', [2, 2, _]],
      ['multiply-between', [4, TIMES, 2, _, _]],
      ['coins', [2, 2, _, _, _]],
      ['shrinking-tiles', [8, 10, _, _]],
      ['fusion', [9, 3, _, _]],
    ]),
  )('%s refuses %j', (id, line) => {
    expect(left(id, line)).toBeNull();
  });

  it('merges by the direction of the swipe', () => {
    const line = [1, 1, 2, _, _, _];
    expect(swipeLine(mode('direction-rules'), rowCells(0, 6), line, 'right')).toEqual({ line: [_, _, _, _, 2, 2], gained: 2 });
    expect(swipeLine(mode('direction-rules-hard'), rowCells(0, 6), line, 'left')).toBeNull();
    const column = (/** @type {string} */ id, /** @type {number[]} */ values, /** @type {string} */ dir) =>
      swipeLine(mode(id), [0, 1, 2, 3, 4, 5].map((y) => `0,${y}`), values, dir)?.line;
    expect(column('direction-rules-medium', [4, 6], 'up')).toEqual([10, _, _, _, _, _]);
    expect(column('direction-rules-medium', [4, 8], 'down')).toEqual([_, _, _, _, _, 12]);
    expect(column('direction-rules-hard', [6, 8], 'up')).toEqual([14, _, _, _, _, _]);
  });
});

describe('any two tiles', () => {
  it('can always move on a full board', () => {
    const cells = mode('merge-anything').view(mode('merge-anything').newGame(1)).cells;
    const full = Object.fromEntries(cells.map(({ id }, index) => [id, 2 ** (index + 1)]));
    for (const id of ['merge-anything', 'total-2048', 'multiply-anything']) {
      expect(mode(id).actions(stateWith(mode(id), full, { score: 2048 })), id).toHaveLength(4);
    }
  });

  it('wins only with exactly 2048', () => {
    expect(left('merge-anything', [2000, 48, _, _]).state).toMatchObject({ won: true, over: false });
    expect(left('merge-anything', [2000, 50, _, _]).state.won).toBe(false);
    expect(left('multiply-anything', [512, 4, _, _]).state.won).toBe(true);
    expect(left('multiply-anything', [512, 8, _, _]).state.won).toBe(false);
  });

  it('gathers a total that new tiles fill up', () => {
    const start = mode('total-2048').newGame(1);
    expect(mode('total-2048').view(start).tiles.map(({ text }) => text)).toEqual(Array(8).fill('2'));
    expect(start.score).toBe(16);

    const grown = left('total-2048', [60, 60, _, _], { score: 120 });
    expect(grown.state.tiles.map((/** @type {any} */ { value }) => value)).toEqual([120, 4, 4, 4]);
    expect(grown.state.score).toBe(132);

    const last = left('total-2048', [2000, 40, _, _], { score: 2040 });
    expect(last.state.tiles.map((/** @type {any} */ { value }) => value)).toEqual([2040, 8]);
    expect(last.state).toMatchObject({ score: 2048, won: false, over: false });

    const done = left('total-2048', [1500, 548, _, _], { score: 2048 });
    expect(done.line).toEqual([2048, _, _, _]);
    expect(done.state).toMatchObject({ score: 2048, won: true, over: true });
  });
});

describe('two signs', () => {
  it('needs both 64 and −64, one after the other', () => {
    const first = left('plus-minus-64', [32, 32, _, _]).state;
    expect(first).toMatchObject({ reached: [64], won: false });
    expect(left('plus-minus-64', [-32, -32, _, _], { reached: [64] }).state).toMatchObject({ reached: [64, -64], won: true });
    expect(left('plus-minus-64', [-32, -32, _, _]).state).toMatchObject({ reached: [-64], won: false });
  });

  it('wins two worlds with −512 but not with 512', () => {
    expect(left('two-worlds', [-256, -256, _, _, _, _])).toMatchObject({ gained: -512, state: { won: true } });
    expect(left('two-worlds', [256, 256, _, _, _, _]).state.won).toBe(false);
  });

  it.each([
    // Every new tile adds 1 to the score, on top of what the slide did.
    [[1, -1, 1, _], [1, _, _, _], -2],
    [[2, -1, -1, _], [2, '−2', _, _], 0],
    [[2, 1, -1, 2], [2, 2, _, _], -2],
  ])('cancels opposite tiles: %j', (line, after, gained) => {
    expect(left('cancel-to-zero', line)).toMatchObject({ line: after, gained: gained + 1 });
  });

  it('wins with an empty board, where nothing new appears', () => {
    const { state, line } = left('cancel-to-zero', [2, -2, _, _], { score: 4 });
    expect(line).toEqual([_, _, _, _]);
    expect(state).toMatchObject({ tiles: [], score: 0, won: true, over: true });
  });

  it('keeps the score at the sum of all numbers without their signs', () => {
    for (const seed of SEEDS.slice(0, 20)) {
      let state = /** @type {SlideState} */ (mode('cancel-to-zero').newGame(seed));
      for (let turn = 0; turn < 60 && !state.over; turn += 1) {
        expect(state.score).toBe(state.tiles.reduce((sum, { value }) => sum + Math.abs(value), 0));
        const actions = mode('cancel-to-zero').actions(state);
        state = /** @type {any} */ (mode('cancel-to-zero').play(state, actions[(seed + turn) % actions.length])).state;
      }
    }
  });

  it('pulls the sum of the board towards 0', () => {
    expect(spawnShares('cancel-to-zero', { '1,0': 4 })['1']).toBeCloseTo(0.45, 1);
    expect(spawnShares('cancel-to-zero', { '1,0': -4 })['1']).toBeCloseTo(0.55, 1);
    expect(spawnShares('cancel-to-zero', { '1,0': 4, '2,1': -4 })['1']).toBeCloseTo(0.55, 1);
  });

  it('counts to 10 with either sign', () => {
    expect(left('signed-count-10', [9, -8, 9, _, _])).toMatchObject({ gained: 10, state: { won: true } });
    expect(left('signed-count-10', [-9, 8, -9, _, _]).state.won).toBe(true);
  });
});

describe('operators', () => {
  it.each(
    /** @type {[(Made | null)[], (string | number | null)[]][]} */ ([
      [[4, sign('*'), 8, 2], [32, 2, _, _]],
      [[4, sign('-'), 2, _], ['−2', _, _, _]],
      [[4, sign('/'), 2, _], [0, _, _, _]],
      [[2, sign('/'), -5, _], ['−3', _, _, _]],
      [[2, 2, sign('+'), 4], [2, '+', 4, _]],
      [[2, 2, 2, _], [2, 2, _, _]],
      [[sign('+'), sign('+'), 2, _], ['+', 2, _, _]],
      [[4, sign('*'), _, 0], [0, _, _, _]],
    ]),
  )('calculates %j', (line, after) => {
    expect(left('operators', line).line).toEqual(after);
  });

  it('scores the sum of the numbers on the board', () => {
    for (const rng of SEEDS.slice(0, 50)) {
      const { state } = left('operators', [4, sign('*'), 8, 2], { rng });
      expect(state.score).toBe(state.tiles.reduce((/** @type {number} */ sum, /** @type {any} */ { value }) => sum + value, 0));
      expect(state.score).toBeGreaterThanOrEqual(34);
    }
  });

  it('wins from 2048 up and loses from −2048 down', () => {
    expect(left('operators', [64, sign('*'), 33, _]).state).toMatchObject({ won: true, over: false });
    expect(left('operators', [2050, sign('-'), 2, _]).state).toMatchObject({ won: false, over: true });
    expect(left('operators', [2049, sign('-'), 2, _]).state.over).toBe(false);
  });

  it('loses by dividing by 0, also 0 by 0', () => {
    for (const first of [6, 0]) {
      const { state, line } = left('operators', [0, sign('/'), first, _]);
      expect(line[0]).toBe('÷0');
      expect(state).toMatchObject({ won: false, over: true });
      expect(mode('operators').isState(state)).toBe(true);
    }
  });

  it('does not make numbers too large to add up', () => {
    expect(left('operators', [2 ** 40, sign('*'), 2 ** 9, _])).toBeNull();
    expect(left('operators', [2 ** 40, sign('*'), 2 ** 8, _]).state.won).toBe(true);
  });

  it('only adds numbers while four signs are on the board', () => {
    const signs = { '1,0': sign('+'), '1,1': sign('-'), '1,2': sign('*') };
    const few = spawnShares('operators', signs);
    expect((few['2'] ?? 0) + (few['4'] ?? 0)).toBeCloseTo(0.5, 1);
    expect(few['+']).toBeCloseTo(1 / 6, 1);
    expect(few['÷']).toBeCloseTo(1 / 12, 1);
    expect(Object.keys(spawnShares('operators', { ...signs, '1,3': sign('/') })).sort()).toEqual(['2', '4']);
  });

  it('starts the multiplier game with a 2 and a ×2', () => {
    const texts = mode('times-tiles').view(mode('times-tiles').newGame(3)).tiles.map(({ text }) => text);
    expect(texts).toEqual(['2', '×2']);
  });

  it('wins only with a number, not with a multiplier', () => {
    expect(left('times-tiles', [16384, x4, _, _]).state.won).toBe(true);
    expect(left('times-tiles', [{ value: 16384, times: true }, x4, _, _]).state.won).toBe(false);
    expect(left('plus-one-tiles', [1320, plus(1), _, _, _]).state.won).toBe(true);
    expect(left('plus-one-tiles', [plus(1320), plus(1), _, _, _]).state.won).toBe(false);
  });

  it('joins two plus tiles into a larger one', () => {
    const { state, gained } = left('plus-one-tiles', [plus(1), plus(1), 3, _, _]);
    expect(at(state, '0,0')).toMatchObject(plus(2));
    expect([at(state, '1,0').value, gained]).toEqual([3, 2]);
  });

  it('reaches the goal of the multiply signs', () => {
    expect(left('multiply-between', [2 * 3 ** 12, 4 * 3 ** 12, _, _, _])).toMatchObject({ gained: 3188646, state: { won: true } });
  });
});

describe('sets of numbers', () => {
  it('needs a tile that holds nothing but 2048', () => {
    expect(left('wildcards', [1024, set(512, 1024), _, _]).state.won).toBe(true);
    expect(left('wildcards', [set(512, 1024), set(512, 1024), _, _]).state.won).toBe(false);
  });

  it('remembers the largest number made, for the odd new tile', () => {
    expect(left('wildcards', [set(1, 2, 4), set(2, 4), _, _]).state.peak).toBe(3);
    const shares = spawnShares('wildcards', { '1,0': 8 }, { peak: 6 });
    expect(shares['1']).toBeGreaterThan(0.33);
    expect(shares['1·2']).toBeCloseTo(0.12, 1);
    // Sets of the odd kind go up to every number below 64.
    expect(Object.keys(shares).some((text) => text.includes('32'))).toBe(true);
    expect(Object.keys(shares).some((text) => text.includes('64'))).toBe(false);
  });

  it('drops the combinations without a merge', () => {
    // 2 2 2 makes 4 2 and 2 2 8 makes 4 8, so the last tile stays undecided.
    expect(left('quantum-sets', [2, 2, set(2, 8), _])).toMatchObject({ line: [4, '2·8', _, _], gained: 8 });
    // Only 8 8 2 merges, which decides both undecided tiles.
    expect(left('quantum-sets', [set(2, 8), set(4, 8), 2, _])).toMatchObject({ line: [16, 2, _, _], gained: 16 });
    // Both merge: 2 4 4 makes 2 8, and 4 4 4 makes 8 4.
    expect(left('quantum-sets', [set(2, 4), 4, 4, _])).toMatchObject({ line: ['2·8', '4·8', _, _], gained: 16 });
  });

  it('only moves tiles when no combination merges', () => {
    expect(left('quantum-sets', [_, set(2, 4), 8, _])).toMatchObject({ line: ['2·4', 8, _, _], gained: 0 });
  });

  it('wins when a tile can be 2048', () => {
    expect(left('quantum-sets', [set(2, 1024), set(2, 1024), _, _]).state.won).toBe(true);
  });
});

describe('tiles that change with time', () => {
  /** @type {(name: string, left?: number) => any} */
  const atom = (name, countdown) => {
    const names = ['H', 'D', 'He3', 'He4', 'Be7', 'Be8', 'C12', 'O16', 'Ne20', 'Mg24', 'Si28', 'S32', 'Ar36', 'Ca40', 'Ti44', 'Cr48', 'Fe52', 'Ni56', 'Fe56'];
    return { value: names.indexOf(name), ...(countdown && { left: countdown }) };
  };

  it.each([
    [['H', 'H', 'D'], ['D', 'D', _, _], 1],
    [['D', 'H'], ['He3', _, _, _], 1.5],
    [['He3', 'He4'], ['Be7', _, _, _], 3],
    [['He4', 'He4'], ['Be8', _, _, _], 4],
    [['C12', 'C12', 'O16', 'O16'], ['Ne20', 'Si28', _, _], 24],
    [['Fe52', 'He4'], ['Ni56', _, _, _], 28],
  ])('fuses %j', (names, after, gained) => {
    const line = names.map((name) => atom(name, name === 'Fe52' ? 9 : 0));
    expect(left('fusion', [...line, ...Array(4 - line.length).fill(_)])).toMatchObject({ line: after, gained });
  });

  it('shows a countdown of 3 to 7 for Be8 after the move that made it', () => {
    const seen = new Set(SEEDS.map((rng) => at(left('fusion', [atom('He4'), atom('He4'), _, _], { rng }).state, '0,0').left));
    expect([...seen].sort()).toEqual([3, 4, 5, 6, 7]);
  });

  it('decays at the end of a move', () => {
    const { state, gained } = left('fusion', [_, atom('Be8', 1), _, _]);
    expect(at(state, '0,0').value).toBe(atom('He4').value);
    expect(at(state, '0,0').left).toBeUndefined();
    expect(gained).toBe(-4);
  });

  it('wins only when Ni56 decays into Fe56', () => {
    expect(left('fusion', [_, atom('Ni56', 2), _, _]).state.won).toBe(false);
    expect(left('fusion', [_, atom('Ni56', 1), _, _])).toMatchObject({ gained: 56, state: { won: true } });
  });

  it('lets an 8 made on one move vanish five moves later', () => {
    let state = stateWith(mode('fading-tiles'), { '0,0': 4, '1,0': 4 });
    const notes = [];
    for (const dir of ['left', 'right', 'left', 'right', 'left', 'right']) {
      const next = /** @type {any} */ (mode('fading-tiles').play(state, { type: 'dir', dir })).state;
      // Drops every other tile, so that the 8 never merges and can always move.
      state = { ...next, tiles: next.tiles.filter((/** @type {any} */ { value }) => value === 8) };
      notes.push(state.tiles[0]?.left);
    }
    expect(notes).toEqual([5, 4, 3, 2, 1, undefined]);
  });

  it('saves a fading tile that merges in time', () => {
    const { state } = left('fading-tiles', [{ value: 8, left: 1 }, { value: 8, left: 3 }, _]);
    expect(at(state, '0,0')).toMatchObject({ value: 16 });
    expect(at(state, '0,0').left).toBeUndefined();
    expect(left('fading-tiles', [_, { value: 128, left: 1 }, _]).state.tiles).toHaveLength(1);
  });

  it('halves a large tile when its time is over', () => {
    expect(at(left('half-life', [32, 32, _, _]).state, '0,0')).toMatchObject({ value: 64, left: 11 });
    expect(at(left('half-life-easy', [32, 32, _, _]).state, '0,0')).toMatchObject({ value: 64, left: 17 });
    expect(at(left('half-life', [_, { value: 64, left: 5 }, _, _]).state, '0,0')).toMatchObject({ value: 64, left: 4 });
    expect(at(left('half-life', [_, { value: 64, left: 1 }, _, _]).state, '0,0')).toMatchObject({ value: 32, left: 9 });
    const halved = at(left('half-life', [_, { value: 32, left: 1 }, _, _]).state, '0,0');
    expect([halved.value, halved.left]).toEqual([16, undefined]);
  });

  it('takes 1 from every tile and removes those at 0', () => {
    const { state } = left('shrinking-tiles', [7, 8, 1, _]);
    expect(at(state, '0,0').value).toBe(14);
    expect(state.tiles).toHaveLength(2);
    expect([8, 16]).toContain(state.tiles[1].value);
  });

  it('counts the number before it shrinks for the goal', () => {
    expect(left('shrinking-tiles', [50, 50, _, _])).toMatchObject({ gained: 100, state: { won: true } });
    expect(left('shrinking-tiles', [49, 50, _, _]).state.won).toBe(false);
  });

  it.each(
    /** @type {[(number | null)[], (number | null)[], number][]} */ ([
      [[_, 2, _, _], [1, 1, _, _], 0],
      [[1, 1, _, _], [2, _, _, _], 2],
      [[4, _, 2, _], [4, 1, 1, _], 0],
      [[4, 4, 2, _], [8, 1, 1, _], 8],
      [[_, 1, _, _], [0.5, 0.5, _, _], 0],
    ]),
  )('splits the last tile of a line unless it was merged: %j', (line, after, gained) => {
    // The new tile is kept off the row that is looked at.
    const count = after.filter((value) => value !== null).length;
    const start = stateWith(mode('splitting-tiles'), Object.fromEntries(line.flatMap((value, x) => (value === null ? [] : [[`${x},0`, value]]))));
    const state = seek('splitting-tiles', start, 'left', ({ tiles }) => tiles.filter(({ cell }) => cell.endsWith(',0')).length === count);
    expect(rowCells(0, 4).map((cell) => at(state, cell)?.value ?? null)).toEqual(after);
    expect(state.score).toBe(gained);
  });

  it('wins by merging up to 512 or splitting down to 1/512', () => {
    expect(left('splitting-tiles', [256, 256, _, _]).state.won).toBe(true);
    expect(left('splitting-tiles', [_, 1 / 256, _, _]).state.won).toBe(true);
    expect(left('splitting-tiles', [_, 1 / 128, _, _]).state.won).toBe(false);
  });
});

describe('sums', () => {
  it.each([
    ['one-apart', [881, 881], true],
    ['one-apart', [882, 881], false],
    ['neighbour-ratios', [615, 1230], true],
    ['double-or-triple', [1296, 2592], true],
    ['no-carry', [2047, 1], true],
    ['two-starts-255', [225, 225], true],
    ['coins', [1000, 1000], true],
    ['coins', [500, 500], false],
    ['direction-rules', [648, 1296], true],
  ])('%s: whether %j wins', (id, line, won) => {
    expect(left(/** @type {string} */ (id), /** @type {number[]} */ (line)).state.won).toBe(won);
  });

  it('collects cubes and higher powers, each once', () => {
    const start = left('perfect-powers', [8, 8, 4, 4, _]);
    expect(start.line).toEqual([16, 8, _, _, _]);
    expect(start.state.found).toEqual([8, 16]);
    expect(left('perfect-powers', [4, 4, 1, _, _]).state.found).toEqual([]);
    const eleven = [8, 16, 27, 32, 64, 81, 125, 128, 216, 243, 256];
    expect(left('perfect-powers', [8, 8, _, _, _], { found: eleven }).state).toMatchObject({ found: eleven, won: false });
    const last = left('perfect-powers', [256, 256, _, _, _], { found: eleven }).state;
    expect(last).toMatchObject({ found: [...eleven, 512], won: true });
    expect(mode('perfect-powers').isState({ ...last, found: [9] })).toBe(false);
  });
});

describe('merges with colours and leftovers', () => {
  it.each([
    [[2, 1], 'blue'],
    [[1, 2], 'red'],
  ])('colours the triple of %j %s', (line, colour) => {
    const { state, gained } = left('two-colour-2187', [...line, _, _]);
    expect(at(state, '0,0')).toMatchObject({ value: 3, colour });
    expect(gained).toBe(3);
  });

  it('makes an uncoloured double, and a triple whatever the colour of the small tile', () => {
    expect(at(left('two-colour-2187', [red(3), blue(3), _, _]).state, '0,0').colour).toBeUndefined();
    for (const small of [red(3), blue(3)]) {
      expect(at(left('two-colour-2187', [6, small, _, _]).state, '0,0')).toMatchObject({ value: 9, colour: 'blue' });
    }
    expect(left('two-colour-2187', [red(729), 1458, _, _]).state.won).toBe(true);
  });

  it('never shows an uncoloured number in the red or blue of the colour steps', () => {
    const tiles = Object.fromEntries([1, 2, 6, 18, 54, 162, 486, 1458].map((value, index) => [`${index % 4},${Math.floor(index / 4)}`, value]));
    const looks = mode('two-colour-2187').view(stateWith(mode('two-colour-2187'), tiles)).tiles.map(({ look }) => look);
    expect(looks).toEqual([0, 1, 5, 6, 7, 8, 9, 10]);
  });

  it('wins with the larger of two results', () => {
    expect(left('leftovers-377', [144, 144, 144, _, _, _]).state.won).toBe(true);
    expect(left('leftovers-243', [162, 162, _, _, _]).state.won).toBe(true);
  });
});

describe('rules that change', () => {
  it.each([
    [0, [1, 1, 2, 1], [2, 2, 1, _], 1],
    [4, [2, 1, 1, _], [3, 1, _, _], 2],
    [4, [4, 2, 1, 1], [6, 2, _, _], 3],
    [8, [1, 2, 3, 1], _, 0],
    [8, [2, 6, _, _], [8, _, _, _], 3],
  ])('after %i moves merges by the ratio number: %j', (moves, line, after, gained) => {
    const result = left('changing-ratio', line, { moves });
    if (after === null) expect(result.line).toEqual([1, 2, 4, _]);
    else expect(result).toMatchObject({ line: after, gained });
  });

  it('tests the end with the ratio number of the next move', () => {
    // A full board of 1s and 2s in a chequered pattern: stuck while only equal tiles merge.
    const cells = mode('changing-ratio').view(mode('changing-ratio').newGame(1)).cells;
    const chequered = Object.fromEntries(cells.map(({ id }) => [id, 1 + ((Number(id[0]) + Number(id[2])) % 2)]));
    expect(mode('changing-ratio').actions(stateWith(mode('changing-ratio'), chequered, { moves: 3 }))).toEqual([]);
    expect(mode('changing-ratio').actions(stateWith(mode('changing-ratio'), chequered, { moves: 4 }))).toHaveLength(4);
  });

  it('removes a triangular goal and moves on', () => {
    expect(left('triangular-goals', [1, 1, 1, 3, _])).toMatchObject({ line: [3, 3, _, _, _], gained: 3, state: { goal: 6 } });
    const { line, gained, state } = left('triangular-goals', [3, 3, 1, _, _]);
    expect([line, gained]).toEqual([[6, 1, _, _, _], 6]);
    expect(state).toMatchObject({ goal: 10, over: false });
    expect(state.tiles.map((/** @type {any} */ { value }) => value)).not.toContain(6);
    expect(at(state, '1,0').value).toBe(1);
  });

  it('is lost with a tile above the triangular goal', () => {
    const { state, line } = left('triangular-goals', [6, 6, 3, _, _], { goal: 10 });
    expect(line).toEqual([15, _, _, _, _]);
    expect(state).toMatchObject({ goal: 10, over: true, won: false });
    expect(mode('triangular-goals').isState(state)).toBe(true);
  });

  it('does not win with 378 while a smaller number is the goal', () => {
    // 300 + 78 = 378, which is above 351 and so ends the game.
    const { state, line } = left('triangular-goals', [300, 78, _, _, _], { goal: 351 });
    expect(line).toEqual([378, _, _, _, _]);
    expect(state).toMatchObject({ goal: 351, over: true, won: false });
  });

  it('wins with the last triangular goal and plays on', () => {
    // 351 + 21 + 6 = 378.
    expect(left('triangular-goals', [351, 21, 6, _, _], { goal: 378 }).state).toMatchObject({ goal: 406, won: true, over: false });
  });

  it.each([
    [3, [2, 2, 0, 0, _], [1, 0, _, _, _], [_, 0, _, _, _], 1, 5],
    [3, [2, 2, 2, _, _], [0, _, _, _, _], [0, _, _, _, _], 0, 3],
    [5, [2, 2, 2, 4, 4], [1, 3, _, _, _], [_, 3, _, _, _], 1, 7],
  ])('modulus %i: %j', (modulus, line, slid, kept, gained, next) => {
    const result = left('modular-27', line, { modulus });
    expect(result).toMatchObject({ line: slid, gained, state: { modulus: next } });
    const old = result.state.tiles.filter((/** @type {any} */ { key }) => key <= line.length);
    expect(rowCells(0, 5).map((cell) => old.find((/** @type {any} */ tile) => tile.cell === cell)?.value ?? null)).toEqual(kept);
  });

  it('wins when the modulus reaches 27', () => {
    expect(left('modular-27', [13, 13, _, _, _], { modulus: 25 }).state).toMatchObject({ modulus: 27, won: true });
  });
});
