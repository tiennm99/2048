import { describe, expect, it } from 'vitest';
import { swipe, swipeLine } from '../core/test-kit.js';
import modes from './motion.js';
import { added, board, find, play, ROW, stateWith, STUCK, valuesOf } from './twists-kit.js';

/** @type {(id: string, line: (number | null)[], dir?: string) => ReturnType<typeof swipeLine>} */
const row = (id, line, dir = 'left') => swipeLine(find(modes, id), ROW, line, dir);

describe('diagonal-4x4', () => {
  const mode = find(modes, 'diagonal-4x4');

  it('merges along the diagonals only', () => {
    const upLeft = swipe(mode, stateWith(mode, { '0,0': 2, '2,2': 2, '3,3': 4, '3,0': 2 }), 'up-left');
    expect(upLeft).toMatchObject({ tiles: { '0,0': 4, '1,1': 4, '3,0': 2 }, gained: 4 });
    const upRight = swipe(mode, stateWith(mode, { '0,3': 2, '1,2': 2, '0,0': 4 }), 'up-right');
    expect(upRight).toMatchObject({ tiles: { '3,0': 4, '0,0': 4 }, gained: 4 });
    expect(mode.play(stateWith(mode, { '1,0': 2 }), { type: 'dir', dir: 'left' })).toBeNull();
  });

  it('tints the half of the board a tile stays on', () => {
    const { cells } = mode.view(mode.newGame(1));
    const marked = cells.filter(({ kind }) => kind === 'mark').map(({ id }) => id);
    expect(marked).toHaveLength(8);
    for (const lines of [['0,0', '1,1', '2,2', '3,3'], ['3,0', '2,1', '1,2', '0,3']]) {
      expect(new Set(lines.map((id) => marked.includes(id))).size).toBe(1);
    }
  });
});

describe('eight-way-4x4', () => {
  it('slides straight and diagonally', () => {
    const mode = find(modes, 'eight-way-4x4');
    expect(swipe(mode, stateWith(mode, { '0,0': 2, '3,3': 2 }), 'down-right')).toMatchObject({ tiles: { '3,3': 4 }, gained: 4 });
    expect(row('eight-way-4x4', [2, 2, null, null])).toEqual({ line: [4, null, null, null], gained: 4 });
    expect(mode.directions).toHaveLength(8);
  });
});

describe('falling-down', () => {
  const mode = find(modes, 'falling-down');
  /** @type {(cells: Record<string, number>, dir: string) => { state: any, frames: any[], falls: number }} */
  const drop = (cells, dir) => {
    const before = stateWith(mode, cells);
    const { state, frames } = /** @type {any} */ (mode.play(before, { type: 'dir', dir }));
    return { state, frames, falls: added(before, state).length };
  };

  it('slides, adds a tile, falls and adds another', () => {
    const { state, frames, falls } = drop({ '1,0': 2, '3,0': 2 }, 'left');
    expect(frames[0].tiles).toMatchObject([{ cell: '0,0', text: '4' }]);
    expect(frames[1].tiles).toHaveLength(2);
    expect(falls).toBe(2);
    // The tile that came between the steps may have been under it, in its column.
    const merged = state.tiles.find((/** @type {any} */ { key }) => key === 1);
    expect(['0,3', '0,2']).toContain(merged.cell);
    expect(state.score).toBeGreaterThanOrEqual(4);
  });

  it('merges a tile in both steps', () => {
    const scores = Array.from({ length: 40 }, (_, rng) => {
      const before = stateWith(mode, { '1,0': 2, '3,0': 2, '0,3': 4 }, { rng });
      const after = play(mode, before, 'left');
      return { score: after.score, value: valuesOf(after)['0,3'] };
    });
    expect(scores).toContainEqual({ score: 12, value: 8 });
  });

  it('does not promise that a merged tile rests for the whole move', () => {
    const text = mode.rules.join(' ');
    expect(text).not.toContain('không gộp thêm trong lượt đó');
    expect(text).toContain('có thể gộp lần nữa ở bước rơi');
  });

  it('counts a swipe that only makes tiles fall, with one new tile', () => {
    const { state, falls } = drop({ '0,0': 2 }, 'left');
    expect(valuesOf(state)['0,3']).toBe(2);
    expect(falls).toBe(1);
    expect(mode.play(stateWith(mode, { '0,3': 2 }), { type: 'dir', dir: 'left' })).toBeNull();
    expect(mode.play(stateWith(mode, { '0,3': 2 }), { type: 'dir', dir: 'down' })).toBeNull();
  });

  it('ends on a full board without pairs', () => {
    // The swipe leaves one gap, any new tile there jams the board, and then nothing can fall.
    const before = stateWith(mode, board([[null, 32, 16, 64], [16, 8, 32, 8], ...STUCK.slice(2)]));
    const after = play(mode, before, 'left');
    expect(added(before, after)).toHaveLength(1);
    expect(after.over).toBe(true);
  });
});

describe('ripple-slide', () => {
  it.each([
    [[2, 2, 2, null], [2, 4, null, null], 4],
    [[2, 2, 2, 2], [4, null, 4, null], 8],
    [[null, 2, null, 4], [2, null, 4, null], 0],
    [[null, 2, 2, null], [null, 4, null, null], 4],
    [[4, 2, 2, null], [4, 4, null, null], 4],
  ])('left %j gives %j', (from, to, gained) => {
    expect(swipeLine(find(modes, 'ripple-slide'), ROW, from, 'left')?.line).toEqual(to);
    const mode = find(modes, 'ripple-slide');
    const state = stateWith(mode, board([from]));
    expect(play(mode, state, 'left').score).toBe(gained);
  });

  it('is the mirror image to the right', () => {
    expect(row('ripple-slide', [null, 2, 2, 2], 'right')).toEqual({ line: [null, null, 4, 2], gained: 4 });
  });
});

describe('chain-merge', () => {
  it.each([
    [[4, 2, 2, null], [8, null, null, null], 12],
    [[2, 2, 2, 2], [8, null, null, null], 16],
    [[8, 4, 2, 2], [16, null, null, null], 28],
    [[2, 2, 4, 2], [8, 2, null, null], 12],
  ])('left %j gives %j', (from, to, gained) => {
    expect(row('chain-merge', from)).toEqual({ line: to, gained });
  });
});

describe('double-tap', () => {
  const mode = find(modes, 'double-tap');

  it('merges on every second swipe in the same direction', () => {
    const packed = swipe(mode, stateWith(mode, { '0,0': 2, '2,0': 2 }, { ready: 'up' }), 'left');
    expect(packed).toMatchObject({ tiles: { '0,0': 2, '1,0': 2 }, gained: 0, state: { ready: 'left' } });
    const merged = swipe(mode, stateWith(mode, { '0,0': 2, '1,0': 2 }, { ready: 'left' }), 'left');
    expect(merged).toMatchObject({ tiles: { '0,0': 4 }, gained: 4, state: { ready: null } });
  });

  it('remembers a swipe that changes nothing, without a new tile', () => {
    const first = swipe(mode, stateWith(mode, board([[2, 2, 4, null]]), { ready: 'left' }), 'left');
    expect(first).toMatchObject({ tiles: { '0,0': 4, '1,0': 4 }, gained: 4, state: { ready: null } });
    const before = stateWith(mode, board([[4, 4, null, null]]), { ready: null });
    const third = play(mode, before, 'left');
    expect(valuesOf(third)).toEqual({ '0,0': 4, '1,0': 4 });
    expect(third).toMatchObject({ ready: 'left', score: 0 });
    const fourth = play(mode, third, 'left');
    expect(valuesOf(fourth)['0,0']).toBe(8);
    expect(fourth.score).toBe(8);
  });

  it('ends only when the board is full without pairs', () => {
    const paired = board([[8, 8, 32, 64], ...STUCK.slice(1)]);
    expect(play(mode, stateWith(mode, paired), 'left').over).toBe(false);
    expect(play(mode, stateWith(mode, board(STUCK)), 'left').over).toBe(true);
  });
});

describe('no-repeat', () => {
  const mode = find(modes, 'no-repeat');

  it('locks the last direction for one move', () => {
    const state = play(mode, stateWith(mode, { '1,1': 2, '2,2': 4 }), 'left');
    expect(mode.play(state, { type: 'dir', dir: 'left' })).toBeNull();
    expect(mode.view(state).note).toBe('Hướng đang khóa: trái.');
    const next = play(mode, state, 'right');
    expect(mode.actions(next)).not.toContainEqual({ type: 'dir', dir: 'right' });
    expect(mode.actions(next)).toContainEqual({ type: 'dir', dir: 'left' });
  });

  it('is lost when only the locked direction is left', () => {
    // The gaps are all on the left, and nothing can merge.
    const jammed = stateWith(mode, board([[null, 8, 16, 8], [null, 16, 8, 16], [null, 8, 16, 8], [null, 16, 8, 16]]), { locked: 'left' });
    expect(mode.actions(jammed)).toEqual([]);
    expect(mode.isState({ ...jammed, over: true })).toBe(true);
    expect(mode.isState({ ...jammed, over: false })).toBe(false);
  });
});

describe('pass-allowed', () => {
  const mode = find(modes, 'pass-allowed');
  /** @type {import('../contract.js').Action} */
  const pass = { type: 'tool', tool: 'pass' };

  it('adds a tile and leaves the others where they are', () => {
    const before = stateWith(mode, { '1,1': 2, '2,2': 4 });
    const after = play(mode, before, pass);
    expect(valuesOf(after)).toMatchObject({ '1,1': 2, '2,2': 4 });
    expect(added(before, after)).toHaveLength(1);
    expect(after).toMatchObject({ score: 0, moves: before.moves });
  });

  it('needs an empty cell', () => {
    const full = stateWith(mode, board([[8, 8, 32, 64], ...STUCK.slice(1)]));
    expect(mode.play(full, pass)).toBeNull();
    expect(mode.view(full).tools).toMatchObject([{ id: 'pass', enabled: false }]);
  });
});
