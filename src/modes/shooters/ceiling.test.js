import { describe, expect, it } from 'vitest';
import mode from './ceiling.js';

/** @typedef {import('./ceiling.js').CeilingState} CeilingState */
/** @typedef {import('../contract.js').Action} Action */

/**
 * Builds a state from plain numbers.
 * @param {number[][]} lanes Values per lane from the left, top row first.
 * @param {Partial<CeilingState>} [extra] Other fields.
 * @returns {CeilingState} State to play.
 */
function stateOf(lanes, extra = {}) {
  let key = 0;
  return {
    score: 0,
    rng: 1,
    nextId: 100,
    won: false,
    over: false,
    lanes: lanes.map((values) => values.map((value) => ({ key: (key += 1), value }))),
    current: 4,
    next: 2,
    best: Math.max(2, ...lanes.flat()),
    drops: 0,
    wait: 10,
    hammers: 1,
    ...extra,
  };
}

const valuesOf = (/** @type {CeilingState} */ { lanes }) => lanes.map((blocks) => blocks.map(({ value }) => value));
const swap = /** @type {const} */ ({ type: 'tool', tool: 'swap' });
const hammerAt = (/** @type {string} */ cell) => /** @type {Action} */ ({ type: 'tool', tool: 'hammer', cells: [cell] });

/**
 * Plays an action and fails the test when it is refused.
 * @param {CeilingState} state Game.
 * @param {Action | number} action Action, or the lane to shoot at.
 * @returns {{ state: CeilingState, frames: import('../contract.js').Frame[] }} Result.
 */
function mustPlay(state, action) {
  const result = mode.play(state, typeof action === 'number' ? { type: 'column', column: action } : action);
  if (!result) throw new Error('the action was refused');
  return /** @type {any} */ (result);
}

/**
 * Makes a small random source that is unrelated to the generator of the game.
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

/** Full lanes in which no two neighbours are equal; each ends in another value. */
const FULL = [
  [2, 4, 8, 16, 32, 64, 2],
  [4, 8, 16, 32, 64, 2, 4],
  [8, 16, 32, 64, 2, 4, 8],
  [16, 32, 64, 2, 4, 8, 16],
  [32, 64, 2, 4, 8, 16, 32],
];

describe('start', () => {
  it('hangs one row of small blocks from the ceiling, with 18 shots and one hammer', () => {
    for (let seed = 0; seed < 100; seed += 1) {
      const state = /** @type {CeilingState} */ (mode.newGame(seed));
      const row = valuesOf(state).map((values) => {
        expect(values).toHaveLength(1);
        return values[0];
      });
      row.forEach((value, lane) => expect([2, 4, 8].filter((other) => other !== row[lane - 1])).toContain(value));
      for (const value of [state.current, state.next]) expect([2, 4, 8]).toContain(value);
      expect(state).toMatchObject({ wait: 18, hammers: 1, drops: 0, score: 0, over: false });
      expect(mode.isState(state)).toBe(true);
    }
  });
});

describe('shots', () => {
  /** @type {{ name: string, lanes: number[][], after: number[][], score: number, wait: number }[]} */
  const cases = [
    { name: 'land without merging', lanes: [[8], [4], [2], [], []], after: [[8], [4], [2, 4], [], []], score: 0, wait: 9 },
    { name: 'double with one neighbour', lanes: [[], [], [2, 4], [], []], after: [[], [], [2, 8], [], []], score: 8, wait: 9 },
    {
      name: 'double twice between two neighbours, which holds the ceiling back',
      lanes: [[], [2, 4], [8], [2, 4], []],
      after: [[], [2], [8, 16], [2], []],
      score: 16,
      wait: 10,
    },
    {
      name: 'multiply the points of every further merge of a chain',
      lanes: [[], [], [32, 16, 8, 4], [], []],
      after: [[], [], [64], [], []],
      score: 8 + 2 * 16 + 3 * 32 + 4 * 64,
      wait: 12,
    },
    {
      name: 'take in direct neighbours only, not a whole group',
      lanes: [[8, 64], [4, 8], [], [], []],
      after: [[8, 64], [], [16], [], []],
      score: 8 + 2 * 16,
      wait: 10,
    },
    {
      name: 'join the lowest block of a full lane',
      lanes: [[], [], [2, 8, 16, 32, 64, 2, 4], [], []],
      after: [[], [], [2, 8, 16, 32, 64, 2, 8], [], []],
      score: 8,
      wait: 9,
    },
  ];

  it.each(cases)('$name', ({ lanes, after, score, wait }) => {
    const { state } = mustPlay(stateOf(lanes), 2);
    expect(valuesOf(state)).toEqual(after);
    expect(state).toMatchObject({ score, wait, current: 2 });
    expect(mode.isState(state)).toBe(true);
  });

  it('are refused by a full lane that ends in another block, and outside the board', () => {
    const state = stateOf([[2, 4, 8, 16, 32, 64, 2], [], [], [], []]);
    for (const column of [0, -1, 5, 1.5]) expect(mode.play(state, { type: 'column', column })).toBeNull();
  });

  it('cannot add more than 6 shots to the wait', () => {
    const lanes = [[], [], [32, 16, 8, 4], [], []];
    expect(mustPlay(stateOf(lanes, { wait: 23 }), 2).state.wait).toBe(23);
    expect(mustPlay(stateOf(lanes, { wait: 14, drops: 40 }), 2).state.wait).toBe(13);
  });
});

describe('ceiling', () => {
  it('drops after the last shot of the wait and pushes every lane down', () => {
    const { state, frames } = mustPlay(stateOf([[16], [32], [], [], []], { wait: 1, drops: 1 }), 2);
    expect(state.lanes.map((blocks) => blocks.length)).toEqual([2, 2, 2, 1, 1]);
    expect(valuesOf(state).map((values) => values.slice(1))).toEqual([[16], [32], [4], [], []]);
    expect(state).toMatchObject({ drops: 2, wait: 17, over: false });
    expect(frames).toHaveLength(2);
  });

  it('waits when the last shot is a chain', () => {
    const { state } = mustPlay(stateOf([[], [], [8, 4], [], []], { wait: 1 }), 2);
    expect(state).toMatchObject({ drops: 0, wait: 1 });
  });

  it('gets faster from 18 shots to 8', () => {
    const waits = [0, 1, 2, 3, 18, 19, 20, 60].map(
      (drops) => mustPlay(stateOf([[], [], [], [], []], { wait: 1, drops }), 2).state.wait,
    );
    expect(waits).toEqual([18, 17, 17, 16, 9, 8, 8, 8]);
  });

  it('ends the game when it pushes a full lane over the line', () => {
    const { state } = mustPlay(stateOf([FULL[1], [], [], [], []], { wait: 1 }), 2);
    expect(state.lanes[0]).toHaveLength(8);
    expect(state.over).toBe(true);
    expect(mode.actions(state)).toEqual([]);
    expect(mode.play(state, swap)).toBeNull();
    expect(mode.isState(state)).toBe(true);
    const { cells, tiles } = mode.view(state);
    const kinds = new Map(cells.map(({ id, kind }) => [id, kind]));
    expect(tiles.filter(({ cell }) => kinds.get(cell) === 'danger')).toHaveLength(1);
  });
});

describe('swap and hammer', () => {
  it('swaps for free, but not two equal blocks', () => {
    const before = stateOf([[2], [], [], [], []]);
    expect(mustPlay(before, swap).state).toEqual({ ...before, current: 2, next: 4 });
    expect(mode.play(stateOf([[2], [], [], [], []], { next: 4 }), swap)).toBeNull();
  });

  it('smashes a block without a shot, and what slides up can merge', () => {
    const { state } = mustPlay(stateOf([[16, 2, 16], [], [], [], []]), hammerAt('0-1'));
    expect(valuesOf(state)).toEqual([[32], [], [], [], []]);
    expect(state).toMatchObject({ hammers: 0, wait: 10, score: 32, current: 4, next: 2 });
    expect(mode.play(state, hammerAt('0-0'))).toBeNull();
  });

  it('needs a block to smash', () => {
    const state = stateOf([[16], [], [], [], []]);
    expect(mode.play(state, hammerAt('1-0'))).toBeNull();
    expect(mode.play(state, { type: 'tool', tool: 'hammer' })).toBeNull();
  });

  it('earns a hammer for a new largest block from 128 and for a chain of five, up to three', () => {
    const shot = (/** @type {number[]} */ lane, /** @type {Partial<CeilingState>} */ extra) =>
      mustPlay(stateOf([[], [], lane, [], []], extra), 2).state.hammers;
    expect(shot([64, 32, 16], { current: 16 })).toBe(2);
    expect(shot([64, 32, 16], { current: 16, best: 128 })).toBe(1);
    expect(shot([32, 16], { current: 16 })).toBe(1);
    expect(shot([32, 16, 8, 4, 2], { current: 2 })).toBe(2);
    expect(shot([64, 32, 16, 8, 4, 2], { current: 2 })).toBe(3);
    expect(shot([64, 32, 16, 8, 4, 2], { current: 2, hammers: 3 })).toBe(3);
  });

  it('ends the game only when no lane takes either block and no hammer is left', () => {
    const lanes = FULL.with(4, [32, 64, 2, 4, 8, 16]);
    const seen = new Set();
    for (let rng = 0; rng < 60; rng += 1) {
      const extra = { current: 32, next: 64, best: 512, rng };
      const { state } = mustPlay(stateOf(lanes, { ...extra, hammers: 0 }), 4);
      // The 64 fits nowhere, so only the block drawn after it can go on.
      const fits = [2, 4, 8, 16, 32].includes(state.next);
      expect(state.over).toBe(!fits);
      seen.add(fits);
      expect(mustPlay(stateOf(lanes, { ...extra, hammers: 1 }), 4).state.over).toBe(false);
    }
    expect(seen).toEqual(new Set([true, false]));
  });
});

describe('small blocks', () => {
  it('leave when 2048 is made, and the lanes they leave merge on in the same chain', () => {
    const lanes = [[16], [2, 16], [1024, 512, 256, 128, 64, 32], [], []];
    const { state, frames } = mustPlay(stateOf(lanes, { current: 32 }), 2);
    expect(valuesOf(state)).toEqual([[], [32], [2048], [], []]);
    expect(state.current).toBe(4);
    expect(state.score).toBe(64 + 2 * 128 + 3 * 256 + 4 * 512 + 5 * 1024 + 6 * 2048 + 7 * 32);
    expect(frames.find(({ gone, gains }) => gone && !gains)?.gone).toEqual([{ key: 2, cell: '1-0' }]);
  });

  it('are not dropped by the ceiling or drawn any more', () => {
    for (let rng = 0; rng < 200; rng += 1) {
      const { state } = mustPlay(stateOf([[4096], [], [], [], []], { current: 16, next: 8, wait: 1, rng }), 2);
      for (const lane of state.lanes) expect([8, 16, 32]).toContain(lane[0].value);
      expect([8, 16, 32, 64, 128, 256]).toContain(state.next);
    }
  });

  it('are drawn more often than larger ones', () => {
    /** @type {Record<number, number>} */
    const counts = {};
    for (let rng = 0; rng < 14000; rng += 1) {
      const { next } = mustPlay(stateOf([[], [], [], [], []], { rng }), 0).state;
      counts[next] = (counts[next] ?? 0) + 1;
    }
    expect(Object.keys(counts)).toEqual(['2', '4', '8']);
    expect(Math.abs(counts[2] - 9000)).toBeLessThan(300);
    expect(Math.abs(counts[4] - 4000)).toBeLessThan(300);
  });
});

describe('saved games', () => {
  const good = () => stateOf([[16, 64], [4, 16], [], [], []]);

  it.each([null, undefined, 1, 'game', [], {}])('rejects %j', (data) => {
    expect(mode.isState(data)).toBe(false);
  });

  it.each(Object.keys(good()))('rejects a state without %s', (field) => {
    expect(mode.isState(good())).toBe(true);
    expect(mode.isState({ ...good(), [field]: undefined })).toBe(false);
  });

  /** @type {[string, (state: any) => void][]} */
  const damage = [
    ['a missing lane', (state) => state.lanes.pop()],
    ['a lane that is not a list', (state) => (state.lanes[4] = 'x')],
    ['an empty cell inside a lane', (state) => (state.lanes[0][0] = null)],
    ['a value that is not a power of two', (state) => (state.lanes[0][0].value = 6)],
    ['a block larger than the largest one made', (state) => (state.lanes[0][0].value = 128)],
    ['a block that should have left', (state) => (state.best = 4096)],
    ['equal neighbours', (state) => (state.lanes[1][0].value = 16)],
    ['a repeated key', (state) => (state.lanes[0][0].key = state.lanes[0][1].key)],
    ['a key not handed out yet', (state) => (state.lanes[0][0].key = state.nextId)],
    ['a current block that cannot be drawn', (state) => (state.current = 512)],
    ['a wait that is over', (state) => (state.wait = 0)],
    ['a wait that is too long', (state) => (state.wait = 25)],
    ['too many hammers', (state) => (state.hammers = 4)],
    ['a generator state beyond 32 bits', (state) => (state.rng = 2 ** 32)],
    ['a finished game that can go on', (state) => (state.over = true)],
    [
      'a running game with a lane over the line',
      (state) => (state.lanes[3] = [2, 4, 2, 4, 2, 4, 2, 4].map((value, index) => ({ key: 50 + index, value }))),
    ],
  ];

  it.each(damage)('rejects %s', (_name, spoil) => {
    const state = good();
    spoil(state);
    expect(mode.isState(state)).toBe(false);
  });
});

describe('random games', () => {
  it('keep to the contract on every action until they end', { timeout: 60_000 }, () => {
    const seen = { crushed: 0, smashed: 0, drops: 0, intoFullLane: 0 };
    for (let seed = 1; seed <= 120; seed += 1) {
      const pick = picker(seed);
      let state = /** @type {CeilingState} */ (mode.newGame(seed));
      for (let turn = 0; turn < 3000 && !state.over; turn += 1) {
        const copy = JSON.stringify(state);
        const all = mode.actions(state);
        // Hammers would otherwise be most of the choices.
        const shots = all.filter(({ type }) => type === 'column');
        const action = shots.length > 0 && pick(10) > 0 ? shots[pick(shots.length)] : all[pick(all.length)];
        if (action.type === 'column' && state.lanes[action.column].length === 7) seen.intoFullLane += 1;
        if (action.type === 'tool' && action.tool === 'hammer') seen.smashed += 1;
        const { state: after, frames } = mustPlay(state, action);
        expect(JSON.stringify(state)).toBe(copy);
        expect(mode.isState(JSON.parse(JSON.stringify(after)))).toBe(true);
        expect(frames.at(-1)?.tiles).toEqual(mode.view(after).tiles);
        expect(after.score - state.score).toBe(
          frames.flatMap(({ gains = [] }) => gains).reduce((sum, { text }) => sum + Number(text), 0),
        );
        // Tiles only leave where a frame says so.
        let keys = new Set(mode.view(state).tiles.map(({ key }) => key));
        for (const { tiles, gone = [] } of frames) {
          for (const { key } of gone) expect(keys.delete(key)).toBe(true);
          const now = new Set(tiles.map(({ key }) => key));
          expect(keys.isSubsetOf(now)).toBe(true);
          keys = now;
        }
        const legal = mode.actions(after);
        for (const column of [0, 1, 2, 3, 4]) {
          const listed = legal.some((other) => other.type === 'column' && other.column === column);
          expect(mode.play(after, { type: 'column', column }) !== null).toBe(listed);
        }
        expect(legal.length === 0).toBe(after.over);
        state = after;
      }
      expect(state.over).toBe(true);
      seen.drops += state.drops;
      if (state.lanes.some((blocks) => blocks.length > 7)) seen.crushed += 1;
    }
    for (const count of Object.values(seen)) expect(count).toBeGreaterThan(20);
  });

  it('replay the same from the same seed', () => {
    const play = () => {
      let state = /** @type {CeilingState} */ (mode.newGame(9));
      for (let turn = 0; turn < 50 && !state.over; turn += 1) ({ state } = mustPlay(state, mode.actions(state)[0]));
      return state;
    };
    expect(play()).toEqual(play());
  });
});

describe('texts', () => {
  it('stay within the limits of the mode picker', () => {
    expect(mode.name.length).toBeLessThanOrEqual(28);
    expect(mode.tagline.length).toBeLessThanOrEqual(70);
    expect(mode.rules.length).toBeLessThanOrEqual(6);
  });

  it('say what to do when the current block fits nowhere', () => {
    expect(mode.view(stateOf(FULL, { current: 64, best: 512 })).note).toContain('64');
    expect(mode.view(stateOf(FULL)).note).toBeUndefined();
  });
});
