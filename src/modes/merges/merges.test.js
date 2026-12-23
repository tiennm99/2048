import { describe, expect, it } from 'vitest';
import { rowCells, stateWith, swipe, swipeLine } from '../core/test-kit.js';
import merges from './index.js';

const _ = null;
const SEEDS = Array.from({ length: 200 }, (_unused, seed) => seed + 1);
const mode = (/** @type {string} */ id) => {
  const found = merges.find((one) => one.id === id);
  if (!found) throw new Error(`no mode ${id}`);
  return found;
};
// Swipes to the left with other fields of the state replaced.
const swipeWith = (/** @type {string} */ id, /** @type {any} */ contents, /** @type {any} */ fields) => {
  const result = swipe(mode(id), stateWith(mode(id), contents, fields), 'left');
  if (!result) throw new Error('not a legal swipe');
  return result;
};
// Values of the new tiles after a swipe that merges nothing, over many seeds.
const spawned = (/** @type {string} */ id, /** @type {any} */ contents, /** @type {any} */ fields = {}) =>
  SEEDS.map((rng) => {
    const state = stateWith(mode(id), contents, { ...fields, rng });
    return /** @type {number} */ (swipeWith(id, contents, { ...fields, rng }).state.tiles.find((tile) => tile.key === state.nextId)?.value);
  });
const kinds = (/** @type {number[]} */ values) => [...new Set(values)].sort((a, b) => a - b);
const stat = (/** @type {string} */ id, /** @type {any} */ state, at = 0) => mode(id).view(state).stats?.[at].value;

describe('worked examples, swiped left', () => {
  it.each([
    ['threes-full-slide', [1, 2, 3, _], [3, 3, _, _], 3],
    ['threes-full-slide', [1, 1, 2, _], [1, 3, _, _], 3],
    ['threes-full-slide', [3, 3, 6, _], [6, 6, _, _], 6],
    ['fibonacci-2584', [1, 2, 1, 1], [3, 2, _, _], 5],
    ['fibonacci-2584', [2, 2, _, 3], [2, 5, _, _], 5],
    ['fibonacci-2584', [3, 5, 8, _], [8, 8, _, _], 8],
    ['narayana-2745', [1, 2, 3, 1], [3, 4, _, _], 7],
    ['narayana-2745', [4, 2, 6, 3], [6, 9, _, _], 15],
    ['tribonacci-1705', [1, 1, 2, 4, _], [4, 4, _, _, _], 4],
    ['tribonacci-1705', [2, 1, 4, 1, 1], [7, 2, _, _, _], 9],
    ['tribonacci-1705', [4, 2, 7, 7, _], [13, 7, _, _, _], 13],
    ['pell-2378', [2, 1, 2, 1, 1], [5, 2, _, _, _], 7],
    ['pell-2378', [5, 5, 2, 2, _], [12, 2, _, _, _], 12],
    ['pell-2378', [2, 2, _, 5, _], [2, 2, 5, _, _], 0],
    ['lucas-2207', [2, 2, 3, 4], [4, 7, _, _], 11],
    ['lucas-2207', [3, 3, 4, _], [3, 7, _, _], 7],
    ['triples-243', [1, 1, 1, 1, _], [3, 1, _, _, _], 3],
    ['triples-243', [3, _, 3, 3, 1], [9, 1, _, _, _], 9],
    ['triples-81', [1, 1, 1], [3, _, _], 3],
    ['triples-6561', [3, 3, 3, 3, 3, 3], [9, 9, _, _, _, _], 18],
    ['pair-times-three', [1, 1, 3, 3], [3, 9, _, _], 12],
    ['pair-times-three', [3, 3, 3, _], [9, 3, _, _], 9],
    ['powers-of-three', [1, 1, 2, 1], [2, 3, _, _], 5],
    ['powers-of-three', [3, 6, 3, 3], [9, 6, _, _], 15],
    ['powers-of-three', [2, 2, 1, _], [2, 3, _, _], 3],
    ['powers-of-four', [1, 1, 1, 1, _], [3, 1, _, _, _], 3],
    ['powers-of-four', [3, 1, 4, 4, 4], [4, 12, _, _, _], 16],
    ['powers-of-five', [2, 3, 1, _], [5, 1, _, _], 5],
    ['powers-of-five', [1, 1, 2, 1], [2, 3, _, _], 5],
    ['powers-of-five', [4, 4, 5, 10], [4, 4, 15, _], 15],
    ['powers-of-six', [1, 1, 1, 1, _], [3, 1, _, _, _], 3],
    ['powers-of-six', [2, 2, 2, 3, 3], [6, 6, _, _, _], 12],
    ['powers-of-six', [2, 2, 1, 1, _], [2, 2, 2, _, _], 2],
    ['powers-of-ten', [2, 1, 2, 5, _], [5, 5, _, _, _], 5],
    ['powers-of-ten', [1, 1, 2, 2, _], [2, 2, 2, _, _], 2],
    ['powers-of-ten', [5, 5, 10, 10, _], [10, 20, _, _, _], 30],
    ['run-merge-144', [2, 2, 2, 4, 4], [6, 8, _, _, _], 14],
    ['run-merge-144', [2, 2, 2, 2, _], [8, _, _, _, _], 8],
    ['run-merge-144', [6, _, 6, 6, 2], [18, 2, _, _, _], 18],
    ['two-three-five', [1, 1, 1, 2, 2, _, _], [3, 4, _, _, _, _, _], 7],
    ['two-three-five', [1, 1, 1, 1, 2, 2, 2], [1, 1, 1, 1, 6, _, _], 6],
    ['two-three-five', [1, 1, 1, 1, 1, 5, _], [5, 5, _, _, _, _, _], 5],
    ['pairs-then-triples', [1, 1, 1, _, _, _], [2, 1, _, _, _, _], 2],
    ['factorials-5040', [1, 1, 2, 2, _], [2, 4, _, _, _], 6],
    ['factorials-5040', [2, 4, 6, 6, 6], [6, 18, _, _, _], 24],
    ['factorials-5040', [6, 6, 18, 6, _], [6, 24, 6, _, _], 24],
    ['factorials-5040', [24, 96, 48, 72, _], [120, 120, _, _, _], 240],
    ['factorials-5040', [2160, 2880, 1440, 1440, 240], [5040, 2880, 240, _, _], 7920],
    ['primorials-2310', [2, 2, 2, _], [4, 2, _, _], 4],
    ['primorials-2310', [2, 4, 6, 6], [6, 12, _, _], 18],
    ['primorials-2310', [18, 12, 30, _], [30, 30, _, _], 30],
    ['primorials-2310', [420, 1470, 420, _], [2310, _, _, _], 2310],
    ['prime-sums', [2, 3, 2, 2], [5, 2, 2, _], 5],
    ['prime-sums', [2, 2, 3, _], [2, 5, _, _], 5],
    ['prime-sums', [3, 2, 5, 2], [5, 7, _, _], 12],
    ['prime-sums', [2, 2, 3, 5], [7, 5, _, _], 7],
    ['divisors-evolving', [2, 2, 2, 4], [4, 6, _, _], 4],
    ['divisors-evolving', [4, 6, 3, 3], [4, 9, 3, _], 3],
    ['divisors-fixed', [2, 6, 3, _], [8, 3, _, _], 2],
    ['common-factor', [12, 18, 25, 35], [6, 5, _, _], 11],
    ['common-factor', [4, 9, 6, _], [4, 3, _, _], 3],
    ['common-factor', [9, 9, 1, 1], [9, 1, _, _], 10],
    ['near-miss', [3, 4, 9, 5], [7, 14, _, _], 21],
    ['near-miss', [2, 4, _, 0], [2, 4, 0, _], 0],
    ['near-miss', [0, 1, 1, 2], [1, 3, _, _], 4],
  ])('%s: %j', (id, line, after, gained) => {
    const cells = rowCells(0, line.length);
    // A random goal could pair up two numbers of an example.
    const fields = id === 'near-miss' ? { goal: 2000 } : {};
    const contents = Object.fromEntries(line.flatMap((value, x) => (value === null ? [] : [[cells[x], value]])));
    const result = swipeWith(id, contents, fields);
    expect({ line: cells.map((cell) => result.tiles[cell] ?? null), gained: result.gained }).toEqual({ line: after, gained });
  });

  it.each([
    ['narayana-2745', [3, 3, 2, _]],
    ['triples-243', [1, 1, 3, 3, _]],
    ['triples-81', [1, 1, 3]],
    ['threes-full-slide', [1, 1, _, _]],
    ['powers-of-three', [6, 6, 1]],
    ['primorials-2310', [2310, 2310]],
    ['factorials-5040', [5040, 5040]],
    ['divisors-fixed', [5, 7, _, _]],
    ['common-factor', [1, 4, 9, 1]],
  ])('%s: %j does not change', (id, line) => {
    expect(swipeLine(mode(id), rowCells(0, 6), line, 'left')).toBeNull();
  });
});

describe('one and two make three, one step at a time', () => {
  const id = 'one-step-threes';
  const value = (/** @type {any} */ state) => state.tiles.reduce((/** @type {number} */ sum, /** @type {any} */ tile) => sum + (tile.value < 3 ? 0 : 3 ** (Math.log2(tile.value / 3) + 1)), 0);
  const line = (/** @type {(number | null)[]} */ before) => swipeLine(mode(id), rowCells(0, 4), before, 'left')?.line;

  it('closes one gap or merges one pair in a line', () => {
    expect(line([_, 1, 2, 3])).toEqual([1, 2, 3, _]);
    expect(line([1, 2, 3, 3])).toEqual([3, 3, 3, _]);
    expect(line([3, 3, 3, 3])).toEqual([6, 3, 3, _]);
    expect(line([1, _, _, 2])).toEqual([1, _, 2, _]);
    expect(line([1, 1, 2, 2])).toEqual([1, 3, 2, _]);
    expect(line([1, 1, 3, 6])).toBeUndefined();
  });

  it('scores the worth of the board', () => {
    const contents = { '1,0': 48, '0,1': 6, '0,2': 3, '0,3': 1 };
    const state = stateWith(mode(id), contents, { score: 255, next: [1] });
    expect(value(state)).toBe(255);
    expect(swipe(mode(id), state, 'left')?.state.score).toBe(255);
    for (const seed of SEEDS.slice(0, 20)) {
      let game = /** @type {any} */ (mode(id).newGame(seed));
      expect(game.tiles).toHaveLength(9);
      for (let moves = 0; moves < 60 && !game.over; moves += 1) {
        expect(game.score).toBe(value(game));
        game = mode(id).play(game, mode(id).actions(game)[0])?.state;
      }
    }
  });

  it('brings the announced tile in at the far edge of a line that moved', () => {
    const contents = { '1,0': 3, '0,1': 1, '1,1': 3, '2,2': 1 };
    const cells = SEEDS.map((rng) => {
      const { state } = swipeWith(id, contents, { rng, next: [2] });
      const added = state.tiles.find((tile) => tile.key === 5);
      expect(added?.value).toBe(2);
      return added?.cell;
    });
    expect([...new Set(cells)].sort()).toEqual(['3,0', '3,2']);
  });

  it('deals every full bag of twelve evenly', () => {
    let state = /** @type {any} */ (mode(id).newGame(3));
    const dealt = [...state.tiles.map((/** @type {any} */ tile) => tile.value), ...state.next];
    while (dealt.length < 12) {
      state = mode(id).play(state, mode(id).actions(state)[0])?.state;
      dealt.push(...state.next);
    }
    expect(dealt.sort()).toEqual([1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3]);
  });

  it('announces a bonus as its possible values, only late and with a large tile', () => {
    const next = (/** @type {number} */ top, /** @type {number} */ moves) =>
      SEEDS.map((rng) => swipeWith(id, { '1,0': top }, { rng, moves, next: [1], bonusBag: [true] }).state.next);
    expect(next(48, 20).every(([first]) => first <= 3)).toBe(true);
    expect(next(24, 21).every(([first]) => first <= 3)).toBe(true);
    expect(next(48, 21)).toEqual(SEEDS.map(() => [6]));
    expect(next(96, 21)).toEqual(SEEDS.map(() => [6, 12]));
    expect(next(192, 21)).toEqual(SEEDS.map(() => [6, 12, 24]));
    const lists = new Set(next(384, 21).map(String));
    expect([...lists].sort()).toEqual(['12,24,48', '6,12,24']);
  });

  it('shows the next tile and draws one of an announced bonus', () => {
    const values = spawned(id, { '1,0': 192 }, { next: [6, 12, 24] });
    expect(kinds(values)).toEqual([6, 12, 24]);
    const pieces = mode(id).view(stateWith(mode(id), { '0,0': 1 }, { next: [6, 12] })).pieces;
    expect(pieces?.[0].tiles.map(({ text }) => text)).toEqual(['6', '12']);
  });

  it('ends with the largest tile', () => {
    const { state } = swipeWith(id, { '0,0': 6144, '1,0': 6144 }, { next: [1] });
    expect([state.won, state.over]).toEqual([true, true]);
    expect(mode(id).isState(state)).toBe(true);
  });
});

describe('new tiles', () => {
  it('come from a bag, with rare bonuses once there is a 48', () => {
    expect(kinds(spawned('threes-full-slide', { '1,0': 24 }, { bag: [] }))).toEqual([1, 2, 3]);
    const late = spawned('threes-full-slide', { '1,0': 384 }, { bag: [] });
    expect(late.some((value) => value > 3)).toBe(true);
    expect(late.every((value) => value <= 48)).toBe(true);
    expect(late.filter((value) => value > 3).length).toBeLessThan(25);
  });

  it.each([
    ['fibonacci-2584', [1, 2]],
    ['narayana-2745', [1, 2, 3]],
    ['tribonacci-1705', [1, 2, 4]],
    ['pell-2378', [1, 2, 5]],
    ['lucas-2207', [1, 2]],
    ['triples-81', [1, 3]],
    ['triples-6561', [3]],
    ['powers-of-four', [1, 3, 4]],
    ['powers-of-five', [1, 2, 3, 4, 5]],
    ['powers-of-six', [1, 2, 3, 6]],
    ['powers-of-ten', [1, 2, 5]],
    ['any-base', [1]],
    ['two-three-five', [1]],
    ['pairs-then-triples', [1, 2, 3]],
    ['factorials-5040', [1]],
    ['primorials-2310', [1, 2, 4]],
    ['prime-sums', [2, 3]],
    ['divisors-fixed', [2, 3, 5, 7]],
    ['near-miss', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]],
  ])('%s gets %j', (id, values) => {
    expect(kinds(spawned(id, { '1,0': values[0] }))).toEqual(values);
  });

  it('are any of 33 composite numbers, rarely a 1', () => {
    const values = Array.from({ length: 3000 }, (_unused, seed) => mode('common-factor').newGame(seed)).flatMap((state) =>
      /** @type {any} */ (state).tiles.map((/** @type {any} */ tile) => tile.value),
    );
    expect(kinds(values)).toHaveLength(34);
    expect(kinds(values).slice(0, 3)).toEqual([1, 4, 6]);
    expect(kinds(values).at(-1)).toBe(49);
    const ones = values.filter((value) => value === 1).length / values.length;
    expect(ones).toBeGreaterThan(0.012);
    expect(ones).toBeLessThan(0.03);
  });
});

describe('goals', () => {
  it.each([
    ['threes-full-slide', [1536, 1536]],
    ['fibonacci-2584', [987, 1597]],
    ['narayana-2745', [1873, 872]],
    ['tribonacci-1705', [504, 274, 927]],
    ['pell-2378', [985, 408, 985]],
    ['lucas-2207', [843, 1364]],
    ['triples-81', [9, 9, 9]],
    ['triples-243', [81, 81, 81]],
    ['triples-6561', [2187, 2187, 2187]],
    ['pair-times-three', [19683, 19683]],
    ['powers-of-three', [729, 1458]],
    ['powers-of-four', [256, 768]],
    ['powers-of-five', [1250, 1875]],
    ['powers-of-six', [648, 648]],
    ['powers-of-ten', [500, 500]],
    ['run-merge-144', [48, 48, 48]],
    ['two-three-five', [36, 36, 36, 36, 36]],
    ['pairs-then-triples', [1296, 1296]],
    ['factorials-5040', [2880, 2160]],
    ['primorials-2310', [420, 420, 1470]],
  ])('%s is won by merging %j', (id, line) => {
    const contents = Object.fromEntries(line.map((value, x) => [`${x},0`, value]));
    const { state } = swipeWith(id, contents, {});
    expect(state.won).toBe(true);
    expect(state.over).toBe(false);
    expect(mode(id).isState(state)).toBe(true);
  });

  it('takes four different tiles from 1000 in a mode with free bases', () => {
    const half = { value: 512, base: 2 };
    const made = (/** @type {string[]} */ big) => swipeWith('any-base', { '0,0': half, '1,0': half }, { big }).state;
    expect(made(['1024:4', '2187:3'])).toMatchObject({ big: ['1024:4', '2187:3', '1024:2'], won: false });
    expect(made(['1024:4', '2187:3', '1024:2'])).toMatchObject({ big: ['1024:4', '2187:3', '1024:2'], won: false });
    expect(made(['1024:4', '2187:3', '1296:6']).won).toBe(true);
    expect(stat('any-base', made(['1024:4']))).toBe('2/4');
  });

  it('hits the random number of a game exactly', () => {
    expect(swipeWith('near-miss', { '0,0': 9, '1,0': 2 }, { goal: 11 })).toMatchObject({ tiles: { '0,0': 11 }, gained: 11, state: { won: true } });
    expect(swipeWith('near-miss', { '0,0': 6, '1,0': 6 }, { goal: 11 }).state.won).toBe(false);
    const goals = SEEDS.map((seed) => /** @type {any} */ (mode('near-miss').newGame(seed)).goal);
    expect(goals.every((goal) => Number.isInteger(goal) && goal >= 0 && goal <= 2047)).toBe(true);
    expect(new Set(goals).size).toBeGreaterThan(150);
  });
});

describe('rules of goals that take very long or are very hard', () => {
  it.each([
    ['one-step-threes', 'rất khó'],
    ['threes-full-slide', 'rất khó'],
    // Every move adds 1 to the sum of the board, and merges keep the sum.
    ['factorials-5040', 'hơn 5000 lượt'],
    ['any-base', 'hơn 4000 lượt'],
  ])('%s says so', (id, words) => {
    expect(mode(id).rules.join(' ')).toContain(words);
  });
});

describe('rules that follow the game', () => {
  it('gives a bonus for merging in several moves in a row', () => {
    const row = { '0,0': 9, '1,0': 9, '2,0': 9 };
    expect(swipeWith('triples-6561', row, { combo: 0 })).toMatchObject({ gained: 27, state: { combo: 1 } });
    expect(swipeWith('triples-6561', row, { combo: 1 }).gained).toBe(29);
    expect(swipeWith('triples-6561', row, { combo: 2 })).toMatchObject({ gained: 32, state: { combo: 3 } });
    expect(swipeWith('triples-6561', { '1,0': 9 }, { combo: 2 })).toMatchObject({ gained: 0, state: { combo: 0 } });
  });

  it('keeps the base of a tile', () => {
    const base = (/** @type {number} */ value, /** @type {number} */ of) => ({ value, base: of });
    const after = (/** @type {any[]} */ line) => {
      const result = swipeWith('any-base', Object.fromEntries(line.flatMap((made, x) => (made === null ? [] : [[`${x},0`, made]]))), {});
      const tiles = result.state.tiles.filter((tile) => tile.key <= line.filter(Boolean).length).sort((a, b) => a.cell.localeCompare(b.cell));
      return [tiles.map((tile) => (tile.base ? [tile.value, tile.base] : tile.value)), result.gained];
    };
    expect(after([1, 1, 1, _, 1, _])).toEqual([[[4, 4]], 4]);
    expect(after([1, 1, 1, 1, 1, 1])).toEqual([[[6, 6]], 6]);
    expect(after([base(3, 3), base(3, 3), base(3, 3), base(3, 3)])).toEqual([[[9, 3], [3, 3]], 9]);
    expect(after([base(2, 2), base(2, 2), 1, 1])).toEqual([[[4, 2], [2, 2]], 6]);
    expect(after([_, base(4, 2), base(4, 4)])).toEqual([[[4, 2], [4, 4]], 0]);
    expect(mode('any-base').isState({ ...stateWith(mode('any-base'), { '0,0': base(8, 3) }) })).toBe(false);
    expect(mode('any-base').isState({ ...stateWith(mode('any-base'), { '0,0': base(9, 3) }) })).toBe(true);
  });

  it('changes the size of a merge with every move', () => {
    const id = 'pairs-then-triples';
    const row = { '0,0': 1, '1,0': 1, '2,0': 1, '3,0': 2, '4,0': 2 };
    expect(swipeWith(id, row, { moves: 1 })).toMatchObject({ tiles: { '0,0': 3, '1,0': 2, '2,0': 2 }, gained: 3 });
    expect(stat(id, stateWith(mode(id), row, { moves: 0 }))).toBe('hai khối');
    expect(stat(id, stateWith(mode(id), row, { moves: 1 }))).toBe('ba khối');
    // A full board with pairs but no triples is lost in a move that needs triples.
    const full = Object.fromEntries(
      Array.from({ length: 36 }, (_unused, at) => {
        const [x, y] = [at % 6, Math.floor(at / 6)];
        return [`${x},${y}`, 2 ** (Math.floor(x / 2) * 2 + (y % 2) + 1)];
      }),
    );
    expect(mode(id).actions(stateWith(mode(id), full, { moves: 1 }))).toEqual([]);
    expect(mode(id).actions(stateWith(mode(id), full, { moves: 0 }))).toHaveLength(2);
  });

  it('caps sums at the next prime', () => {
    const state = stateWith(mode('prime-sums'), { '0,0': 7, '1,0': 2 });
    expect([stat('prime-sums', state, 0), stat('prime-sums', state, 1)]).toEqual(['7', '11']);
  });

  it('grows and drops the seeds of new tiles', () => {
    const id = 'divisors-evolving';
    const seedsAfter = (/** @type {any} */ contents, /** @type {number[]} */ seeds) => {
      const { gained, state } = swipeWith(id, contents, { seeds });
      return { gained, seeds: state.seeds };
    };
    expect(seedsAfter({ '0,0': 2, '1,0': 2, '2,0': 2, '3,0': 4 }, [2])).toEqual({ gained: 4, seeds: [2, 3] });
    expect(seedsAfter({ '1,0': 4 }, [2, 7])).toEqual({ gained: 7, seeds: [2] });
    // Dividing 24 by 4 first leaves 6, by 6 first 4 and then 1.
    expect(seedsAfter({ '0,0': 12, '1,0': 12 }, [4, 6])).toEqual({ gained: 12, seeds: [4, 6] });
    // Both sums are divided by the seeds from before the move.
    expect(seedsAfter({ '0,0': 2, '1,0': 4, '0,1': 3, '1,1': 6 }, [2])).toEqual({ gained: 5, seeds: [2, 3, 9] });
    expect(kinds(spawned(id, { '1,0': 30 }, { seeds: [2, 3, 5] }))).toEqual([2, 3, 5]);
  });

  it('marks tiles with their prime divisors', () => {
    const id = 'common-factor';
    const { tiles } = mode(id).view(stateWith(mode(id), { '0,0': 12, '1,0': 18, '2,0': 42, '3,0': 1 }));
    expect(tiles.map(({ note }) => note)).toEqual(['2·3', '2·3', '2·3·7', '']);
    expect(tiles[0].look).toBe(tiles[1].look);
    expect(tiles[0].look).not.toBe(tiles[2].look);
  });
});

describe('saved games', () => {
  // A saved game with one number, or two, that may or may not be possible.
  const isSaved = (/** @type {string} */ id, /** @type {any} */ contents, /** @type {any} */ fields = {}) =>
    mode(id).isState(stateWith(mode(id), contents, fields));

  it.each([
    ['fibonacci-2584', 5527939700884757 + 8944394323791464],
    ['narayana-2745', 11351939356274688],
    ['tribonacci-1705', 15832480722303616],
    ['pell-2378', 10181446324101388],
  ])('%s holds no number too large to be exact', (id, value) => {
    expect(isSaved(id, { '0,0': 1 })).toBe(true);
    expect(isSaved(id, { '0,0': value })).toBe(false);
  });

  it('needs seeds that divide a tile, so that there is always one to draw', () => {
    expect(isSaved('divisors-evolving', { '1,0': 6 }, { seeds: [2, 3] })).toBe(true);
    expect(isSaved('divisors-evolving', { '1,0': 5 }, { seeds: [2] })).toBe(false);
    expect(isSaved('divisors-evolving', { '1,0': 6 }, { seeds: [2, 5] })).toBe(false);
  });

  it('refuses primes for which the next one cannot be found', () => {
    expect(isSaved('prime-sums', { '1,0': 997 })).toBe(true);
    // The largest prime among the exact numbers has no exact next one.
    expect(isSaved('prime-sums', { '1,0': 9007199254740881 })).toBe(false);
  });

  it('announces only tiles that can be dealt', () => {
    const isDealt = (/** @type {number[]} */ next) => isSaved('one-step-threes', { '1,0': 1 }, { next });
    expect([[1], [2], [3], [6], [6, 12], [6, 12, 24], [192, 384, 768]].map(isDealt)).not.toContain(false);
    expect([[], [12288], [1, 2, 3], [6, 6], [3, 6], [6, 24], [768, 1536], [6, 12, 24, 48]].map(isDealt)).not.toContain(true);
  });
});

describe('triples and pairs in one line', () => {
  it.each([
    // From the same tile the triple goes first.
    ['tribonacci-1705', [1, 1, 2, _, _], [4, _, _, _, _]],
    ['powers-of-six', [6, 6, 6, 6, 6], [18, 12, _, _, _]],
    ['prime-sums', [2, 3, 2, 5], [7, 5, _, _]],
    // A pair nearer the wall goes before a triple behind it.
    ['tribonacci-1705', [1, 1, 1, 2, _], [2, 1, 2, _, _]],
    ['pell-2378', [1, 1, 2, 2, _], [2, 2, 2, _, _]],
    ['powers-of-ten', [10, 10, 20, 20, _], [20, 20, 20, _, _]],
    ['factorials-5040', [6, 18, 6, 6, 6], [24, 18, _, _, _]],
  ])('%s: %j', (id, line, after) => {
    const cells = rowCells(0, line.length);
    expect(swipeLine(mode(id), cells, line, 'left')?.line).toEqual(after);
  });

  it('is told with the example that shows it', () => {
    expect(mode('powers-of-ten').rules.join(' ')).toContain('1, 1, 2, 2 thành 2, 2, 2');
    for (const { id, rules } of merges) expect(rules.join(' '), id).not.toContain('Khi cả nhóm ba lẫn nhóm hai');
  });
});
