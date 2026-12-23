import { describe, expect, it } from 'vitest';
import {
  CORNER_WAYS,
  DIAGONAL_WAYS,
  FOUR_WAYS,
  gridBoard,
  hexagonCells,
  hexBoard,
  isJammed,
  joinBoards,
  neighbours,
  rectBoard,
  rememberBoard,
  SIX_WAYS,
  spaceBoard,
  torusBoard,
  triangleBoard,
} from './boards.js';
import { isBagOf, isPowerOfTwo } from './checks.js';
import { ladderFace, numberFace, numberText } from './face.js';
import { anyOrder, equalRun, equalTiles, packing } from './recipes.js';
import { chance, drawBag, pick, random, randomInt, shuffle, weighted } from './rng.js';
import { newTilesText, oddsText } from './rules-text.js';
import { makeSlideMode } from './slide.js';
import { rowCells, stateWith, swipe, swipeLine } from './test-kit.js';

const _ = null;
const DRAWS = 4000;
const ROW = rowCells(0, 4);
const DESCRIPTION = {
  id: 'test',
  group: /** @type {const} */ ('other'),
  name: 'Thử',
  tagline: 'Thử',
  rules: ['Một.', 'Hai.'],
  goal: '2048',
  sources: [],
};
const make = (/** @type {Partial<import('./slide.js').SlideDefinition>} */ rules = {}) =>
  makeSlideMode({ ...DESCRIPTION, board: rectBoard(4, 4), ...rules });

describe('random draws', () => {
  it('advance only the generator of their holder and repeat from the same seed', () => {
    const run = () => {
      const holder = { rng: 7 };
      return [random(holder), pick(holder, ['a', 'b', 'c']), shuffle(holder, [1, 2, 3, 4]), chance(holder, 0.5), holder.rng];
    };
    expect(run()).toEqual(run());
  });

  it('stay in range and are even', () => {
    const holder = { rng: 1 };
    const counts = [0, 0, 0, 0];
    for (let draw = 0; draw < DRAWS; draw += 1) counts[randomInt(holder, 3, 6) - 3] += 1;
    for (const count of counts) expect(Math.abs(count / DRAWS - 0.25)).toBeLessThan(0.03);
  });

  it('follow weights and never give an item of weight 0', () => {
    const holder = { rng: 1 };
    const items = Array.from({ length: DRAWS }, () =>
      weighted(holder, [
        ['never', 0],
        ['often', 9],
        ['rarely', 1],
        ['last', 0],
      ]),
    );
    expect(new Set(items)).toEqual(new Set(['often', 'rarely']));
    expect(Math.abs(items.filter((item) => item === 'rarely').length / DRAWS - 0.1)).toBeLessThan(0.02);
  });

  it('shuffle keeps every item and reaches every order', () => {
    const holder = { rng: 1 };
    const orders = new Set(Array.from({ length: 200 }, () => String(shuffle(holder, [1, 2, 3]))));
    expect(orders.size).toBe(6);
  });

  it('empty a bag before filling it again', () => {
    const items = [1, 1, 2, 3];
    const holder = { rng: 1, bag: [] };
    for (let round = 0; round < 3; round += 1) {
      const drawn = items.map(() => drawBag(holder, 'bag', items));
      expect(drawn.sort()).toEqual(items);
      expect(holder.bag).toEqual([]);
    }
  });
});

describe('checks', () => {
  it('know what a bag can hold', () => {
    const check = isBagOf([1, 1, 2]);
    expect([[], [1, 1], [2, 1, 1]].every(check)).toBe(true);
    expect([[2, 2], [3], 'x', null].some(check)).toBe(false);
  });

  it('know the classic values', () => {
    expect([2, 4, 2 ** 52].every(isPowerOfTwo)).toBe(true);
    expect([1, 0, 3, -2, 2.5, '2', null, 2 ** 60].some(isPowerOfTwo)).toBe(false);
  });
});

describe('faces', () => {
  it('write numbers short', () => {
    const texts = [0, 1, 2048, 16384, 2 ** 20, 2584, 59049, 177147, 1234567, 28e9, -64, 0.5, 1 / 512, 1.5].map(numberText);
    expect(texts).toEqual([
      '0', '1', '2048', '16K', '1M', '2584', '59049', '177K', '1,2M', '28G', '−64', '1/2', '1/512', '1,5',
    ]);
  });

  it('step the colour by doubling or by place in a list', () => {
    expect([1, 2, 4, 2048, -8, 0].map((value) => numberFace(value).look)).toEqual([0, 0, 1, 10, 2, 0]);
    expect([1, 3, 5, 8].map((value) => ladderFace([1, 3, 5])({ value }).look)).toEqual([0, 1, 2, 3]);
  });
});

describe('texts', () => {
  it('tell the odds in percent', () => {
    expect(oddsText([[2, 1]])).toBe('luôn mang số 2');
    expect(oddsText([[2, 2], [4, 1]])).toBe('mang số 2 (66,67%) hoặc 4 (33,33%)');
    expect(newTilesText(2, 3, [[2, 90], [4, 10]])).toContain('3 khối mới hiện ở ô trống ngẫu nhiên, mỗi khối mang số 2 (90%) hoặc 4 (10%).');
  });
});

describe('boards', () => {
  const space = spaceBoard(2, 3, [{ size: 4, ways: ['Trước', 'Sau'], keys: ['q', 'e'] }], ([z]) => ({ column: z, row: 0 }));
  it.each([
    ['rectangle', rectBoard(5, 3, { blocked: ['1,1'], directions: [...FOUR_WAYS, ...DIAGONAL_WAYS] })],
    ['holes', rectBoard(5, 5, { has: (x, y) => (x * y) % 3 !== 1 })],
    ['hexagon', hexBoard(hexagonCells(4), { blocked: ['0,0'], directions: [...SIX_WAYS, ...CORNER_WAYS] })],
    ['triangle', triangleBoard(5)],
    ['space', space],
    ['torus', torusBoard(4, () => 0, () => 3)],
    ['pair', joinBoards([{ name: 'a', label: 'A', board: rectBoard(2, 2) }, { name: 'b', label: 'B', board: rectBoard(3, 3) }])],
  ])('%s: every open cell is on one line of each direction, and opposite lines are reversed', (_name, board) => {
    expect(Object.keys(board.lines)).toEqual(expect.arrayContaining(board.directions.map(({ id }) => id)));
    const sorted = (/** @type {string[][]} */ lines) => lines.map(String).sort();
    for (const { id, angle } of board.directions) {
      expect(board.lines[id].flat().sort()).toEqual([...board.open].sort());
      const opposite = board.directions.find((other) =>
        angle === null ? other.id[0] === id[0] && other.id !== id : other.angle === (angle + 180) % 360,
      );
      expect(sorted(board.lines[opposite?.id ?? ''])).toEqual(sorted(board.lines[id].map((line) => line.toReversed())));
    }
  });

  it.each([
    ['square', rectBoard(3, 3, { directions: [...FOUR_WAYS, ...DIAGONAL_WAYS] })],
    ['hexagon', hexBoard(hexagonCells(3), { directions: [...SIX_WAYS, ...CORNER_WAYS] })],
    ['triangle', triangleBoard(4)],
  ])('%s: tiles move on screen the way they are swiped', (_name, board) => {
    const cells = new Map(board.cells.map((cell) => [cell.id, cell]));
    for (const { id, angle } of board.directions) {
      for (const line of board.lines[id].filter(({ length }) => length > 2)) {
        // Triangles zigzag, so only every other cell lies exactly in the direction.
        const [to, , from] = line.map((cell) => /** @type {any} */ (cells.get(cell)));
        const seen = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
        expect(((seen - Number(angle) + 540) % 360) - 180).toBeCloseTo(0, 5);
      }
    }
  });

  it('start a new line after a block or a hole', () => {
    expect(rectBoard(5, 1, { blocked: ['2,0'] }).lines.left).toEqual([['0,0', '1,0'], ['3,0', '4,0']]);
    expect(rectBoard(5, 1, { has: (x) => x !== 1 }).lines.right).toEqual([['0,0'], ['4,0', '3,0', '2,0']]);
  });

  it('fit cells with negative coordinates', () => {
    const board = gridBoard([[-1, 0], [0, 0], [0, 2]]);
    expect([board.width, board.height, board.cells[0].x, board.cells[2].y]).toEqual([2, 3, 0.5, 2.5]);
  });

  it('follow the strips of a triangle', () => {
    expect(triangleBoard(4).lines['up-right']).toContainEqual(['0,0', '1,1', '1,0', '2,1', '2,0', '3,1', '3,0']);
    expect(triangleBoard(4).lines['up-left']).toContainEqual(['0,0', '1,1', '1,2', '2,3', '2,4', '3,5', '3,6']);
  });

  it('know neighbours and when nothing can move', () => {
    const near = neighbours(rectBoard(2, 2));
    const tiles = (/** @type {number[]} */ ...values) => values.map((value, index) => ({ cell: `${index % 2},${index >> 1}`, value }));
    expect(near.get('0,0')?.sort()).toEqual(['0,1', '1,0']);
    expect(isJammed(near, tiles(2, 4, 4, 2))).toBe(true);
    expect(isJammed(near, tiles(2, 4, 2, 8))).toBe(false);
    expect(isJammed(near, tiles(2, 4, 8))).toBe(false);
  });

  it('are built once for a field value', () => {
    let built = 0;
    const boardOf = rememberBoard((/** @type {string[]} */ blocked) => {
      built += 1;
      return rectBoard(2, 2, { blocked });
    });
    const field = ['0,0'];
    expect(boardOf(field)).toBe(boardOf(field));
    expect(built).toBe(1);
  });
});

describe('recipes', () => {
  const line = (/** @type {import('./recipes.js').Recipe[]} */ recipes, /** @type {(number | null)[]} */ values) =>
    swipeLine(make({ recipes, isValue: () => true }), ROW, values, 'left');

  it('try the first recipe first', () => {
    const triples = equalTiles(3);
    expect(line([triples, equalTiles()], [2, 2, 2, 2])?.line).toEqual([6, 2, _, _]);
    expect(line([equalTiles(), triples], [2, 2, 2, 2])?.line).toEqual([4, 4, _, _]);
  });

  it('can take a whole run, or refuse it', () => {
    const run = equalRun((value, { length }) => (length === 4 ? null : value * length));
    expect(line([run], [3, 3, 3, 1])).toEqual({ line: [9, 1, _, _], gained: 9 });
    // From the second tile on, the rest of a refused run is a run of its own.
    expect(line([run], [3, 3, 3, 3])).toEqual({ line: [3, 9, _, _], gained: 9 });
  });

  it('can ignore the order', () => {
    const sum = anyOrder(3, ([a, b, c]) => (a + b === c ? c * 2 : null));
    expect(line([sum], [3, 1, 2, 9])?.line).toEqual([6, 9, _, _]);
  });

  it('can leave several tiles or none', () => {
    expect(line([equalTiles(3, (value) => [value * 2, value])], [5, 5, 5, 1])).toEqual({ line: [10, 5, 1, _], gained: 15 });
    expect(line([equalTiles(2, () => [])], [5, 5, 1, _])).toEqual({ line: [1, _, _, _], gained: 0 });
  });

  it('refuse a result that is too large to be exact', () => {
    const mode = make();
    const top = 2 ** 52;
    expect(mode.actions(stateWith(mode, { '0,0': top, '1,0': top })).map((action) => 'dir' in action && action.dir)).toEqual([
      'right',
      'down',
    ]);
  });
});

describe('a sliding mode', () => {
  it('plays classic 2048 when nothing else is said', () => {
    const mode = make({ target: 8 });
    const state = stateWith(mode, { '1,0': 2, '3,0': 2, '0,1': 4 });
    const result = /** @type {any} */ (mode.play(state, { type: 'dir', dir: 'left' }));
    expect(result.frames).toHaveLength(2);
    expect(result.frames[0]).toEqual({
      tiles: [
        { key: 1, cell: '0,0', text: '4', look: 1 },
        { key: 3, cell: '0,1', text: '4', look: 1 },
      ],
      gone: [{ key: 2, cell: '0,0' }],
      gains: [{ cell: '0,0', text: '+4' }],
    });
    expect(result.frames[1].tiles).toHaveLength(3);
    expect(result.state).toMatchObject({ score: 4, moves: 1, nextId: 5, won: false, over: false });
  });

  it('runs its hooks in order and shows effects in the second step', () => {
    /** @type {string[]} */
    const calls = [];
    const mode = make({
      slide: (turn) => {
        calls.push('slide');
        return turn.slide();
      },
      beforeSpawn: (turn) => {
        calls.push(`before ${turn.state.tiles.length}`);
        turn.remove(turn.state.tiles[0]);
      },
      spawn: (turn) => {
        calls.push(`spawn ${turn.state.tiles.length}`);
        return 2;
      },
      afterSpawn: (turn) => {
        calls.push(`after ${turn.state.tiles.length}`);
        const [tile] = turn.state.tiles;
        turn.change(tile, { value: 16 });
        turn.gain(tile.cell, -3);
      },
    });
    const state = stateWith(mode, { '1,0': 8 });
    calls.length = 0;
    const result = /** @type {any} */ (mode.play(state, { type: 'dir', dir: 'left' }));
    expect(calls.slice(0, 4)).toEqual(['slide', 'before 1', 'spawn 0', 'after 2']);
    expect(result.frames[1].gone).toEqual([{ key: 1, cell: '0,0' }]);
    expect(result.frames[1].gains[0].text).toBe('−3');
    expect(result.state.score).toBe(-3);
  });

  it('takes another line resolver', () => {
    // Every tile moves one cell at most, and nothing merges.
    const mode = make({
      resolve: (slots) => {
        const gap = slots.indexOf(null);
        return slots.flatMap((tile, index) => (tile ? [{ at: gap >= 0 && index > gap ? index - 1 : index, parts: [tile] }] : []));
      },
    });
    expect(swipeLine(mode, ROW, [2, _, _, 2], 'left')?.line).toEqual([2, _, 2, _]);
    expect(swipeLine(mode, ROW, [2, 2, 4, 8], 'left')).toBeNull();
  });

  it('merges tiles with tags and checks them', () => {
    const mode = make({
      recipes: [equalTiles(2, (value, [near, far]) => (near.colour === far.colour ? null : { value: value * 2, colour: 'red' }))],
      tags: { colour: (colour) => colour === 'red' || colour === 'blue' },
      table: [[{ value: 2, colour: 'red' }, 1], [{ value: 2, colour: 'blue' }, 1]],
      face: (tile) => ({ ...numberFace(tile.value), tone: tile.colour }),
    });
    const red = { value: 2, colour: 'red' };
    const blue = { value: 2, colour: 'blue' };
    expect(swipeLine(mode, ROW, [red, blue, red, red], 'left')?.line).toEqual([4, 2, 2, _]);
    const good = stateWith(mode, { '0,0': red });
    expect(mode.isState(good)).toBe(true);
    for (const tile of [{ value: 2 }, { value: 2, colour: 'green' }, { ...red, extra: 1 }, { value: 3, colour: 'red' }]) {
      expect(mode.isState(stateWith(mode, { '0,0': tile })), JSON.stringify(tile)).toBe(false);
    }
  });

  it('refuses tiles that cannot be there', () => {
    const mode = make({ board: rectBoard(4, 4, { blocked: ['3,3'] }) });
    const state = stateWith(mode, { '0,0': 2, '1,0': 4 });
    expect(mode.isState(state)).toBe(true);
    const [first, second] = state.tiles;
    for (const tiles of [
      [first, { ...second, cell: '9,9' }],
      [first, { ...second, cell: '3,3' }],
      [first, { ...second, cell: first.cell }],
      [first, { ...second, key: first.key }],
      [first, { ...second, key: state.nextId }],
      [first, { ...second, value: '4' }],
      [first, null],
    ]) {
      expect(mode.isState({ ...state, tiles }), JSON.stringify(tiles[1])).toBe(false);
    }
    expect(mode.isState({ ...state, surprise: 1 })).toBe(false);
  });

  it('keeps fields of its own and a board that follows from them', () => {
    const mode = make({
      board: ({ wide }) => rectBoard(wide ? 5 : 4, 4),
      directions: rectBoard(4, 4).directions,
      fields: {
        wide: { start: () => false, check: (wide) => typeof wide === 'boolean' },
        luck: { start: (holder) => randomInt(holder, 1, 6), check: (luck) => luck >= 1 && luck <= 6 },
      },
      beforeSpawn: (turn) => {
        turn.state.wide = true;
        turn.board = rectBoard(5, 4);
      },
      place: (_turn, empty) => empty.find((cell) => cell.startsWith('4,')) ?? empty[0],
      ends: (state) => state.moves >= 2,
      note: (state) => `Số ${state.luck}`,
    });
    const start = mode.newGame(3);
    expect(mode.view(start)).toMatchObject({ width: 4, note: expect.stringMatching(/^Số [1-6]$/) });
    const result = /** @type {any} */ (swipe(mode, stateWith(mode, { '3,3': 2 }), 'left'));
    expect(mode.view(result.state).width).toBe(5);
    expect(result.state.tiles[1].cell).toBe('4,0');
    expect(mode.isState(result.state)).toBe(true);
    expect(mode.isState({ ...result.state, luck: 7 })).toBe(false);
    expect(mode.isState({ ...result.state, wide: false })).toBe(false);
    const last = /** @type {any} */ (swipe(mode, result.state, 'right'));
    expect(last.state.over).toBe(true);
    expect([mode.actions(last.state), mode.play(last.state, { type: 'dir', dir: 'left' })]).toEqual([[], null]);
  });

  it('offers tools that are no moves', () => {
    const mode = make({
      fields: { erasers: { start: () => 1, check: (left) => left === 0 || left === 1 } },
      tools: [
        {
          id: 'erase',
          label: 'Xoá khối',
          key: 'x',
          picks: 1,
          count: (state) => state.erasers,
          targets: (state) => (state.erasers > 0 ? state.tiles.map((tile) => [tile.cell]) : []),
          use(turn, [cell]) {
            turn.state.erasers -= 1;
            turn.remove(/** @type {any} */ (turn.tileAt(cell)));
          },
        },
      ],
    });
    const state = stateWith(mode, { '0,0': 2, '1,0': 4 });
    expect(mode.view(state).tools).toEqual([{ id: 'erase', label: 'Xoá khối', enabled: true, count: 1, picks: 1, key: 'x' }]);
    expect(mode.play(state, { type: 'tool', tool: 'erase', cells: ['3,3'] })).toBeNull();
    expect(mode.play(state, { type: 'tool', tool: 'erase' })).toBeNull();
    const result = /** @type {any} */ (mode.play(state, { type: 'tool', tool: 'erase', cells: ['0,0'] }));
    expect(result.frames).toEqual([{ tiles: [{ key: 2, cell: '1,0', text: '4', look: 1 }], gone: [{ key: 1, cell: '0,0' }] }]);
    expect(result.state).toMatchObject({ moves: 0, erasers: 0 });
    expect(mode.view(result.state).tools?.[0].enabled).toBe(false);
    expect(mode.actions(result.state).every((action) => action.type === 'dir')).toBe(true);
  });

  it('is not over while a tool can help', () => {
    const jammed = Object.fromEntries(rectBoard(4, 4).open.map((cell, index) => [cell, 2 ** (index + 1)]));
    const withTool = make({ tools: [{ id: 'help', label: 'Giúp', targets: () => [[]], use: (turn) => turn.remove(turn.state.tiles[0]) }] });
    expect(withTool.isState(stateWith(withTool, jammed))).toBe(true);
    expect(withTool.play(stateWith(withTool, jammed), { type: 'tool', tool: 'help' })?.state.over).toBe(false);
    expect(make().isState(stateWith(make(), jammed))).toBe(false);
  });

  it('plays on chosen cells instead of directions', () => {
    const mode = make({
      input: 'place',
      cells: {
        targets: (state) => rectBoard(4, 4).open.filter((cell) => !state.tiles.some((tile) => tile.cell === cell)).map((cell) => [cell]),
        use(turn, [cell]) {
          turn.add(cell, 2);
          turn.snap();
          turn.slide(turn.board.lines.left);
        },
      },
    });
    const state = stateWith(mode, { '0,0': 2 });
    expect(mode.directions).toEqual([]);
    expect(mode.play(state, { type: 'dir', dir: 'left' })).toBeNull();
    const result = /** @type {any} */ (mode.play(state, { type: 'cells', cells: ['3,0'] }));
    expect(result.frames).toHaveLength(2);
    expect(result.state.tiles).toEqual([{ key: 1, cell: '0,0', value: 4 }]);
    expect(mode.play(state, { type: 'cells', cells: ['0,0'] })).toBeNull();
  });

  it('tests a choice of cells itself when there are too many to list', () => {
    /** @type {string[][]} */
    const asked = [];
    const mode = make({
      input: 'path',
      cells: {
        // Only one of the legal pairs is listed: that is enough to know that the game goes on.
        targets: (state) => (state.tiles.length > 1 ? [state.tiles.slice(0, 2).map((tile) => tile.cell)] : []),
        allows(state, chosen) {
          asked.push(chosen);
          return chosen.length === 2 && chosen[0] !== chosen[1] && chosen.every((cell) => state.tiles.some((tile) => tile.cell === cell));
        },
        use(turn, chosen) {
          const parts = chosen.map((cell) => /** @type {any} */ (turn.tileAt(cell)));
          turn.merge(parts, [chosen[1]], 8);
        },
      },
    });
    const state = stateWith(mode, { '0,0': 2, '1,0': 2, '2,0': 2 });
    expect(mode.actions(state)).toEqual([{ type: 'cells', cells: ['0,0', '1,0'] }]);
    const result = /** @type {any} */ (mode.play(state, { type: 'cells', cells: ['2,0', '0,0'] }));
    expect(result.state).toMatchObject({ score: 8, over: false });
    expect(result.state.tiles.map((/** @type {any} */ tile) => tile.cell).sort()).toEqual(['0,0', '1,0']);
    expect(mode.play(state, { type: 'cells', cells: ['0,0', '3,3'] })).toBeNull();
    expect(mode.play(state, { type: 'cells', cells: [] })).toBeNull();
    expect(asked).toContainEqual([]);
    const last = /** @type {any} */ (mode.play(result.state, { type: 'cells', cells: ['0,0', '1,0'] }));
    expect(last.state.over).toBe(true);
  });

  it('plays on chosen columns', () => {
    const isOpen = (/** @type {any} */ state, /** @type {number} */ column) =>
      !state.tiles.some((/** @type {any} */ tile) => tile.cell === `${column},0`);
    const mode = make({
      board: rectBoard(2, 2),
      input: 'columns',
      start: 0,
      columns: {
        targets: (state) => [0, 1].filter((column) => isOpen(state, column)),
        use(turn, column) {
          turn.state.moves += 1;
          turn.add(`${column},0`, 2);
          turn.snap();
          turn.slide(turn.board.lines.down);
        },
      },
    });
    const start = mode.newGame(1);
    expect(mode.directions).toEqual([]);
    expect(mode.actions(start)).toEqual([{ type: 'column', column: 0 }, { type: 'column', column: 1 }]);
    const first = /** @type {any} */ (mode.play(start, { type: 'column', column: 1 }));
    expect(first.frames).toHaveLength(2);
    expect(first.state.tiles).toEqual([{ key: 1, cell: '1,1', value: 2 }]);
    const second = /** @type {any} */ (mode.play(first.state, { type: 'column', column: 1 }));
    expect(second.state).toMatchObject({ score: 4, over: false, tiles: [{ cell: '1,1', value: 4 }] });
    const full = stateWith(mode, { '1,0': 2, '1,1': 4 });
    for (const column of [1, 2, -1, 0.5]) expect(mode.play(full, { type: 'column', column })).toBeNull();
    expect(mode.isState(stateWith(mode, { '0,0': 2, '1,0': 4 }, { over: true }))).toBe(true);
    // A mode without columns has none to choose.
    expect(make().play(make().newGame(1), { type: 'column', column: 0 })).toBeNull();
  });

  it('can refuse a saved game as a whole', () => {
    // Each tile alone is fine, but no two of them may be in the same row.
    const mode = make({ isSettled: ({ tiles }) => new Set(tiles.map((tile) => tile.cell.split(',')[1])).size === tiles.length });
    expect(mode.isState(stateWith(mode, { '0,0': 2, '0,1': 4 }))).toBe(true);
    expect(mode.isState(stateWith(mode, { '0,0': 2, '1,0': 4 }))).toBe(false);
    expect(make().isState(stateWith(make(), { '0,0': 2, '1,0': 4 }))).toBe(true);
  });

  it('shows walls that follow from the state, and none when none are given', () => {
    const wall = { x1: 1, y1: 0, x2: 1, y2: 1 };
    const mode = make({ walls: (state) => (state.moves > 0 ? [wall] : []) });
    const state = stateWith(mode, { '1,0': 2 });
    expect(mode.view(state).walls).toEqual([]);
    expect(mode.view(/** @type {any} */ (swipe(mode, state, 'left')).state).walls).toEqual([wall]);
    expect(make().view(state)).not.toHaveProperty('walls');
    expect(mode).not.toHaveProperty('walls');
  });

  it('passes on how its score is named and written', () => {
    const scoreText = (/** @type {number} */ score) => `${score} s`;
    expect(make({ scoreName: 'Thời gian', scoreText, lowIsBest: true })).toMatchObject({ scoreName: 'Thời gian', scoreText, lowIsBest: true });
    expect(make().scoreName).toBeUndefined();
  });

  it('keeps time in its state', () => {
    const mode = make({
      clock: 1000,
      fields: { left: { start: () => 3, check: (left) => Number.isInteger(left) && left >= 0 && left <= 3 } },
      tick(turn) {
        turn.state.left -= 1;
        if (turn.state.left === 1) turn.spawn();
      },
      ends: (state) => state.left === 0,
    });
    let state = mode.newGame(1);
    const frames = [];
    while (!state.over) {
      const result = /** @type {any} */ (mode.play(state, { type: 'tick' }));
      frames.push(result.frames.length);
      state = result.state;
    }
    expect(frames).toEqual([0, 1, 0]);
    expect(mode.play(state, { type: 'tick' })).toBeNull();
    expect(make().play(make().newGame(1), { type: 'tick' })).toBeNull();
  });

  it('tests the goal after the end, so that being stuck can win', () => {
    const mode = make({ board: rectBoard(2, 1, { directions: ['left', 'right'] }), start: 1, table: [[4, 1]], wins: (state) => state.over });
    const result = /** @type {any} */ (swipe(mode, stateWith(mode, { '0,0': 2 }), 'right'));
    expect(result.state).toMatchObject({ over: true, won: true });
  });

  it('can look one swipe ahead', () => {
    /** @type {any} */
    let seen;
    const mode = make({
      afterSpawn(turn) {
        turn.trial('down');
        seen ??= [turn.trial('right')?.state.tiles.length, turn.state.tiles.length, turn.trial('left')];
      },
      spawn: 0,
    });
    swipe(mode, stateWith(mode, { '0,0': 2, '1,0': 4 }), 'down');
    expect(seen).toEqual([2, 2, null]);
  });

  it('only packs with no recipes', () => {
    const mode = make({ slide: (turn) => turn.slide(undefined, packing([])) });
    expect(swipeLine(mode, ROW, [_, 2, 2, _], 'left')).toEqual({ line: [2, 2, _, _], gained: 0 });
  });
});
