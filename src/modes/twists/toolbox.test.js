import { describe, expect, it } from 'vitest';
import modes from './toolbox.js';
import { added, board, find, play, stateWith, STUCK, valuesOf } from './twists-kit.js';

/** @type {(id: string, ...cells: string[]) => import('../contract.js').Action} */
const tool = (id, ...cells) => ({ type: 'tool', tool: id, cells });

describe('toolbox', () => {
  const mode = find(modes, 'toolbox');
  const ALL = { undo: 2, swap: 2, teleport: 2, ring: 2, join: 2, sweep: 2, bomb: 2 };
  const NONE = { undo: 0, swap: 0, teleport: 0, ring: 0, join: 0, sweep: 0, bomb: 0 };
  /** @type {(cells: Record<string, number>, uses?: Record<string, number>, fields?: object) => any} */
  const withUses = (cells, uses = ALL, fields = {}) => stateWith(mode, cells, { uses, ...fields });

  it('starts with some tools', () => {
    const counts = mode.view(mode.newGame(1)).tools?.map(({ id, count }) => [id, count]);
    expect(counts).toEqual([
      ['undo', 2],
      ['swap', 1],
      ['teleport', 1],
      ['ring-forward', 1],
      ['ring-back', 1],
      ['join', 0],
      ['sweep', 0],
      ['bomb', 0],
    ]);
  });

  it('earns undo for 128, up to two', () => {
    const cells = { '0,0': 64, '1,0': 64 };
    expect(play(mode, withUses(cells, { ...NONE, undo: 1 }), 'left')).toMatchObject({ score: 128, uses: { undo: 2 } });
    expect(play(mode, withUses(cells), 'left').uses).toEqual(ALL);
  });

  it('earns the tool with the fewest uses for 256 and 512', () => {
    const quarter = { '0,0': 128, '1,0': 128 };
    expect(play(mode, withUses(quarter, { ...NONE, swap: 1, teleport: 1, ring: 1 }), 'left').uses).toMatchObject({ join: 1, swap: 1 });
    expect(play(mode, withUses(quarter, NONE), 'left').uses).toEqual({ ...NONE, swap: 1 });
    expect(play(mode, withUses({ '0,0': 256, '1,0': 256 }, { ...NONE, sweep: 1 }), 'left').uses).toMatchObject({ sweep: 1, bomb: 1 });
  });

  it('undoes a move once', () => {
    const before = withUses({ '0,0': 64, '1,0': 64, '3,3': 2 }, { ...NONE, undo: 1 });
    const moved = play(mode, before, 'left');
    expect(moved.uses.undo).toBe(2);
    const back = play(mode, moved, tool('undo'));
    // The use earned by the move is kept and the one spent is gone.
    expect(back).toMatchObject({ score: 0, rng: before.rng, moves: before.moves, tiles: before.tiles, past: null, uses: { ...NONE, undo: 1 } });
    expect(mode.play(back, tool('undo'))).toBeNull();
    expect(valuesOf(play(mode, back, 'left'))).toEqual(valuesOf(moved));
  });

  it('tells what the bomb and undo do differently', () => {
    const text = mode.rules.join(' ');
    expect(text).toContain('không làm hiện khối mới, trừ Bom');
    expect(text).toContain('số đồ nghề khác');
    expect(text).toContain('1 khối trong vùng');
  });

  it('undoes a tool and gives its use back', () => {
    const before = withUses({ '0,0': 8, '1,0': 2, '2,2': 4 });
    const swept = play(mode, before, tool('sweep', '1,0'));
    expect(swept.uses.sweep).toBe(1);
    const back = play(mode, swept, tool('undo'));
    expect(back.tiles).toEqual(before.tiles);
    expect(back.uses).toEqual({ ...ALL, undo: 1 });
  });

  it('swaps two tiles when there are more than two', () => {
    const after = play(mode, withUses({ '0,0': 8, '3,3': 2, '1,1': 4 }), tool('swap', '0,0', '3,3'));
    expect(valuesOf(after)).toEqual({ '3,3': 8, '0,0': 2, '1,1': 4 });
    expect(after).toMatchObject({ score: 0, moves: 0, uses: { swap: 1 } });
    expect(mode.play(withUses({ '0,0': 8, '3,3': 2 }), tool('swap', '0,0', '3,3'))).toBeNull();
  });

  it('moves a tile to an empty cell', () => {
    const state = withUses({ '0,0': 8, '3,3': 2 });
    expect(valuesOf(play(mode, state, tool('teleport', '0,0', '2,1')))).toEqual({ '2,1': 8, '3,3': 2 });
    expect(mode.play(state, tool('teleport', '0,0', '3,3'))).toBeNull();
    expect(mode.play(withUses({ '0,0': 8 }), tool('teleport', '0,0', '2,1'))).toBeNull();
  });

  it('turns the outer ring by a quarter', () => {
    const state = withUses({ '0,0': 2, '1,0': 4, '3,0': 8, '1,1': 16 });
    const turned = play(mode, state, tool('ring-forward'));
    expect(valuesOf(turned)).toEqual({ '3,0': 2, '3,1': 4, '3,3': 8, '1,1': 16 });
    expect(turned.uses.ring).toBe(1);
    expect(valuesOf(play(mode, turned, tool('ring-back')))).toEqual(valuesOf(state));
  });

  it('joins a tile into its neighbour without points', () => {
    const state = withUses({ '0,0': 8, '1,0': 64, '2,0': 64 });
    expect(play(mode, state, tool('join', '0,0', '1,0'))).toMatchObject({ score: 0, tiles: [{ cell: '1,0', value: 64 }, { cell: '2,0', value: 64 }] });
    const doubled = play(mode, state, tool('join', '1,0', '2,0'));
    expect(valuesOf(doubled)).toEqual({ '0,0': 8, '2,0': 128 });
    expect(doubled.uses).toEqual({ ...ALL, join: 1 });
    expect(mode.play(state, tool('join', '0,0', '2,0'))).toBeNull();
    expect(play(mode, withUses({ '0,0': 1024, '0,1': 1024 }), tool('join', '0,0', '0,1')).won).toBe(true);
  });

  it('removes every tile of a number', () => {
    const state = withUses({ '0,0': 2, '1,1': 4, '3,3': 2 });
    expect(valuesOf(play(mode, state, tool('sweep', '3,3')))).toEqual({ '1,1': 4 });
    expect(mode.play(withUses({ '0,0': 2, '1,1': 2 }), tool('sweep', '0,0'))).toBeNull();
  });

  it('clears the area of a bomb and leaves at least two tiles', () => {
    const state = withUses({ '0,0': 2, '1,1': 4, '2,2': 8, '3,3': 16 });
    const after = play(mode, state, tool('bomb', '1,1'));
    expect(valuesOf(after)['3,3']).toBe(16);
    expect(after.tiles).toHaveLength(2);
    const [fresh] = added(state, after);
    expect(fresh.cell.split(',').map(Number).some((at) => at === 3)).toBe(true);
    expect(mode.play(withUses({ '0,0': 2, '1,1': 4 }), tool('bomb', '0,0'))).toBeNull();
    expect(mode.play(withUses({ '0,0': 2, '1,0': 4, '0,1': 8 }), tool('bomb', '3,3'))).toBeNull();
  });

  it('goes on while a tool can free the board', () => {
    const last = board([[null, 32, 16, 64], [16, 8, 32, 8], ...STUCK.slice(2)]);
    expect(play(mode, withUses(last, NONE), 'left').over).toBe(true);
    expect(play(mode, withUses(last, { ...NONE, bomb: 1 }), 'left').over).toBe(false);
  });

  it('refuses a broken past', () => {
    const state = play(mode, withUses({ '1,0': 2, '1,1': 4 }), 'left');
    expect(mode.isState(state)).toBe(true);
    for (const past of [{}, { ...state.past, uses: {} }, { ...state.past, tiles: [{ key: 1, cell: '9,9', value: 2 }] }]) {
      expect(mode.isState({ ...state, past })).toBe(false);
    }
  });
});

describe('two-bombs', () => {
  const mode = find(modes, 'two-bombs');

  it('doubles one tile once', () => {
    const after = play(mode, stateWith(mode, { '0,0': 512, '1,0': 1024 }), tool('double', '0,0'));
    expect(valuesOf(after)).toEqual({ '0,0': 1024, '1,0': 1024 });
    expect(after).toMatchObject({ score: 0, moves: 0, won: false });
    expect(mode.play(after, tool('double', '0,0'))).toBeNull();
    expect(valuesOf(play(mode, after, 'left'))['0,0']).toBe(2048);
    expect(play(mode, stateWith(mode, { '0,0': 1024 }), tool('double', '0,0')).won).toBe(true);
  });

  it('erases one tile once', () => {
    const after = play(mode, stateWith(mode, { '0,0': 512, '1,0': 2, '2,0': 512 }), tool('erase', '1,0'));
    expect(valuesOf(after)).toEqual({ '0,0': 512, '2,0': 512 });
    expect(mode.play(after, tool('erase', '0,0'))).toBeNull();
  });

  it('ends only when both are used', () => {
    const last = board([[null, 32, 16, 64], [16, 8, 32, 8], ...STUCK.slice(2)]);
    expect(play(mode, stateWith(mode, last, { double: 0 }), 'left').over).toBe(false);
    expect(play(mode, stateWith(mode, last, { double: 0, erase: 0 }), 'left').over).toBe(true);
  });
});
