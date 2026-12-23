import { describe, expect, it } from 'vitest';
import { cardColumns, dropNeighbours, dropPairs, shortColumns } from './columns.js';

/** @typedef {import('../contract.js').Mode} Mode */

/**
 * Makes a game with chosen columns.
 * @param {Mode} mode Mode.
 * @param {number[][]} columns Values of each column in the order in which it fills.
 * @param {Record<string, any>} [fields] Fields to replace.
 * @returns {any} The state.
 */
function withColumns(mode, columns, fields = {}) {
  const { height, cells } = mode.view(mode.newGame(1));
  const isDrop = cells.length !== 4 * height;
  const tiles = columns.flatMap((column, x) =>
    column.map((value, index) => ({ cell: `${x},${isDrop ? height - 1 - index : index}`, value })),
  );
  const state = { ...mode.newGame(1), tiles: tiles.map((tile, index) => ({ key: index + 1, ...tile })), nextId: tiles.length + 1 };
  return { ...state, ...fields };
}

/** @type {(state: any, width?: number) => number[][]} Columns of a state, each in the order in which it fills. */
function columnsOf(state, width = 5) {
  const isDrop = width === 5;
  return Array.from({ length: width }, (_, x) =>
    state.tiles
      .filter((/** @type {any} */ { cell }) => cell.startsWith(`${x},`))
      .sort((/** @type {any} */ a, /** @type {any} */ b) => (Number(a.cell.slice(2)) - Number(b.cell.slice(2))) * (isDrop ? -1 : 1))
      .map((/** @type {any} */ { value }) => value),
  );
}

/** @type {(mode: Mode, state: any, column: number) => any} State after playing a column. */
const play = (mode, state, column) => mode.play(state, { type: 'column', column })?.state;

describe('drop-pairs', () => {
  it('multiplies the points of later waves', () => {
    const state = withColumns(dropPairs, [[4, 2]], { queue: [2, 2, 2, 2] });
    const next = play(dropPairs, state, 0);
    expect(columnsOf(next)[0]).toEqual([8]);
    expect(next.score).toBe(4 + 8 * 2);
  });

  it('puts the result of a level pair in the left cell', () => {
    const next = play(dropPairs, withColumns(dropPairs, [[8]], { queue: [8, 2, 2, 2] }), 1);
    expect(columnsOf(next)).toEqual([[16], [], [], [], []]);
    expect(next.score).toBe(16);
  });

  it('prefers the block below and uses each block once in a wave', () => {
    // The dropped 4 meets one below and one to its right; the right one is left over.
    const next = play(dropPairs, withColumns(dropPairs, [[4], [2, 4]], { queue: [4, 2, 2, 2] }), 0);
    expect(columnsOf(next).slice(0, 2)).toEqual([[8], [2, 4]]);
    expect(next.score).toBe(8);
  });

  it('holds a block once per drop', () => {
    const state = withColumns(dropPairs, [], { queue: [2, 4, 2, 2] });
    const hold = /** @type {const} */ ({ type: 'tool', tool: 'hold' });
    const held = /** @type {any} */ (dropPairs.play(state, hold)).state;
    expect(held).toMatchObject({ held: 2, mayHold: false });
    expect(held.queue.slice(0, 3)).toEqual([4, 2, 2]);
    expect(dropPairs.play(held, hold)).toBeNull();
    const dropped = play(dropPairs, held, 0);
    const swapped = /** @type {any} */ (dropPairs.play({ ...dropped, queue: [8, 2, 4, 2] }, hold)).state;
    expect(swapped).toMatchObject({ held: 8, queue: [2, 2, 4, 2] });
  });

  it('offers 8 only from 4500 points', () => {
    const drawn = (/** @type {number} */ score) =>
      new Set(
        Array.from({ length: 400 }, (_, rng) => play(dropPairs, withColumns(dropPairs, [], { score, rng: rng * 7919 }), 0).queue[3]),
      );
    expect(drawn(4499)).toEqual(new Set([2, 4]));
    expect(drawn(4500)).toEqual(new Set([2, 4, 8]));
  });

  it('drops the block into the middle column when its time is over', () => {
    const tick = (/** @type {any} */ state) => /** @type {any} */ (dropPairs.play(state, { type: 'tick' })).state;
    let state = withColumns(dropPairs, [[], [], [4]], { queue: [4, 2, 2, 2] });
    const start = state.left;
    expect((start * Number(dropPairs.clock)) / 1000).toBe(7.2);
    for (let passed = 1; passed < start; passed += 1) state = tick(state);
    expect(state).toMatchObject({ left: 1, moves: 0, score: 0 });
    state = tick(state);
    expect(columnsOf(state)).toEqual([[], [], [8], [], []]);
    expect(state).toMatchObject({ left: start, moves: 1, score: 8 });
  });

  it('gives less time with more points, and the whole time again after a drop or a hold', () => {
    const seconds = (/** @type {number} */ score) =>
      (play(dropPairs, withColumns(dropPairs, [], { score, left: 1 }), 0).left * Number(dropPairs.clock)) / 1000;
    expect([0, 1499, 1500, 14999, 15000, 90000].map(seconds)).toEqual([7.2, 7.2, 6.6, 1.8, 1.2, 1.2]);
    const held = dropPairs.play(withColumns(dropPairs, [], { left: 1 }), { type: 'tool', tool: 'hold' });
    expect(held?.state).toMatchObject({ left: 24 });
  });

  it('ends by itself when nobody plays', () => {
    let state = /** @type {any} */ (dropPairs.newGame(1));
    let ticks = 0;
    for (; !state.over && ticks < 5000; ticks += 1) state = /** @type {any} */ (dropPairs.play(state, { type: 'tick' })).state;
    expect(state.over).toBe(true);
    expect(dropPairs.play(state, { type: 'tick' })).toBeNull();
  });

  it('refuses a full column and ends when the middle one is full', () => {
    const tall = [2, 4, 8, 16, 32, 64, 128, 256, 512];
    const state = withColumns(dropPairs, [[...tall, 1024], [], tall], { queue: [2, 4, 4, 4] });
    expect(dropPairs.play(state, { type: 'column', column: 0 })).toBeNull();
    expect(play(dropPairs, state, 1).over).toBe(false);
    expect(play(dropPairs, state, 2).over).toBe(true);
  });

  it('refuses saved games with blocks in the air', () => {
    const state = withColumns(dropPairs, [[4, 2]]);
    expect(dropPairs.isState(state)).toBe(true);
    expect(dropPairs.isState({ ...state, tiles: state.tiles.slice(1) })).toBe(false);
  });
});

describe('drop-neighbours', () => {
  it('takes in equal blocks on both sides at once', () => {
    const state = withColumns(dropNeighbours, [[16, 4], [2], [8, 4]], { queue: [4, 2] });
    const next = play(dropNeighbours, state, 1);
    expect(columnsOf(next)).toEqual([[16], [2, 16], [8], [], []]);
    expect(next.score).toBe(16);
  });

  it('takes in the block below', () => {
    const next = play(dropNeighbours, withColumns(dropNeighbours, [[4]], { queue: [4, 2] }), 0);
    expect(columnsOf(next)[0]).toEqual([8]);
    expect(next.score).toBe(8);
  });

  it('goes on with blocks that fell', () => {
    // The 2s merge into 4 on the floor; the 8 above the right one falls beside the other 8.
    const state = withColumns(dropNeighbours, [[8], [], [2, 8]], { queue: [2, 2] });
    const next = play(dropNeighbours, state, 1);
    expect(columnsOf(next)).toEqual([[8], [4], [8], [], []]);
    const chained = play(dropNeighbours, withColumns(dropNeighbours, [[4], [], [2, 32]], { queue: [2, 2] }), 1);
    expect(columnsOf(chained)).toEqual([[], [8], [32], [], []]);
    expect(chained.score).toBe(4 + 8);
  });

  it('widens the range of new blocks with the largest one', () => {
    const drawn = (/** @type {number} */ largest) =>
      Math.max(
        ...Array.from({ length: 300 }, (_, rng) =>
          play(dropNeighbours, withColumns(dropNeighbours, [[largest]], { rng: rng * 7919, queue: [2, 2] }), 4).queue[1],
        ),
      );
    expect([64, 128, 256, 512, 2048].map(drawn)).toEqual([8, 16, 16, 32, 64]);
  });

  it('starts with 2 and ends with a block in the top row', () => {
    expect(/** @type {any} */ (dropNeighbours.newGame(3)).queue[0]).toBe(2);
    const state = withColumns(dropNeighbours, [[2, 4, 8, 16, 32]], { queue: [2, 2] });
    expect(play(dropNeighbours, state, 0).over).toBe(true);
    expect(play(dropNeighbours, { ...state, queue: [32, 2] }, 0).over).toBe(false);
  });
});

describe('card-columns', () => {
  it('scores a run of merges more and more', () => {
    const next = play(cardColumns, withColumns(cardColumns, [[16, 8, 4]], { queue: [4, 2] }), 0);
    expect(columnsOf(next, 4)[0]).toEqual([32]);
    expect(next.score).toBe(8 + 16 * 2 + 32 * 3);
  });

  it('lets a full column take only its last number', () => {
    const full = [4, 2, 4, 2, 4, 2, 4, 32];
    const state = withColumns(cardColumns, [full], { queue: [32, 2] });
    expect(columnsOf(play(cardColumns, state, 0), 4)[0]).toEqual([...full.slice(0, -1), 64]);
    expect(cardColumns.play({ ...state, queue: [2, 2] }, { type: 'column', column: 0 })).toBeNull();
  });

  it('clears the column of a 2048 and raises the factor', () => {
    const state = withColumns(cardColumns, [[4, 1024, 512, 256, 128, 64], [8]], { queue: [64, 2], discards: 0, factor: 2 });
    const next = play(cardColumns, state, 0);
    expect(columnsOf(next, 4)).toEqual([[], [8], [], []]);
    expect(next).toMatchObject({ factor: 3, discards: 2, score: 2 * (128 + 256 * 2 + 512 * 3 + 1024 * 4 + 2048 * 5) });
  });

  it('is lost only when no discard is left', () => {
    const columns = [2, 4, 8, 16].map((last) => [2, 4, 2, 4, 2, 4, 128, last]);
    const state = withColumns(cardColumns, columns, { queue: [64, 32], discards: 2 });
    const discard = /** @type {const} */ ({ type: 'tool', tool: 'discard' });
    expect(cardColumns.actions(state)).toEqual([{ ...discard, cells: [] }]);
    const once = /** @type {any} */ (cardColumns.play(state, discard)).state;
    expect(once).toMatchObject({ discards: 1, over: false });
    const twice = /** @type {any} */ (cardColumns.play({ ...once, queue: [32, 64] }, discard)).state;
    expect(twice).toMatchObject({ discards: 0, over: true });
  });
});

describe('short-columns', () => {
  it('scores half of each new card', () => {
    const next = play(shortColumns, withColumns(shortColumns, [[8, 4]], { queue: [4, 2] }), 0);
    expect(columnsOf(next, 4)[0]).toEqual([16]);
    expect(next.score).toBe(4 + 8);
  });

  it('takes a 2048 off the table and leaves the rest', () => {
    const full = withColumns(shortColumns, [[1024, 512, 256, 128, 64]], { queue: [64, 2] });
    const cleared = play(shortColumns, full, 0);
    expect(columnsOf(cleared, 4)[0]).toEqual([]);
    expect(cleared.score).toBe(4032);
    const state = withColumns(shortColumns, [[8, 1024, 512, 256, 128]], { queue: [128, 2] });
    expect(columnsOf(play(shortColumns, state, 0), 4)[0]).toEqual([8]);
  });

  it('is lost when no column takes the card', () => {
    const columns = [2, 4, 8, 16].map((last) => [2, 4, 2, 128, last]);
    const state = withColumns(shortColumns, columns, { queue: [16, 64] });
    const next = play(shortColumns, state, 3);
    expect(columnsOf(next, 4)[3]).toEqual([2, 4, 2, 128, 32]);
    expect(next.over).toBe(true);
  });
});
