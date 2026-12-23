import { describe, expect, it } from 'vitest';
import { hexagonCells, neighbours, rectBoard } from '../core/boards.js';
import { rowCells, stateWith, swipe, swipeLine } from '../core/test-kit.js';
import { modeById } from '../index.js';

const _ = null;
const SEEDS = Array.from({ length: 200 }, (_unused, seed) => seed + 1);
const mode = (/** @type {string} */ id) => {
  const found = modeById(id);
  if (!found) throw new Error(`no mode ${id}`);
  return found;
};
// Middle row of a hexagon of this side.
const middle = (/** @type {number} */ side) => Array.from({ length: 2 * side - 1 }, (_unused, index) => `${index + 1 - side},0`);
// Fills cells with values of which no two are equal.
const allDifferent = (/** @type {string[]} */ cells) => Object.fromEntries(cells.map((cell, index) => [cell, 2 ** (index + 1)]));
// Share of the tries that hit.
const shareOf = (/** @type {boolean[]} */ hits) => hits.filter(Boolean).length / hits.length;

describe('square sizes', () => {
  it.each([
    ['classic-4x4', 4, 'left', [2, 2, 2, _], [4, 2, _, _], 4],
    ['classic-4x4', 4, 'left', [2, 2, 2, 2], [4, 4, _, _], 8],
    ['classic-4x4', 4, 'left', [4, 2, 2, _], [4, 4, _, _], 4],
    ['size-2x2', 2, 'left', [2, 2], [4, _], 4],
    ['size-3x3', 3, 'left', [2, _, 2], [4, _, _], 4],
    ['size-3x3', 3, 'left', [2, 2, 4], [4, 4, _], 4],
    ['size-4x3', 4, 'left', [2, 2, 4, 4], [4, 8, _, _], 12],
    ['size-5x5', 5, 'left', [2, 2, _, 4, 4], [4, 8, _, _, _], 12],
    ['size-5x5', 5, 'right', [2, 2, 2, _, _], [_, _, _, 2, 4], 4],
    ['size-6x6', 6, 'left', [2, 2, 2, 2, 2, 2], [4, 4, 4, _, _, _], 12],
    ['size-6x6', 6, 'left', [_, 8, _, 8, _, 4], [16, 4, _, _, _, _], 16],
    ['size-5x4', 5, 'left', [2, 2, 2, 4, 4], [4, 2, 8, _, _], 12],
    ['size-7x7', 7, 'right', [2, 2, 2, _, 4, 4, 8], [_, _, _, 2, 4, 8, 8], 12],
    ['size-10x10', 10, 'left', [2, _, 2, 4, 4, 4, _, _, 8, 8], [4, 8, 4, 16, _, _, _, _, _, _], 28],
    ['size-8x8', 8, 'left', [2, 2, 4, 4, 8, 8, _, _], [4, 8, 16, _, _, _, _, _], 28],
    ['size-8x8', 8, 'left', [2, 4, 2, 4, _, _, _, 2], [2, 4, 2, 4, 2, _, _, _], 0],
  ])('%s: a row of %i swiped %s', (id, width, dir, line, after, gained) => {
    expect(swipeLine(mode(id), rowCells(0, width), line, dir)).toEqual({ line: after, gained });
  });

  it('refuses a swipe that changes nothing', () => {
    expect(swipeLine(mode('classic-4x4'), rowCells(0, 4), [4, 2, _, _], 'left')).toBeNull();
  });

  it('merges upwards on the board of three rows', () => {
    expect(swipeLine(mode('size-4x3'), ['0,0', '0,1', '0,2'], [_, 2, 2], 'up')).toEqual({ line: [4, _, _], gained: 4 });
  });

  it('is lost on a full tiny board without equal neighbours', () => {
    const state = stateWith(mode('size-2x2'), { '0,0': 2, '1,0': 4, '0,1': 4, '1,1': 2 });
    expect(mode('size-2x2').actions(state)).toEqual([]);
    expect(mode('size-2x2').isState({ ...state, over: true })).toBe(true);
  });

  it.each([
    ['size-5x4', 5, 4, '4096'],
    ['size-7x7', 7, 7, '8192'],
    ['size-10x10', 10, 10, '16384'],
  ])('%s is %i wide and %i high, for %s', (id, width, height, goal) => {
    const { cells, ...view } = mode(id).view(mode(id).newGame(1));
    expect([view.width, view.height, cells.length, mode(id).goal]).toEqual([width, height, width * height, goal]);
  });

  it('wins once with the goal tile and can go on', () => {
    const classic = mode('classic-4x4');
    const { state } = /** @type {any} */ (swipe(classic, stateWith(classic, { '0,0': 1024, '1,0': 1024 }), 'left'));
    expect([state.won, state.over]).toEqual([true, false]);
    expect(/** @type {any} */ (classic.play(state, classic.actions(state)[0])).state.won).toBe(true);
  });

  it('has a single row that only gets 2s', () => {
    const row = mode('single-row');
    const line = (/** @type {(number | null)[]} */ values, /** @type {boolean} */ atEnd = false) => {
      const rest = Array(21 - values.length).fill(_);
      return atEnd ? [...rest, ...values] : [...values, ...rest];
    };
    expect(row.directions?.map(({ id }) => id)).toEqual(['left', 'right']);
    expect(swipeLine(row, rowCells(0, 21), [2, _, 2, 4], 'left')).toEqual({ line: line([4, 4]), gained: 4 });
    expect(swipeLine(row, rowCells(0, 21), [2, 2, 2], 'right')).toEqual({ line: line([2, 4], true), gained: 4 });
    for (const seed of SEEDS) expect(row.newGame(seed)).toMatchObject({ tiles: [{ value: 2 }, { value: 2 }] });
  });

  it('draws the single row as three lines that still slide as one', () => {
    const row = mode('single-row');
    const { width, height, cells } = row.view(row.newGame(1));
    expect([width, height]).toEqual([7, 3]);
    expect(cells.map(({ id, x, y }) => [id, x, y])).toEqual(rowCells(0, 21).map((id, index) => [id, (index % 7) + 0.5, Math.floor(index / 7) + 0.5]));
    // The last cell of a line and the first of the next are neighbours; cells under each other are not.
    expect(swipe(row, stateWith(row, { '6,0': 4, '7,0': 4 }), 'left')).toMatchObject({ tiles: { '0,0': 8 }, gained: 8 });
    const under = stateWith(row, Object.fromEntries(rowCells(0, 21).map((cell, index) => [cell, 2 ** ((index % 7) + 1)])), { over: true });
    expect(row.isState(under)).toBe(true);
  });
});

describe('hexagons', () => {
  it.each([
    ['hex-19', 'right', { '-2,0': 2, '0,0': 2, '1,0': 4 }, { '1,0': 4, '2,0': 4 }, 4],
    ['hex-19', 'up-right', { '-2,2': 2, '0,0': 2, '2,-2': 2 }, { '2,-2': 4, '1,-1': 2 }, 4],
    ['hex-19', 'down-right', { '1,-2': 4, '1,0': 4, '-1,0': 2 }, { '1,1': 8, '-1,2': 2 }, 8],
    ['hex-19-double', 'right', { '-1,0': 2, '0,0': 2 }, { '2,0': 4 }, 4],
    ['hex-ring-18', 'right', { '-2,0': 2, '1,0': 2 }, { '-1,0': 2, '2,0': 2 }, 0],
    ['hex-ring-18', 'right', { '-2,0': 2, '-1,0': 2, '1,0': 4 }, { '-1,0': 4, '2,0': 4 }, 4],
    ['hex-7', 'right', { '-1,0': 2, '0,0': 2, '1,0': 2 }, { '1,0': 4, '0,0': 2 }, 4],
    ['hex-7', 'left', { '0,1': 4 }, { '-1,1': 4 }, 0],
    ['hex-lopsided-12', 'right', { '-1,1': 2, '1,1': 2, '2,1': 4 }, { '1,1': 4, '2,1': 4 }, 4],
    ['hex-lopsided-12', 'left', { '-1,3': 2, '0,3': 2 }, { '-1,3': 4 }, 4],
    ['hex-triangle-15', 'left', { '1,0': 2, '4,0': 2, '1,1': 4 }, { '0,0': 4, '0,1': 4 }, 4],
    ['hex-triangle-15', 'up-right', { '0,4': 2, '2,2': 2, '0,0': 4 }, { '4,0': 4, '0,0': 4 }, 4],
    // Through a corner a tile passes between two cells into the one behind them.
    ['hex-twelve-ways', 'up', { '-1,2': 2, '0,0': 2 }, { '1,-2': 4 }, 4],
    ['hex-twelve-ways', 'right-down', { '-1,-1': 2, '0,0': 4 }, { '0,0': 2, '1,1': 4 }, 0],
  ])('%s: %s', (id, dir, before, after, gained) => {
    const result = swipe(mode(id), stateWith(mode(id), before), dir);
    expect(result && { tiles: result.tiles, gained: result.gained }).toEqual({ tiles: after, gained });
  });

  it.each([
    ['hex-37', 4, 'right', [2, 2, _, 4, _, _, 4], [_, _, _, _, _, 4, 8], 12],
    ['hex-37', 4, 'left', [2, 2, _, 4, _, _, 4], [4, 8, _, _, _, _, _], 12],
    ['hex-61', 5, 'left', [_, 2, _, 2, _, 2, _, 2, _], [4, 4, _, _, _, _, _, _, _], 8],
    ['hex-61', 5, 'right', [_, 2, _, 2, _, 2, _, 2, _], [_, _, _, _, _, _, _, 4, 4], 8],
    ['hex-19-ones', 3, 'right', [1, 1, _, 2, _], [_, _, _, 2, 2], 2],
    ['hex-19-ones', 3, 'left', [1, 1, 1, _, _], [2, 1, _, _, _], 2],
    ['hex-19-fibonacci', 3, 'right', [_, 1, 2, 3, _], [_, _, _, 1, 5], 5],
    ['hex-19-fibonacci', 3, 'left', [5, 5, _, 8, _], [5, 13, _, _, _], 13],
    ['hex-19-triples', 3, 'right', [1, 1, 1, _, 1], [_, _, _, 1, 3], 3],
    ['hex-19-triples', 3, 'left', [3, 3, _, _, 1], [3, 3, 1, _, _], 0],
    ['hex-triples-pairs', 3, 'left', [1, 1, 1, 3, 3], [3, 6, _, _, _], 9],
    ['hex-triples-pairs', 3, 'left', [_, 1, 1, 6, 6], [1, 1, 12, _, _], 12],
  ])('%s: a middle row on side %i swiped %s', (id, side, dir, line, after, gained) => {
    expect(swipeLine(mode(id), middle(side), line, dir)).toEqual({ line: after, gained });
  });

  it.each([
    ['hex-19', 19, 6],
    ['hex-ring-18', 18, 6],
    ['hex-7', 7, 6],
    ['hex-37', 37, 6],
    ['hex-61', 61, 6],
    ['hex-ring-30', 30, 6],
    ['hex-ring-42', 42, 6],
    ['hex-lopsided-12', 12, 6],
    ['hex-triangle-15', 15, 6],
    ['hex-triples-pairs', 19, 4],
    ['hex-twelve-ways', 19, 12],
  ])('%s has %i cells and %i directions', (id, cells, directions) => {
    const { view, newGame, directions: ways } = mode(id);
    expect(view(newGame(1)).cells.filter((cell) => cell.kind !== 'blocked')).toHaveLength(cells);
    expect(ways).toHaveLength(directions);
  });

  it('adds two tiles after a move, or one when only one cell is left', () => {
    const double = mode('hex-19-double');
    expect(swipe(double, stateWith(double, { '-1,0': 2, '0,0': 2 }), 'right')?.state.tiles).toHaveLength(3);
    // The middle row merges one pair, so the full board has one empty cell after the slide.
    const cells = hexagonCells(3).map(String);
    const full = { ...allDifferent(cells), '-2,0': 4096 * 2 ** 10, '-1,0': 4096 * 2 ** 10 };
    expect(swipe(double, stateWith(double, full), 'left')?.state.tiles).toHaveLength(19);
  });

  it('adds a second tile around the blocked centre three times out of four', () => {
    const ring = mode('hex-ring-18');
    const added = SEEDS.map((rng) => swipe(ring, stateWith(ring, { '-2,0': 2 }, { rng }), 'right')?.state.tiles.length === 3);
    expect(shareOf(added)).toBeGreaterThan(0.65);
    expect(shareOf(added)).toBeLessThan(0.85);
  });

  it.each([
    ['hex-ring-30', '-3,0', [1, 2]],
    ['hex-ring-42', '-4,0', [1, 2, 3]],
  ])('%s starts with three 2s and adds batches of one value', (id, cell, sizes) => {
    const ring = mode(id);
    const seen = new Set();
    const fours = [];
    for (const rng of SEEDS) {
      expect(/** @type {any} */ (ring.newGame(rng)).tiles.map((/** @type {any} */ tile) => tile.value)).toEqual([2, 2, 2]);
      const [, ...batch] = swipe(ring, stateWith(ring, { [cell]: 1024 }, { rng }), 'right')?.state.tiles ?? [];
      expect(new Set(batch.map((tile) => tile.value)).size).toBe(1);
      seen.add(batch.length);
      fours.push(batch[0].value === 4);
    }
    expect([...seen].sort()).toEqual(sizes);
    expect(shareOf(fours)).toBeGreaterThan(0.12);
    expect(shareOf(fours)).toBeLessThan(0.33);
  });

  it('never merges two 1s when three are needed', () => {
    const triples = mode('hex-triples-pairs');
    expect(swipeLine(triples, middle(3), [1, 1, _, _, _], 'left')).toBeNull();
    expect(triples.directions?.map(({ id }) => id)).toEqual(['left', 'right', 'up-right', 'down-left']);
  });
});

describe('several new tiles', () => {
  it('are fewer when the board is nearly full, and the rules say so', () => {
    for (const id of ['hex-19-double', 'hex-37', 'hex-61', 'hex-ring-30', 'hex-ring-42', 'triangle-25', 'cube-64']) {
      expect(mode(id).rules.join(' '), id).toContain('Khi không đủ ô trống thì chỉ thêm đủ số ô còn lại.');
    }
  });
});

describe('triangles', () => {
  const row = (/** @type {number} */ index) => Array.from({ length: 2 * index + 1 }, (_unused, place) => `${index},${place}`);

  it('slides along a row', () => {
    expect(swipeLine(mode('triangle-16'), row(2), [2, _, _, 2, _], 'right')).toEqual({ line: [_, _, _, _, 4], gained: 4 });
  });

  it('zigzags along the other two sides', () => {
    const triangle = mode('triangle-16');
    expect(swipe(triangle, stateWith(triangle, { '3,0': 2, '2,0': 2 }), 'up-right')).toMatchObject({ tiles: { '0,0': 4 }, gained: 4 });
    expect(swipe(triangle, stateWith(triangle, { '3,6': 4, '1,2': 2 }), 'up-left')).toMatchObject({
      tiles: { '0,0': 2, '1,1': 4 },
      gained: 0,
    });
  });

  it('starts the middle size with one tile pointing up and one pointing down', () => {
    for (const seed of SEEDS) {
      const { tiles } = /** @type {any} */ (mode('triangle-16').newGame(seed));
      expect(tiles.map((/** @type {any} */ tile) => Number(tile.cell.split(',')[1]) % 2)).toEqual([0, 1]);
    }
  });

  it('scores new tiles on the small and the large one', () => {
    expect(swipeLine(mode('triangle-9'), row(1), [2, 2, _], 'right')).toEqual({ line: [_, _, 4], gained: 4 + 2 });
    expect(swipeLine(mode('triangle-9'), row(2), [_, 4, _, 4, 2], 'left')).toEqual({ line: [8, 2, _, _, _], gained: 8 + 2 });
    expect(mode('triangle-9').newGame(3).score).toBe(4);
    const large = mode('triangle-25');
    const before = stateWith(large, { '4,0': 4, '4,2': 4, '4,8': 8 });
    const after = /** @type {any} */ (swipe(large, before, 'right'));
    expect(after.tiles).toEqual({ '4,7': 8, '4,8': 8 });
    expect(after.state.tiles).toHaveLength(4);
    expect(after.gained).toBe(8 + after.state.tiles.slice(2).reduce((/** @type {number} */ sum, /** @type {any} */ tile) => sum + tile.value, 0));
    expect(swipeLine(large, row(1), [8, 8, 4], 'left')?.line).toEqual([16, 4, _]);
  });
});

describe('boards in space', () => {
  it.each([
    ['cube-27', 'z-', { '0,0,0': 2, '0,0,2': 2, '1,1,2': 4 }, { '0,0,0': 4, '1,1,0': 4 }, 4],
    ['cube-27', 'right', { '0,2,1': 4, '1,2,1': 2 }, { '1,2,1': 4, '2,2,1': 2 }, 0],
    ['cube-27-zeros', 'left', { '0,0,0': 0, '1,0,0': 0, '2,0,0': 2 }, { '0,0,0': 0, '1,0,0': 2 }, 0],
    ['cube-64', 'up', { '1,0,2': 2, '1,1,2': 2, '1,2,2': 4, '1,3,2': 4 }, { '1,0,2': 4, '1,1,2': 8 }, 12],
    ['cube-64', 'down', { '1,0,2': 2, '1,2,2': 2 }, { '1,3,2': 4 }, 4],
    ['four-d-16', 'left', { '0,0,0,0': 2, '1,0,0,0': 2 }, { '0,0,0,0': 4 }, 4],
    ['four-d-16', 'w+', { '1,1,0,0': 4 }, { '1,1,0,1': 4 }, 0],
    ['five-d-32', 'v-', { '1,0,1,0,0': 8, '1,0,1,0,1': 8 }, { '1,0,1,0,0': 16 }, 16],
  ])('%s: %s', (id, dir, before, after, gained) => {
    const result = swipe(mode(id), stateWith(mode(id), before), dir);
    expect(result && { tiles: result.tiles, gained: result.gained }).toEqual({ tiles: after, gained });
  });

  it('does not merge a 0 with a number', () => {
    expect(swipeLine(mode('cube-27-zeros'), ['0,0,0', '1,0,0', '2,0,0'], [2, 0, 2], 'left')).toBeNull();
  });

  it.each([
    ['four-d-16', 4],
    ['five-d-32', 8],
  ])('%s names each of its %i panels differently', (id, count) => {
    const { panels = [], cells } = mode(id).view(mode(id).newGame(1));
    expect(new Set(panels.map(({ label }) => label)).size).toBe(count);
    expect(new Set(cells.map(({ label }) => label)).size).toBe(cells.length);
  });

  it('gives frames that face each other in the fifth dimension the same number', () => {
    const five = mode('five-d-32');
    const labels = new Map(five.view(five.newGame(1)).cells.map((cell) => [cell.id, cell.label]));
    for (const [id, label] of labels) {
      if (id.endsWith(',0')) expect(labels.get(id.replace(/0$/, '1'))).toBe(label?.replace('Trái', 'Phải'));
    }
  });

  it('is not lost while the fifth dimension still has a pair', () => {
    const five = mode('five-d-32');
    const cells = five.view(five.newGame(1)).cells.map((cell) => cell.id);
    const state = stateWith(five, { ...allDifferent(cells), '1,0,1,0,0': 2 ** 40, '1,0,1,0,1': 2 ** 40 });
    expect(five.actions(state)).toEqual(['v-', 'v+'].map((dir) => ({ type: 'dir', dir })));
  });

  it('lets two equal sparks vanish for twice their value', () => {
    const cube = mode('cube-27-sparks');
    const line = ['0,0,0', '1,0,0', '2,0,0'];
    const spark = { value: 2, spark: true };
    expect(swipeLine(cube, line, [spark, spark, 4], 'left')).toEqual({ line: [4, _, _], gained: 4 });
    expect(swipeLine(cube, line, [spark, 2, 2], 'left')).toEqual({ line: [2, 4, _], gained: 4 });
  });

  it('ends the spark game after 200 moves', () => {
    const cube = mode('cube-27-sparks');
    const result = swipe(cube, stateWith(cube, { '0,0,0': 2 }, { moves: 199 }), 'right');
    expect(result?.state).toMatchObject({ over: true, won: false, moves: 200 });
    expect(cube.isState(result?.state)).toBe(true);
  });
});

describe('the tumbling cube', () => {
  const cube = mode('cube-27-tumble');
  // Turns the coordinates of the rules, with y upwards, into cell ids.
  const at = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) => `${x},${2 - y},${z}`;
  const all = rectBoard(3, 9).open.map((cell) => cell.split(',').map(Number)).map(([x, rest]) => at(x, rest % 3, Math.floor(rest / 3)));

  it('turns, drops and merges', () => {
    const before = stateWith(cube, { [at(0, 0, 0)]: 2, [at(1, 0, 0)]: 2 });
    const result = /** @type {any} */ (cube.play(before, { type: 'dir', dir: 'right' }));
    const cells = (/** @type {number} */ frame) => result.frames[frame].tiles.map((/** @type {any} */ tile) => [tile.cell, tile.text]);
    expect(cells(0)).toEqual([[at(0, 2, 0), '2'], [at(0, 1, 0), '2']]);
    expect(cells(1)).toEqual([[at(0, 0, 0), '4']]);
    expect(result.state.score).toBeGreaterThanOrEqual(4);
  });

  it.each([
    ['right', [0, 0, 1], [0, 2, 1]],
    ['left', [0, 0, 1], [2, 0, 1]],
    ['back', [1, 2, 0], [1, 2, 2]],
    ['front', [1, 2, 2], [1, 2, 0]],
  ])('turns %s', (dir, [x, y, z], [nx, ny, nz]) => {
    const result = cube.play(stateWith(cube, { [at(x, y, z)]: 1024 }), { type: 'dir', dir });
    expect(result?.frames[0].tiles[0].cell).toBe(at(nx, ny, nz));
  });

  it('drops the new 2s to rest, also onto each other', () => {
    let hasMerged = false;
    for (const seed of SEEDS) {
      const { tiles, score } = /** @type {any} */ (cube.newGame(seed));
      if (tiles.length === 1) expect([tiles[0].value, score]).toEqual([4, 4]);
      else expect(tiles.map((/** @type {any} */ tile) => tile.value)).toEqual([2, 2]);
      expect(tiles.every((/** @type {any} */ tile) => tile.cell.split(',')[1] === '2')).toBe(true);
      hasMerged ||= tiles.length === 1;
    }
    expect(hasMerged).toBe(true);
  });

  it('is lost only when no neighbours are equal on any axis', () => {
    const different = allDifferent(all);
    const lost = stateWith(cube, different, { over: true });
    expect(cube.isState(lost)).toBe(true);
    expect(cube.isState({ ...lost, over: false })).toBe(false);
    const stacked = stateWith(cube, { ...different, [at(1, 0, 1)]: 2 ** 40, [at(1, 1, 1)]: 2 ** 40 });
    expect(cube.isState(stacked)).toBe(true);
    expect(cube.actions(stacked)).toHaveLength(4);
  });

  it('adds nothing after a turn that moves nothing', () => {
    // A full right side becomes a full bottom layer, so nothing falls.
    const side = allDifferent(all.filter((cell) => cell.startsWith('2')));
    const state = stateWith(cube, side);
    const next = /** @type {any} */ (cube.play(state, { type: 'dir', dir: 'right' })).state;
    expect(next).toMatchObject({ score: 0, moves: state.moves + 1, nextId: state.nextId, over: false });
    expect(next.tiles.every((/** @type {any} */ tile) => tile.cell.split(',')[1] === '2')).toBe(true);
  });
});

describe('other shapes', () => {
  it.each([
    ['round-24', 'left', { '2,0': 2, '3,0': 2 }, { '2,0': 4 }, 4],
    ['round-24', 'left', { '4,1': 4 }, { '1,1': 4 }, 0],
    ['diamond-13', 'left', { '3,1': 4 }, { '1,1': 4 }, 0],
    ['diamond-13', 'left', { '1,2': 2, '4,2': 2 }, { '0,2': 4 }, 4],
    ['checkerboard-13', 'down-right', { '0,0': 2, '2,2': 2, '3,3': 4, '0,2': 2 }, { '4,4': 4, '3,3': 4, '2,4': 2 }, 4],
    ['checkerboard-13', 'up-left', { '4,4': 2, '1,1': 2 }, { '0,0': 4 }, 4],
    ['center-block-24', 'left', { '1,2': 2, '3,2': 2, '4,2': 2 }, { '0,2': 2, '3,2': 4 }, 4],
    ['center-block-24', 'left', { '4,0': 4 }, { '0,0': 4 }, 0],
    ['torus-4x4', 'right', { '0,0': 2, '3,0': 2 }, { '0,0': 4 }, 4],
    ['torus-4x4', 'left', { '0,0': 2, '3,0': 2 }, { '1,0': 4 }, 4],
    ['torus-4x4', 'right', { '0,2': 2, '3,2': 4 }, { '2,2': 2, '1,2': 4 }, 0],
    ['torus-4x4', 'down', { '1,3': 8 }, { '1,2': 8 }, 0],
    ['torus-4x4', 'up', { '3,0': 8 }, { '3,1': 8 }, 0],
  ])('%s: %s', (id, dir, before, after, gained) => {
    const result = swipe(mode(id), stateWith(mode(id), before), dir);
    expect(result && { tiles: result.tiles, gained: result.gained }).toEqual({ tiles: after, gained });
  });

  it.each([
    ['round-24', [2, 4, 6, 6, 4, 2]],
    ['diamond-13', [1, 3, 5, 3, 1]],
    ['checkerboard-13', [3, 2, 3, 2, 3]],
  ])('%s has the right rows', (id, rows) => {
    const { cells } = mode(id).view(mode(id).newGame(1));
    expect(rows.map((_unused, y) => cells.filter((cell) => cell.y === y + 0.5).length)).toEqual(rows);
  });

  it('draws a wall exactly where the lines of the wrap-around board end', () => {
    const torus = mode('torus-4x4');
    const { walls = [], cells } = torus.view(torus.newGame(1));
    const at = new Map(cells.map((cell) => [`${cell.x} ${cell.y}`, cell.id]));
    expect(walls).toHaveLength(8);
    for (const { x1, y1, x2, y2 } of walls) {
      const [x, y] = [(x1 + x2) / 2, (y1 + y2) / 2];
      const isUpright = x1 === x2;
      const [before, after] = isUpright
        ? [at.get(`${x - 0.5} ${y}`), at.get(`${x + 0.5} ${y}`)]
        : [at.get(`${x} ${y - 0.5}`), at.get(`${x} ${y + 0.5}`)];
      // Tiles on both sides of the wall already lean on it, so pushing them against it changes nothing.
      const state = stateWith(torus, { [String(before)]: 2, [String(after)]: 2 });
      for (const [dir, cell] of isUpright ? [['right', before], ['left', after]] : [['down', before], ['up', after]]) {
        const alone = { ...state, tiles: state.tiles.filter((tile) => tile.cell === cell) };
        expect(swipe(torus, alone, String(dir)), `${dir} at ${cell}`).toBeNull();
      }
      // The other way round the ring they do meet.
      expect(swipe(torus, state, isUpright ? 'right' : 'down')?.gained).toBe(4);
    }
  });

  it('lets stones split a row', () => {
    const stones = mode('stones-6x6');
    const row = (/** @type {Record<string, number>} */ tiles, /** @type {string[]} */ blocked) =>
      swipe(stones, stateWith(stones, tiles, { stones: blocked }), 'left');
    expect(row({ '1,0': 2, '4,0': 4, '5,0': 4 }, ['2,0', '5,5'])).toMatchObject({ tiles: { '0,0': 2, '3,0': 8 }, gained: 8 });
    expect(row({ '0,0': 2, '2,0': 2 }, ['1,0', '5,5'])).toBeNull();
  });

  it('places two different stones that no tile ever covers', () => {
    const stones = mode('stones-6x6');
    for (const seed of SEEDS) {
      const state = /** @type {any} */ (stones.newGame(seed));
      expect(new Set([...state.stones, ...state.tiles.map((/** @type {any} */ tile) => tile.cell)]).size).toBe(4);
      expect(state.over).toBe(false);
    }
    const state = /** @type {any} */ (stones.newGame(1));
    expect(stones.isState({ ...state, stones: [state.stones[0], state.stones[0]] })).toBe(false);
    expect(stones.isState({ ...state, stones: ['0,6', '1,1'] })).toBe(false);
    expect(stones.isState({ ...state, stones: [state.tiles[0].cell, state.stones[1]] })).toBe(false);
  });
});

describe('the board that digs', () => {
  const tunnels = mode('tunnels');
  const START = ['0,0', '1,0', '0,1', '1,1'];

  it('digs a cell beyond the wall end', () => {
    const state = stateWith(tunnels, { '0,0': { value: 2, charge: 1 } }, { seen: [2], cells: START });
    const result = /** @type {any} */ (swipe(tunnels, state, 'left'));
    expect(result.tiles).toEqual({ '-1,0': 2 });
    expect(result.state.cells).toEqual(['-1,0', ...START]);
    expect(result.state.tiles[0]).toEqual({ key: 1, cell: '-1,0', value: 2 });
    expect(result.state.moves).toBe(state.moves + 1);
  });

  it('digs first and then merges, and a new number brings a charge', () => {
    const state = stateWith(tunnels, { '0,0': { value: 2, charge: 1 }, '1,0': 2 }, { seen: [2], cells: START });
    const result = /** @type {any} */ (swipe(tunnels, state, 'left'));
    expect([result.tiles, result.gained]).toEqual([{ '-1,0': 4 }, 4]);
    expect(result.state.tiles[0]).toEqual({ key: 1, cell: '-1,0', value: 4, charge: 1 });
    expect(result.state.seen).toEqual([2, 4]);
  });

  it('uses the leading tile even behind empty cells, one cell in a swipe', () => {
    const state = stateWith(tunnels, { '1,1': { value: 4, charge: 2 } }, { seen: [2, 4], cells: START });
    const result = /** @type {any} */ (swipe(tunnels, state, 'left'));
    expect(result.state.tiles[0]).toEqual({ key: 1, cell: '-1,1', value: 4, charge: 1 });
    expect(result.state.cells).toHaveLength(5);
  });

  it('keeps two runs apart even when a new cell joins them', () => {
    const cells = ['0,0', '2,0', '0,1', '1,1', '2,1'];
    const state = stateWith(tunnels, { '0,0': 2, '2,0': { value: 4, charge: 1 } }, { seen: [2, 4], cells });
    expect(swipe(tunnels, state, 'left')).toMatchObject({ tiles: { '0,0': 2, '1,0': 4 }, gained: 0 });
    const equal = stateWith(tunnels, { '0,0': 4, '2,0': { value: 4, charge: 1 } }, { seen: [2, 4], cells });
    expect(swipe(tunnels, equal, 'left')?.tiles).toEqual({ '0,0': 4, '1,0': 4 });
  });

  it.each([
    ['left', '0,0'],
    ['right', '4,0'],
  ])('handles the run nearest the wall first when swiped %s', (dir, first) => {
    const cells = ['0,0', '1,0', '3,0', '4,0', '0,1', '1,1'];
    const state = stateWith(tunnels, { '0,0': 2, '1,0': 2, '3,0': 2, '4,0': 2 }, { seen: [2], cells });
    const tiles = swipe(tunnels, state, dir)?.state.tiles ?? [];
    // Both runs make a 4, and only the first 4 of the game gets a charge.
    expect(tiles.filter((tile) => tile.value === 4 && tile.charge === 1).map((tile) => tile.cell)).toEqual([first]);
  });

  it('starts with one charged tile, and checks that charges and cells add up', () => {
    const state = /** @type {any} */ (tunnels.newGame(4));
    expect(state.tiles).toMatchObject([{ charge: 1 }]);
    expect(tunnels.isState(state)).toBe(true);
    expect(tunnels.isState({ ...state, cells: [...START, '2,1'] })).toBe(false);
    expect(tunnels.isState({ ...state, tiles: [{ ...state.tiles[0], charge: 2 }] })).toBe(false);
  });
});

describe('two boards with shared cells', () => {
  const one = mode('crossed-boards-1');
  const four = mode('crossed-boards-4');

  it('lets board A push into the shared cell to the right', () => {
    const result = swipe(one, stateWith(one, { '0,3': 2, '2,3': 2, '3,3': 2 }), 'right');
    expect(result).toMatchObject({ tiles: { '2,3': 2, '3,3': 4 }, gained: 4 });
  });

  it('lets board B push into the shared cell to the left while A packs beside it', () => {
    const result = swipe(one, stateWith(one, { '1,3': 2, '3,3': 4, '5,3': 4 }), 'left');
    expect(result).toMatchObject({ tiles: { '0,3': 2, '3,3': 8 }, gained: 8 });
  });

  it('gives a new tile only to the board whose own tiles moved', () => {
    for (const rng of SEEDS) {
      const { state } = /** @type {any} */ (swipe(one, stateWith(one, { '2,3': 2, '6,6': 8 }, { rng }), 'right'));
      expect(state.tiles).toHaveLength(3);
      const [x, y] = state.tiles[2].cell.split(',').map(Number);
      expect(x <= 3 && y <= 3).toBe(true);
    }
  });

  it.each([
    ['right', { '0,2': 2, '2,2': 2, '5,2': 8 }, { '3,2': 4, '5,2': 8 }, 4],
    ['left', { '3,2': 2, '4,2': 2, '1,2': 4 }, { '2,2': 4, '0,2': 4 }, 4],
    ['right', { '1,2': 4, '2,2': 2, '3,2': 2 }, { '3,2': 4, '2,2': 4 }, 4],
  ])('merges inside a shared region once when swiped %s', (dir, before, after, gained) => {
    expect(swipe(four, stateWith(four, before), dir)).toMatchObject({ tiles: after, gained });
  });

  it('counts a slide between shared cells as a move of both boards', () => {
    for (const rng of SEEDS.slice(0, 50)) {
      const tiles = swipe(four, stateWith(four, { '2,2': 2 }, { rng }), 'right')?.state.tiles ?? [];
      expect(tiles).toHaveLength(3);
      const isOn = (/** @type {number} */ from, /** @type {number} */ index) =>
        tiles[index].cell.split(',').every((value) => Number(value) >= from && Number(value) < from + 4);
      expect(isOn(0, 1) && isOn(2, 2)).toBe(true);
    }
  });

  it('is lost when one board is stuck', () => {
    const corner = allDifferent(rectBoard(4, 4).open);
    for (const crossed of [one, four]) {
      expect(crossed.isState(stateWith(crossed, corner, { over: true }))).toBe(true);
      expect(crossed.isState(stateWith(crossed, corner))).toBe(false);
    }
  });
});

describe('twin boards', () => {
  const twins = mode('twin-boards');
  const casual = mode('twin-boards-casual');
  const cellsOf = (/** @type {string} */ name) => rectBoard(4, 4).open.map((cell) => `${name}:${cell}`);
  const countOn = (/** @type {any} */ state, /** @type {string} */ name) =>
    state.tiles.filter((/** @type {any} */ tile) => tile.cell.startsWith(name)).length;

  it('gives a tile to the board that changed, and rarely to the other', () => {
    const before = { 'a:0,0': 2, 'a:1,0': 2, 'b:0,0': 4 };
    const extra = SEEDS.map((rng) => {
      const { state, gained } = /** @type {any} */ (swipe(twins, stateWith(twins, before, { rng }), 'left'));
      expect([gained, countOn(state, 'a')]).toEqual([4, 2]);
      return countOn(state, 'b') === 2;
    });
    expect(shareOf(extra)).toBeGreaterThan(0.08);
    expect(shareOf(extra)).toBeLessThan(0.22);
  });

  it('gives no tile to a casual board that did not change', () => {
    const before = { 'a:0,0': 2, 'a:1,0': 2, 'b:0,0': 4 };
    for (const rng of SEEDS) {
      const { state } = /** @type {any} */ (swipe(casual, stateWith(casual, before, { rng }), 'left'));
      expect([countOn(state, 'a'), countOn(state, 'b')]).toEqual([2, 1]);
    }
    expect(casual.rules.join(' ')).not.toContain('15%');
    expect(twins.rules.join(' ')).toContain('15%');
  });

  it('is lost with one stuck board, or with two by the casual rule', () => {
    const stuck = allDifferent(cellsOf('b'));
    // The casual rule rests a board with the goal tile, so this stuck board has none.
    const plain = Object.fromEntries(cellsOf('b').map((cell, index) => [cell, (index + Math.floor(index / 4)) % 2 === 0 ? 2 : 4]));
    expect(twins.isState(stateWith(twins, { ...stuck, 'a:0,0': 2 }, { over: true }))).toBe(true);
    expect(casual.isState(stateWith(casual, { ...plain, 'a:0,0': 2 }))).toBe(true);
    expect(casual.isState(stateWith(casual, { ...plain, ...Object.fromEntries(Object.entries(plain).map(([cell, value]) => [cell.replace('b', 'a'), value])) }, { over: true }))).toBe(true);
  });

  it('lets a casual board rest once it has made 2048', () => {
    const before = stateWith(casual, { 'a:0,0': 1024, 'a:1,0': 1024, 'b:3,0': 2 });
    const { state } = /** @type {any} */ (swipe(casual, before, 'left'));
    expect([state.won, state.over, countOn(state, 'a'), countOn(state, 'b')]).toEqual([true, false, 1, 2]);
    const next = /** @type {any} */ (casual.play(state, { type: 'dir', dir: 'right' })).state;
    expect(next.tiles[0]).toMatchObject({ cell: 'a:0,0', value: 2048 });
    expect(countOn(next, 'a')).toBe(1);
    expect(casual.view(state).tiles[0].tone).toBe('stone');
  });

  it('ends a casual game when both boards rest', () => {
    const before = stateWith(casual, { 'a:0,0': 2048, 'b:0,0': 1024, 'b:1,0': 1024 }, { won: true });
    expect(swipe(casual, before, 'left')?.state).toMatchObject({ won: true, over: true });
  });

  it('knows the neighbours of a corner', () => {
    expect(neighbours(rectBoard(4, 4)).get('0,0')).toEqual(['1,0', '0,1']);
  });
});
