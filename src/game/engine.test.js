import { describe, expect, it } from 'vitest';
import {
  COLS,
  ROWS,
  canShoot,
  floorOf,
  isGameState,
  maxValue,
  newGame,
  restoreGame,
  shoot,
  spawnPool,
} from './engine.js';

/** Values of new blocks until 2048 is made. */
const START_POOL = [2, 4, 8, 16, 32];

/** @typedef {import('./engine.js').GameState} GameState */
/** @typedef {import('./engine.js').Block} Block */

/**
 * Builds a state from plain numbers. `over` is false unless given, so that tests of the game-over
 * rule read it from the engine's own result.
 * @param {Record<number, number[]>} board Blocks per lane, lanes numbered from 1, top row first.
 * @param {number} current Value to shoot.
 * @param {Partial<GameState> & { nextValue?: number }} [extra] Other fields.
 * @returns {GameState} State to play.
 */
function stateOf(board, current, { nextValue = 2, ...extra } = {}) {
  let id = 0;
  const lanes = Array.from({ length: COLS }, (_, lane) =>
    (board[lane + 1] ?? []).map((value) => ({ id: (id += 1), value })),
  );
  return {
    lanes,
    current: { id: id + 1, value: current },
    next: { id: id + 2, value: nextValue },
    best: Math.max(0, ...Object.values(board).flat()),
    score: 0,
    rng: 1,
    nextId: id + 3,
    over: false,
    ...extra,
  };
}

/**
 * Reads the values of a board.
 * @param {Block[][]} lanes Board.
 * @returns {number[][]} Values per lane.
 */
const valuesOf = (lanes) => lanes.map((lane) => lane.map((block) => block.value));

/**
 * Fills in the lanes a test does not mention.
 * @param {Record<number, number[]>} board Blocks per lane, lanes numbered from 1.
 * @returns {number[][]} Values of all lanes.
 */
const fullBoard = (board) => Array.from({ length: COLS }, (_, lane) => board[lane + 1] ?? []);

/**
 * Shoots and fails the test when the shot is refused.
 * @param {GameState} state Game before the shot.
 * @param {number} lane Lane index from 0.
 * @returns {NonNullable<ReturnType<typeof shoot>>} Result of the shot.
 */
function mustShoot(state, lane) {
  const result = shoot(state, lane);
  if (!result) throw new Error(`shot into lane ${lane} was refused`);
  return result;
}

/**
 * Lists the merged values in the order they were made.
 * @param {import('./engine.js').Step[]} steps Steps of one shot.
 * @returns {number[]} Merge values.
 */
const mergesOf = (steps) => steps.flatMap((step) => (step.type === 'merge' ? [step.value] : []));

/**
 * Lists the smallest blocks in play that the steps announce.
 * @param {import('./engine.js').Step[]} steps Steps of one shot.
 * @returns {number[]} Values, in order.
 */
const floorsOf = (steps) => steps.flatMap((step) => (step.type === 'retire' ? [step.floor] : []));

/**
 * Freezes a value and everything inside it.
 * @template T
 * @param {T} value Any plain data.
 * @returns {T} The same value.
 */
function deepFreeze(value) {
  if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

/**
 * Makes a small random source that is unrelated to the engine's generator.
 * @param {number} seed Positive integer.
 * @returns {(limit: number) => number} Function drawing an integer from 0 to limit - 1.
 */
function picker(seed) {
  let state = seed;
  return (limit) => {
    state = (state * 48271) % 2147483647;
    return state % limit;
  };
}

/**
 * Gives the smallest block in play, written as the milestones a player sees.
 * @param {number[][]} lanes Values per lane.
 * @returns {number} Its value.
 */
function referenceFloor(lanes) {
  let floor = 2;
  for (let goal = 2048; floor < 1024 && lanes.flat().some((value) => value >= goal); goal *= 2) floor *= 2;
  return floor;
}

/**
 * Resolves a shot on a 5 x 8 grid of numbers, written from the rules and sharing no code with the
 * engine. Zero is an empty cell and the eighth row is the temporary one.
 * @param {number[][]} lanes Values per lane.
 * @param {number} lane Lane index.
 * @param {number} value Value shot.
 * @returns {{ lanes: number[][], merges: number[], floors: number[] }} Settled board, merge values in
 * order, and every new smallest block in play.
 */
function referenceShot(lanes, lane, value) {
  const height = ROWS + 1;
  const grid = lanes.map((blocks) => [...blocks, ...Array(height - blocks.length).fill(0)]);
  const flood = (/** @type {number} */ x, /** @type {number} */ y) => {
    const seen = new Set();
    const visit = (/** @type {number} */ cx, /** @type {number} */ cy) => {
      const key = cx * height + cy;
      if (cx < 0 || cx >= COLS || cy < 0 || cy >= height) return;
      if (grid[cx][cy] !== grid[x][y] || seen.has(key)) return;
      seen.add(key);
      visit(cx, cy - 1);
      visit(cx, cy + 1);
      visit(cx - 1, cy);
      visit(cx + 1, cy);
    };
    visit(x, y);
    return seen;
  };
  let x = lane;
  let y = lanes[lane].length;
  grid[x][y] = value;
  const slideUp = () => {
    for (const column of grid) {
      const kept = column.filter(Boolean);
      column.splice(0, height, ...kept, ...Array(height - kept.length).fill(0));
    }
  };
  /** @type {number[]} */
  const merges = [];
  /** @type {number[]} */
  const floors = [];
  let floor = referenceFloor(lanes);
  let scanOnly = false;
  for (;;) {
    let group = scanOnly ? new Set([0]) : flood(x, y);
    if (group.size === 1 && merges.length > 0) {
      for (let cell = 0; cell < height * COLS && group.size === 1; cell += 1) {
        const [row, column] = [Math.floor(cell / COLS), cell % COLS];
        if (grid[column][row] === 0) continue;
        const found = flood(column, row);
        if (found.size > 1) [group, x, y] = [found, column, row];
      }
    }
    if (group.size === 1) {
      const raised = referenceFloor(grid);
      if (raised === floor) break;
      floor = raised;
      floors.push(floor);
      for (const column of grid) column.forEach((block, row) => (column[row] = block < floor ? 0 : block));
      slideUp();
      scanOnly = true;
      continue;
    }
    scanOnly = false;
    const merged = grid[x][y] * 2 ** (group.size - 1);
    for (const key of group) grid[Math.floor(key / height)][key % height] = 0;
    grid[x][y] = merged;
    merges.push(merged);
    y = grid[x].slice(0, y).filter(Boolean).length;
    slideUp();
  }
  return { lanes: grid.map((column) => column.filter(Boolean)), merges, floors };
}

/**
 * Asserts that no lane is too long and no two equal blocks touch.
 * @param {number[][]} lanes Values per lane.
 */
function expectSettled(lanes) {
  expect(lanes).toHaveLength(COLS);
  lanes.forEach((lane, x) => {
    expect(lane.length).toBeLessThanOrEqual(ROWS);
    lane.forEach((value, y) => {
      expect(value).toBeGreaterThanOrEqual(2);
      expect(Number.isInteger(Math.log2(value))).toBe(true);
      expect(value).not.toBe(lane[y + 1]);
      expect(value).not.toBe(lanes[x + 1]?.[y]);
    });
  });
}

/**
 * Asserts that the steps start with the landing, that each merge follows from the snapshot before
 * it, and that they add up to the returned state.
 * @param {GameState} before Game before the shot.
 * @param {number} lane Lane index.
 * @param {NonNullable<ReturnType<typeof shoot>>} result Result of the shot.
 */
function expectConsistentSteps(before, lane, { state, steps }) {
  const [land, ...others] = steps;
  expect(land).toEqual({
    type: 'land',
    id: before.current.id,
    cell: { lane, row: before.lanes[lane].length },
    lanes: before.lanes.map((blocks, index) => (index === lane ? [...blocks, before.current] : blocks)),
  });
  let previous = land.lanes;
  let gained = 0;
  for (const step of others) {
    if (step.type === 'land') throw new Error('only the first step may be a landing');
    if (step.type === 'retire') {
      const small = previous.flatMap((blocks, x) =>
        blocks.flatMap(({ id, value }, row) => (value < step.floor ? [{ id, cell: { lane: x, row } }] : [])),
      );
      expect(step.removed).toEqual(small);
      expect(step.lanes).toEqual(previous.map((blocks) => blocks.filter(({ value }) => value >= step.floor)));
      previous = step.lanes;
      continue;
    }
    const kept = previous[step.cell.lane][step.cell.row];
    expect(kept.id).toBe(step.id);
    expect(step.absorbed.length).toBeGreaterThan(0);
    for (const { id, cell } of step.absorbed) {
      expect(previous[cell.lane][cell.row]).toEqual({ id, value: kept.value });
    }
    expect(step.value).toBe(kept.value * 2 ** step.absorbed.length);
    const gone = step.absorbed.map(({ id }) => id);
    expect(new Set([...gone, step.id]).size).toBe(gone.length + 1);
    expect(step.lanes).toEqual(
      previous.map((blocks) =>
        blocks
          .filter(({ id }) => !gone.includes(id))
          .map((block) => (block.id === step.id ? { id: block.id, value: step.value } : block)),
      ),
    );
    previous = step.lanes;
    gained += step.value;
  }
  expect(state.lanes).toEqual(previous);
  expect(state.score).toBe(before.score + gained);
}

// Every lane is full and each spawn value matches exactly one lowest block.
const FULL = {
  1: [2, 4, 8, 16, 32, 64, 2],
  2: [4, 8, 16, 32, 64, 2, 4],
  3: [8, 16, 32, 64, 2, 4, 8],
  4: [16, 32, 64, 2, 4, 8, 16],
  5: [32, 64, 2, 4, 8, 16, 32],
};
const LANE_OF_SEVEN = [2, 4, 8, 16, 32, 64, 2];

describe('board', () => {
  it('has five lanes of seven rows', () => {
    expect([COLS, ROWS]).toEqual([5, 7]);
  });

  it('starts empty, with two blocks drawn and no score', () => {
    const game = newGame(1);
    expect(game.lanes).toEqual([[], [], [], [], []]);
    expect(game.score).toBe(0);
    expect(game.over).toBe(false);
    expect(game.current.id).not.toBe(game.next.id);
    expect(isGameState(game)).toBe(true);
  });
});

describe('worked shots', () => {
  /** @type {{ name: string, before: Record<number, number[]>, value: number, lane?: number, after: Record<number, number[]>, merges: number[] }[]} */
  const cases = [
    { name: 'lands at the top of an empty lane', before: {}, value: 8, after: { 3: [8] }, merges: [] },
    { name: 'ignores diagonals', before: { 2: [4], 3: [8] }, value: 4, after: { 2: [4], 3: [8, 4] }, merges: [] },
    { name: 'doubles with the block above', before: { 3: [16, 4] }, value: 4, after: { 3: [16, 8] }, merges: [8] },
    {
      name: 'doubles sideways and lifts the neighbour lane',
      before: { 2: [4, 32] },
      value: 4,
      after: { 2: [32], 3: [8] },
      merges: [8],
    },
    {
      name: 'quadruples between two side neighbours',
      before: { 2: [16, 2, 128], 3: [64], 4: [32, 2] },
      value: 2,
      after: { 2: [16, 128], 3: [64, 8], 4: [32] },
      merges: [8],
    },
    {
      name: 'quadruples with above and one side, then chains',
      before: { 2: [16, 4], 3: [4] },
      value: 4,
      after: { 3: [32] },
      merges: [16, 32],
    },
    {
      name: 'multiplies by eight with three neighbours',
      before: { 2: [16, 4], 3: [4], 4: [64, 4, 2] },
      value: 4,
      after: { 2: [16], 3: [32], 4: [64, 2] },
      merges: [32],
    },
    {
      name: 'chains up one lane',
      before: { 3: [32, 16, 8, 4] },
      value: 4,
      after: { 3: [64] },
      merges: [8, 16, 32, 64],
    },
    {
      name: 'merges remote blocks that slid together',
      before: { 1: [16, 64], 2: [4, 16] },
      value: 4,
      after: { 1: [32, 64], 3: [8] },
      merges: [8, 32],
    },
    {
      name: 'merges a whole connected group in a chain',
      before: { 1: [8, 64], 2: [4, 8] },
      value: 4,
      after: { 1: [64], 3: [32] },
      merges: [8, 32],
    },
    {
      name: 'accepts a matching shot into a full lane',
      before: { 3: LANE_OF_SEVEN },
      value: 2,
      after: { 3: [2, 4, 8, 16, 32, 64, 4] },
      merges: [4],
    },
    {
      name: 'chains from a full lane and opens it again',
      before: { 3: [2, 64, 2, 16, 8, 4, 2] },
      value: 2,
      after: { 3: [2, 64, 2, 32] },
      merges: [4, 8, 16, 32],
    },
    {
      name: 'does not merge with a block it flies past',
      before: { 2: [64, 8], 3: [32, 16, 2] },
      value: 8,
      after: { 2: [64, 8], 3: [32, 16, 2, 8] },
      merges: [],
    },
    {
      name: 'does not wrap from the last lane to the first',
      before: { 1: [4] },
      value: 4,
      lane: 5,
      after: { 1: [4], 5: [4] },
      merges: [],
    },
    {
      name: 'has no cap on the size of a chain group',
      before: { 1: [16], 2: [4, 16], 4: [4, 16], 5: [16] },
      value: 4,
      after: { 3: [256] },
      merges: [16, 256],
    },
    {
      name: 'merges the active block before remote ones',
      before: { 1: [32], 2: [4, 32], 4: [4, 16] },
      value: 4,
      after: { 3: [128] },
      merges: [16, 32, 128],
    },
    {
      name: 'scans the lanes of a row from the left',
      before: { 1: [32], 2: [4, 32], 4: [4, 64], 5: [64] },
      value: 4,
      after: { 1: [64], 3: [16], 4: [128] },
      merges: [16, 64, 128],
    },
    {
      name: 'scans upper rows before lower ones',
      before: { 1: [2, 32], 2: [4, 8, 32], 4: [4, 64], 5: [64] },
      value: 4,
      after: { 1: [2, 64], 2: [8], 3: [16], 4: [128] },
      merges: [16, 128, 64],
    },
    {
      name: 'goes on past 2048',
      before: { 3: [2048, 1024, 512, 256, 128, 64, 32] },
      value: 32,
      after: { 3: [4096] },
      merges: [64, 128, 256, 512, 1024, 2048, 4096],
    },
  ];

  it.each(cases)('$name', ({ before, value, lane = 3, after, merges }) => {
    const state = stateOf(before, value, { score: 100 });
    const result = mustShoot(state, lane - 1);
    expect(valuesOf(result.state.lanes)).toEqual(fullBoard(after));
    expect(mergesOf(result.steps)).toEqual(merges);
    expect(result.state.score).toBe(100 + merges.reduce((sum, merge) => sum + merge, 0));
    expect(result.state.over).toBe(false);
    expectConsistentSteps(state, lane - 1, result);
  });
});

describe('small blocks', () => {
  it.each([
    [0, 2],
    [1024, 2],
    [2048, 4],
    [4096, 8],
    [262144, 512],
    [524288, 1024],
    [2 ** 20, 1024],
    [2 ** 40, 1024],
  ])('with a largest block of %i, the smallest in play is %i', (best, floor) => {
    expect(floorOf(best)).toBe(floor);
    expect(spawnPool(best)).toEqual([floor, floor * 2, floor * 4, floor * 8, floor * 16]);
  });

  // A 32 shot under this lane runs all the way up it and makes 2048.
  const STACK = [1024, 512, 256, 128, 64, 32];
  const CHAIN = [64, 128, 256, 512, 1024, 2048];

  /** @type {{ name: string, before: Record<number, number[]>, after: Record<number, number[]>, merges: number[], floors: number[] }[]} */
  const cases = [
    {
      name: 'leave when 2048 is made, and the lanes they leave merge on',
      before: { 1: [16], 2: [2, 16], 3: STACK },
      after: { 1: [32], 3: [2048] },
      merges: [...CHAIN, 32],
      floors: [4],
    },
    {
      name: 'leave again when that makes the next milestone',
      before: { 1: [4, 16], 2: [8, 512], 3: STACK.slice(1), 4: [2, 1024], 5: [1024] },
      after: { 1: [16], 2: [8], 4: [4096] },
      merges: [64, 128, 256, 512, 2048, 2048, 4096],
      floors: [4, 8],
    },
    {
      name: 'leave together when one merge passes two milestones',
      before: { 1: [2, 4, 8], 2: [1024], 3: STACK.slice(1), 4: [1024] },
      after: { 1: [8], 3: [4096] },
      merges: [64, 128, 256, 512, 1024, 4096],
      floors: [8],
    },
    {
      name: 'stay below 2048',
      before: { 1: [2, 4], 3: STACK.slice(1) },
      after: { 1: [2, 4], 3: [1024] },
      merges: [64, 128, 256, 512, 1024],
      floors: [],
    },
  ];

  it.each(cases)('$name', ({ before, after, merges, floors }) => {
    const state = stateOf(before, 32);
    const result = mustShoot(state, 2);
    expect(valuesOf(result.state.lanes)).toEqual(fullBoard(after));
    expect(mergesOf(result.steps)).toEqual(merges);
    expect(floorsOf(result.steps)).toEqual(floors);
    // The blocks that leave score nothing.
    expect(result.state.score).toBe(merges.reduce((sum, merge) => sum + merge, 0));
    expect(result.state.best).toBe(maxValue(result.state.lanes));
    expectConsistentSteps(state, 2, result);
    expect(isGameState(result.state)).toBe(true);
  });

  it('are raised in the launcher and not drawn any more', () => {
    for (let rng = 0; rng < 50; rng += 1) {
      for (const [nextValue, current] of [[2, 4], [4, 4], [32, 32]]) {
        const before = stateOf({ 3: STACK }, 32, { nextValue, rng });
        const { state } = mustShoot(before, 2);
        expect(state.current).toEqual({ id: before.next.id, value: current });
        expect([4, 8, 16, 32, 64]).toContain(state.next.value);
      }
    }
  });

  it('stop leaving at 1024', () => {
    const stack = [2 ** 19, 2 ** 18, 2 ** 17, 2 ** 16, 2 ** 15, 2 ** 14];
    const { state, steps } = mustShoot(stateOf({ 1: [1024], 3: stack }, 2 ** 14), 2);
    expect(state.best).toBe(2 ** 20);
    expect(floorsOf(steps)).toEqual([]);
    expect(valuesOf(state.lanes)).toEqual(fullBoard({ 1: [1024], 3: [2 ** 20] }));
  });
});

describe('legal lanes', () => {
  it('refuses a different block in a full lane and changes nothing', () => {
    const state = stateOf({ 3: LANE_OF_SEVEN }, 4);
    const copy = structuredClone(state);
    expect(canShoot(state.lanes, 2, 4)).toBe(false);
    expect(shoot(state, 2)).toBeNull();
    expect(state).toEqual(copy);
    expect(shoot(state, 1)).not.toBeNull();
  });

  it('compares a shot with the lowest block of a full lane only', () => {
    const { lanes } = stateOf({ 3: LANE_OF_SEVEN }, 2);
    expect([2, 4, 8, 16, 32].filter((value) => canShoot(lanes, 2, value))).toEqual([2]);
  });

  it('accepts any block while a lane has room', () => {
    const { lanes } = stateOf({ 3: LANE_OF_SEVEN.slice(0, ROWS - 1) }, 2);
    expect(START_POOL.every((value) => canShoot(lanes, 2, value))).toBe(true);
  });

  it.each([-1, COLS])('refuses lane index %i', (lane) => {
    const game = newGame(1);
    expect(canShoot(game.lanes, lane, 2)).toBe(false);
    expect(shoot(game, lane)).toBeNull();
  });
});

describe('game over', () => {
  // One free cell is left; a 2 fills it without merging, so 32 matches no lowest block.
  const almostFull = { ...FULL, 5: [32, 64, 2, 4, 8, 16] };

  it('gives each spawn value one legal lane on the full board', () => {
    const { lanes } = stateOf(FULL, 2);
    START_POOL.forEach((value, index) => {
      expect([0, 1, 2, 3, 4].filter((lane) => canShoot(lanes, lane, value))).toEqual([index]);
    });
  });

  it('ends when the block that becomes current has no legal lane', () => {
    const { state } = mustShoot(stateOf(almostFull, 2, { nextValue: 32 }), 4);
    expect(valuesOf(state.lanes)).toEqual(fullBoard({ ...almostFull, 5: [...almostFull[5], 2] }));
    expect(state.current.value).toBe(32);
    expect(state.over).toBe(true);
    expect([0, 1, 2, 3, 4].map((lane) => shoot(state, lane))).toEqual([null, null, null, null, null]);
    expect(isGameState(state)).toBe(true);
  });

  it.each([2, 4, 8, 16])('goes on with all lanes full when %i still matches', (nextValue) => {
    const { state } = mustShoot(stateOf(almostFull, 2, { nextValue }), 4);
    expect(state.lanes.every((lane) => lane.length === ROWS)).toBe(true);
    expect(state.over).toBe(false);
  });

  it('goes on while one lane has room', () => {
    const { state } = mustShoot(stateOf({ ...almostFull, 5: [32, 64, 2, 4, 8] }, 16, { nextValue: 32 }), 4);
    expect(state.lanes.map((lane) => lane.length)).toEqual([7, 7, 7, 7, 6]);
    expect(state.over).toBe(false);
  });
});

describe('spawning', () => {
  it('moves next to current and draws one new block', () => {
    const game = newGame(7);
    const { state } = mustShoot(game, 0);
    expect(state.current).toEqual(game.next);
    expect(START_POOL).toContain(state.next.value);
    expect([game.current.id, game.next.id]).not.toContain(state.next.id);
  });

  it('replays the same game from the same seed and shots', () => {
    const play = () => {
      let state = newGame(20);
      const history = [state];
      for (let turn = 0; turn < 60 && !state.over; turn += 1) {
        state = shoot(state, (turn * 3) % COLS)?.state ?? state;
        history.push(state);
      }
      return history;
    };
    expect(play()).toEqual(play());
  });

  it('draws the same blocks whatever lanes are chosen', () => {
    const blocks = (/** @type {number[]} */ order) => {
      let state = newGame(5);
      return Array.from({ length: 15 }, (_, turn) => {
        const { value } = state.current;
        ({ state } = mustShoot(state, order[turn % order.length]));
        return value;
      });
    };
    expect(blocks([0, 1, 2, 3, 4])).toEqual(blocks([4, 2, 0, 3, 1]));
  });

  it('gives different games for different seeds', () => {
    const openings = Array.from({ length: 50 }, (_, seed) => {
      let state = newGame(seed);
      return Array.from({ length: 10 }, (_unused, turn) => {
        const { value } = state.current;
        ({ state } = mustShoot(state, turn % COLS));
        return value;
      }).join();
    });
    expect(new Set(openings).size).toBe(50);
  });

  it('draws every value about equally often, within a game and across seeds', () => {
    const draws = 20000;
    const within = new Map(START_POOL.map((value) => [value, 0]));
    const across = new Map(within);
    let { rng } = newGame(99);
    for (let index = 0; index < draws; index += 1) {
      const { state } = mustShoot({ ...newGame(0), rng }, 0);
      rng = state.rng;
      within.set(state.next.value, (within.get(state.next.value) ?? 0) + 1);
      const { value } = newGame(index).current;
      across.set(value, (across.get(value) ?? 0) + 1);
    }
    for (const counts of [within, across]) {
      expect([...counts.keys()]).toEqual([2, 4, 8, 16, 32]);
      for (const count of counts.values()) {
        expect(Math.abs(count - draws / 5)).toBeLessThan(draws * 0.0125);
      }
    }
  });
});

describe('states', () => {
  it('never changes the state it is given', () => {
    const state = deepFreeze(stateOf({ 1: [16, 64], 2: [4, 16] }, 4));
    const copy = structuredClone(state);
    const { state: after, steps } = mustShoot(state, 2);
    expect(state).toEqual(copy);
    deepFreeze(steps);
    expect(shoot(deepFreeze(after), 0)).not.toBeNull();
  });

  it('reports the largest block', () => {
    expect(maxValue(newGame(1).lanes)).toBe(0);
    expect(maxValue(stateOf({ 1: [2, 64], 4: [512, 8] }, 2).lanes)).toBe(512);
  });
});

describe('isGameState', () => {
  const good = () => stateOf({ 1: [16, 64], 2: [4, 16] }, 4);

  it('accepts games read back from JSON', () => {
    for (const state of [newGame(3), good(), stateOf(FULL, 8)]) {
      expect(isGameState(JSON.parse(JSON.stringify(state)))).toBe(true);
    }
  });

  it.each([null, undefined, 1, 'game', [], {}])('rejects %j', (data) => {
    expect(isGameState(data)).toBe(false);
  });

  it.each(Object.keys(newGame(1)))('rejects a state without %s', (key) => {
    const state = Object.fromEntries(Object.entries(good()).filter(([name]) => name !== key));
    expect(isGameState(state)).toBe(false);
  });

  /** @type {[string, (state: any) => void][]} */
  const damage = [
    ['a missing lane', (state) => state.lanes.pop()],
    ['a next id too large to count on from', (state) => (state.nextId = Number.MAX_SAFE_INTEGER)],
    ['an extra lane', (state) => state.lanes.push([])],
    ['a lane that is not a list', (state) => (state.lanes[4] = 'x')],
    ['an empty cell inside a lane', (state) => (state.lanes[0][0] = null)],
    ['a value that is not a power of two', (state) => (state.lanes[0][0].value = 6)],
    ['a block of 1', (state) => (state.lanes[0][0].value = 1)],
    ['a value stored as text', (state) => (state.lanes[0][0].value = '16')],
    ['a repeated id', (state) => (state.lanes[0][0].id = state.lanes[0][1].id)],
    ['an id not handed out yet', (state) => (state.next.id = state.nextId)],
    ['a current block outside the spawn values', (state) => (state.current.value = 64)],
    ['a next block outside the spawn values', (state) => (state.next.value = 1024)],
    ['a largest block that is not on the board', (state) => (state.best = 128)],
    ['a largest block smaller than one on the board', (state) => (state.best = 32)],
    ['a block that should have left', (state) => (state.lanes[0][1].value = state.best = 4096)],
    ['a negative score', (state) => (state.score = -4)],
    ['a fractional score', (state) => (state.score = 1.5)],
    ['a generator state beyond 32 bits', (state) => (state.rng = 2 ** 32)],
    ['equal blocks touching in a lane', (state) => (state.lanes[0][1].value = 16)],
    ['equal blocks touching across lanes', (state) => (state.lanes[1][0].value = 16)],
    ['a finished game that can go on', (state) => (state.over = true)],
  ];

  it.each(damage)('rejects %s', (_name, spoil) => {
    const state = good();
    spoil(state);
    expect(isGameState(state)).toBe(false);
  });

  it('rejects a lane of eight blocks', () => {
    expect(isGameState(stateOf({ 1: [...LANE_OF_SEVEN, 4] }, 4))).toBe(false);
  });

  it('rejects a running game with no legal lane', () => {
    const stuck = { ...FULL, 5: [32, 64, 2, 4, 8, 16, 64] };
    expect(isGameState(stateOf(stuck, 32))).toBe(false);
    expect(isGameState(stateOf(stuck, 32, { over: true }))).toBe(true);
  });
});

describe('games saved without their largest block', () => {
  /**
   * @param {GameState} state Game.
   * @returns {unknown} The same game as it was saved before small blocks left the board.
   */
  const asSaved = (state) => JSON.parse(JSON.stringify({ ...state, best: undefined }));

  it('go on unchanged below 2048', () => {
    for (const state of [newGame(3), stateOf({ 1: [16, 1024], 2: [4, 16] }, 4, { score: 70 })]) {
      expect(isGameState(asSaved(state))).toBe(false);
      expect(restoreGame(asSaved(state))).toEqual(state);
    }
  });

  it('lose their small blocks from 2048 on, and the merges that follow score', () => {
    const old = stateOf({ 1: [16, 4096], 2: [2, 4, 16, 8] }, 2, { nextValue: 32, score: 100 });
    const state = /** @type {GameState} */ (restoreGame(asSaved(old)));
    // The 16s meet when the 2 and the 4 are gone.
    expect(valuesOf(state.lanes)).toEqual(fullBoard({ 1: [32, 4096], 2: [8] }));
    expect(state).toMatchObject({ best: 4096, score: 132, rng: old.rng, nextId: old.nextId, over: false });
    expect([state.current, state.next]).toEqual([
      { id: old.current.id, value: 8 },
      { id: old.next.id, value: 32 },
    ]);
    expect(isGameState(state)).toBe(true);
  });

  it('stay finished unless a lane is freed', () => {
    const stuck = { ...FULL, 5: [32, 64, 2, 4, 8, 16, 64] };
    const finished = stateOf(stuck, 32, { over: true });
    expect(restoreGame(asSaved(finished))).toEqual(finished);
    const large = stateOf({ ...stuck, 5: [32, 64, 2, 4, 8, 16, 4096] }, 32, { over: true });
    const state = /** @type {GameState} */ (restoreGame(asSaved(large)));
    expect(state.over).toBe(false);
    expect(isGameState(state)).toBe(true);
  });

  it('are refused when they are damaged', () => {
    const good = stateOf({ 1: [16, 64], 2: [4, 16] }, 4);
    expect(restoreGame(asSaved({ ...good, current: { ...good.current, value: 64 } }))).toBeNull();
    expect(restoreGame({ ...good, best: 128 })).toBeNull();
    for (const data of [null, undefined, 1, 'game', [], {}]) expect(restoreGame(data)).toBeNull();
  });

  it('are given back as they are once they have it', () => {
    const good = stateOf({ 1: [16, 64], 2: [4, 16] }, 4);
    expect(restoreGame(good)).toBe(good);
  });
});

describe('random games', () => {
  /**
   * Shoots, and checks the result against the rules written a second time.
   * @param {GameState} state Game before the shot.
   * @param {number} lane Lane index.
   * @returns {ReturnType<typeof shoot>} Result of the shot.
   */
  function checkedShot(state, lane) {
    const before = valuesOf(state.lanes);
    const { value } = state.current;
    const result = shoot(state, lane);
    expect(result !== null).toBe(before[lane].length < ROWS || before[lane][ROWS - 1] === value);
    if (!result) return null;
    const expected = referenceShot(before, lane, value);
    const after = valuesOf(result.state.lanes);
    expect(after).toEqual(expected.lanes);
    expect(mergesOf(result.steps)).toEqual(expected.merges);
    expect(floorsOf(result.steps)).toEqual(expected.floors);
    expectSettled(after);
    expectConsistentSteps(state, lane, result);
    const floor = referenceFloor(after);
    const { current, next, over } = result.state;
    expect(current).toEqual({ id: state.next.id, value: Math.max(state.next.value, floor) });
    expect(START_POOL.map((start) => (start / 2) * floor)).toContain(next.value);
    expect(Math.min(...after.flat())).toBeGreaterThanOrEqual(floor);
    expect(over).toBe(after.every((blocks) => blocks.length === ROWS && blocks[ROWS - 1] !== current.value));
    expect(isGameState(result.state)).toBe(true);
    return result;
  }

  // Thousands of shots, each checked twice, take longer than the default limit on a slow machine.
  it('follow the rules on every shot until the game ends', { timeout: 60_000 }, () => {
    const seen = { shots: 0, refused: 0, intoFullLane: 0, remote: 0, overs: 0 };
    for (let seed = 1; seed <= 150; seed += 1) {
      const pick = picker(seed);
      let state = newGame(seed);
      for (let turn = 0; turn < 2000 && !state.over; turn += 1) {
        const lane = pick(COLS);
        const result = checkedShot(state, lane);
        if (!result) {
          seen.refused += 1;
          continue;
        }
        seen.shots += 1;
        if (state.lanes[lane].length === ROWS) seen.intoFullLane += 1;
        if (result.steps.some((step) => step.type === 'merge' && step.id !== state.current.id)) seen.remote += 1;
        ({ state } = result);
      }
      expect(state.over).toBe(true);
      seen.overs += 1;
    }
    // The run is only meaningful when it reaches the rare situations too.
    for (const count of Object.values(seen)) expect(count).toBeGreaterThan(20);
  });

  it('follow the rules at every milestone', { timeout: 60_000 }, () => {
    const seen = { milestones: 0, removed: 0, mergedAfter: 0, last: 0 };
    for (let seed = 1; seed <= 300; seed += 1) {
      const pick = picker(seed);
      // A lane one short chain away from the next milestone; the other lanes fill up at random.
      const goal = 2 ** (11 + (seed % 9));
      const floor = goal / 1024;
      const pool = START_POOL.map((start) => (start / 2) * floor);
      const stack = [512, 256, 128, 64, 32, 16].map((step) => step * floor);
      let state = stateOf({ 5: stack }, pool[pick(5)], { nextValue: pool[pick(5)], rng: seed });
      for (let turn = 0; turn < 120 && !state.over; turn += 1) {
        const last = state.current.value === stack[5] && valuesOf(state.lanes)[4].join() === stack.join();
        const lane = last && turn > 12 ? 4 : pick(4);
        const result = checkedShot(state, lane);
        if (!result) continue;
        const retired = result.steps.findIndex((step) => step.type === 'retire');
        if (retired > 0) {
          const step = /** @type {import('./engine.js').RetireStep} */ (result.steps[retired]);
          seen.milestones += 1;
          if (step.removed.length > 0) seen.removed += 1;
          if (retired < result.steps.length - 1) seen.mergedAfter += 1;
          if (step.floor === 1024) seen.last += 1;
        }
        ({ state } = result);
      }
    }
    for (const count of Object.values(seen)) expect(count).toBeGreaterThan(5);
  });
});
