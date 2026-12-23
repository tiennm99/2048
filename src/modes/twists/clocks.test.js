import { describe, expect, it } from 'vitest';
import modes from './clocks.js';
import { added, board, find, play, stateWith, STUCK, valuesOf } from './twists-kit.js';

/** @typedef {import('../contract.js').Mode} Mode */

/** @type {(mode: Mode, state: any, ticks: number) => any} */
const wait = (mode, state, ticks) => Array.from({ length: ticks }).reduce((now) => play(mode, now, { type: 'tick' }), state);

/** A swipe to the left leaves one gap, and any new tile there jams the board. */
const LAST = board([[null, 32, 16, 64], [16, 8, 32, 8], ...STUCK.slice(2)]);

describe('time-rush', () => {
  const mode = find(modes, 'time-rush');

  it('ends after a minute with the score it has', () => {
    const start = stateWith(mode, { '0,0': 2, '1,0': 2 }, { score: 40 });
    const late = wait(mode, start, 599);
    expect(late.over).toBe(false);
    expect(mode.view(late).stats).toEqual([{ label: 'Còn lại', value: '0,1 giây' }]);
    const end = wait(mode, late, 1);
    expect(end).toMatchObject({ over: true, won: false, score: 40 });
    expect(mode.play(end, { type: 'dir', dir: 'left' })).toBeNull();
  });

  it('ends at once without a move, and goes on after 2048', () => {
    expect(play(mode, stateWith(mode, LAST, { left: 200 }), 'left')).toMatchObject({ over: true, left: 200 });
    expect(play(mode, stateWith(mode, { '0,0': 1024, '1,0': 1024 }), 'left')).toMatchObject({ over: false, won: false });
  });
});

describe('speedrun', () => {
  const mode = find(modes, 'speedrun');

  it('stops the clock when 512 is made', () => {
    const late = wait(mode, stateWith(mode, { '0,0': 256, '1,0': 256 }), 1924);
    const end = play(mode, late, 'left');
    expect(end).toMatchObject({ over: true, won: true, score: 1924 });
    expect(mode.scoreText?.(end.score)).toBe('3:12,4');
    expect(mode.play(end, { type: 'tick' })).toBeNull();
  });

  it('writes its score as a time, once', () => {
    expect(mode.scoreName).toBe('Thời gian');
    expect([0, 9, 600, 5999, 36000].map((score) => mode.scoreText?.(score))).toEqual(['0:00,0', '0:00,9', '1:00,0', '9:59,9', '60:00,0']);
    expect(mode.view(mode.newGame(1)).stats).toBeUndefined();
  });

  it('gives no points for merges and fails without a move', () => {
    expect(play(mode, stateWith(mode, { '0,0': 2, '1,0': 2 }), 'left').score).toBe(0);
    expect(play(mode, stateWith(mode, LAST), 'left')).toMatchObject({ over: true, won: false });
  });
});

describe('merge-for-time', () => {
  const mode = find(modes, 'merge-for-time');

  it('adds two seconds for every merge of eights or more', () => {
    const start = stateWith(mode, board([[8, 8, 4, 4]]));
    expect(start.left).toBe(150);
    expect(play(mode, start, 'left')).toMatchObject({ score: 24, left: 170 });
    expect(play(mode, stateWith(mode, board([[8, 8, 16, 16]])), 'left').left).toBe(190);
    expect(play(mode, stateWith(mode, { '0,0': 2, '1,0': 2 }), 'left')).toMatchObject({ score: 4, left: 150 });
  });

  it('ends after 15 seconds without merges', () => {
    const start = stateWith(mode, { '0,0': 2 });
    expect(wait(mode, start, 149).over).toBe(false);
    expect(wait(mode, start, 150).over).toBe(true);
  });
});

describe('ticking-spawns', () => {
  const mode = find(modes, 'ticking-spawns');

  it('adds a tile after a second and then a little faster', () => {
    const start = stateWith(mode, { '0,0': 2 });
    expect(wait(mode, start, 9).tiles).toHaveLength(1);
    const one = wait(mode, start, 10);
    expect(one.tiles).toHaveLength(2);
    expect(one).toMatchObject({ drops: 1, waited: 0 });
    expect(mode.view({ ...one, drops: 5 }).stats?.[1]).toEqual({ label: 'Nhịp', value: '0,99 giây' });
    expect(wait(mode, one, 10).waited).toBeCloseTo(1000 - 998);
  });

  it('counts anew after a move but not after a refused one', () => {
    const almost = wait(mode, stateWith(mode, { '0,0': 2 }), 9);
    expect(mode.play(almost, { type: 'dir', dir: 'left' })).toBeNull();
    const moved = play(mode, almost, 'right');
    expect(added(almost, moved)).toHaveLength(1);
    expect(moved.waited).toBe(0);
    expect(wait(mode, moved, 9).tiles).toHaveLength(moved.tiles.length);
  });

  it('is lost when a tile finds no cell, even with a pair left', () => {
    const full = stateWith(mode, board([[8, 8, 32, 64], ...STUCK.slice(1)]));
    const end = wait(mode, full, 10);
    expect(end).toMatchObject({ over: true, won: false });
    expect(Object.keys(valuesOf(end))).toHaveLength(16);
    expect(mode.isState(end)).toBe(true);
  });
});
