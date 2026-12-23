import { describe, expect, it } from 'vitest';
import { numberSnake } from './snake.js';

/**
 * Makes a game with a snake and loose tiles.
 * @param {[string, number][]} snake Cells and values from head to tail.
 * @param {Record<string, number>} [loose] Values of loose tiles by cell.
 * @param {Record<string, any>} [fields] Other fields.
 * @returns {any} The state.
 */
function game(snake, loose = {}, fields = {}) {
  const tiles = [...snake, ...Object.entries(loose)].map(([cell, value], index) => ({ key: index + 1, cell, value }));
  const body = snake.map((_, index) => index + 1);
  return { ...numberSnake.newGame(1), tiles, body, nextId: tiles.length + 1, ...fields };
}

/** @type {(state: any, dir: string) => any} */
const go = (state, dir) => numberSnake.play(state, { type: 'dir', dir })?.state;
/** @type {(state: any) => [string, number][]} Snake from head to tail. */
const snakeOf = ({ body, tiles }) =>
  body.map((/** @type {number} */ key) => {
    const { cell, value } = tiles.find((/** @type {any} */ tile) => tile.key === key);
    return [cell, value];
  });
const looseOf = (/** @type {any} */ { body, tiles }) => tiles.length - body.length;

describe('number-snake', () => {
  it('starts with one segment in the middle and seven loose tiles', () => {
    const state = /** @type {any} */ (numberSnake.newGame(5));
    expect(snakeOf(state)).toEqual([['5,5', 2]]);
    expect(looseOf(state)).toBe(7);
    expect(state.facing).toBe('right');
  });

  it('merges what it eats at the tail', () => {
    const next = go(game([['5,5', 2]], { '6,5': 2 }), 'right');
    expect(snakeOf(next)).toEqual([['6,5', 4]]);
    expect(next.score).toBe(2 + 4);
  });

  it('merges again and again', () => {
    const next = go(game([['5,5', 8], ['4,5', 4], ['3,5', 2]], { '5,4': 2 }), 'up');
    expect(snakeOf(next)).toEqual([['5,4', 16]]);
    expect(next.score).toBe(2 + 4 + 8 + 16);
  });

  it('keeps another number as a new tail in the cell the tail has left', () => {
    const next = go(game([['5,5', 2]], { '5,6': 64 }), 'down');
    expect(snakeOf(next)).toEqual([['5,6', 2], ['5,5', 64]]);
    expect(next.score).toBe(64);
  });

  it('cannot turn straight back, but may follow its tail', () => {
    const ring = game([['5,5', 2], ['6,5', 4], ['6,6', 8], ['5,6', 16]]);
    expect(go(ring, 'right')).toBeUndefined();
    const next = go(ring, 'down');
    expect(next.over).toBe(false);
    expect(snakeOf(next).map(([cell]) => cell)).toEqual(['5,6', '5,5', '6,5', '6,6']);
  });

  it('is lost on a wall and on its own body', () => {
    expect(go(game([['9,5', 2]]), 'right')).toMatchObject({ over: true, isDead: true, score: 0 });
    const curl = game([['5,5', 2], ['6,5', 4], ['6,6', 8], ['5,6', 16], ['4,6', 32]]);
    const next = go(curl, 'down');
    expect(next.over).toBe(true);
    expect(snakeOf(next)).toEqual(snakeOf(curl));
    expect(looseOf(next)).toBe(0);
  });

  it('adds one loose tile a step up to 33', () => {
    expect(looseOf(go(game([['5,5', 2]]), 'right'))).toBe(1);
    const many = Object.fromEntries(Array.from({ length: 33 }, (_, index) => [`${index % 10},${Math.floor(index / 10)}`, 2]));
    expect(looseOf(go(game([['5,5', 2]], many), 'right'))).toBe(33);
    delete many['0,0'];
    expect(looseOf(go(game([['5,5', 2]], many), 'right'))).toBe(33);
  });

  it('is won by a segment of 2048 and goes on', () => {
    const next = go(game([['5,5', 1024], ['4,5', 512], ['3,5', 256], ['2,5', 128], ['1,5', 64]], { '6,5': 64 }), 'right');
    expect(snakeOf(next)).toEqual([['6,5', 2048]]);
    expect(next).toMatchObject({ won: true, over: false });
  });

  it('crawls with the clock only when asked to', () => {
    const state = game([['5,5', 2]], {}, { facing: 'up' });
    const still = numberSnake.play(state, { type: 'tick' });
    expect(still).toEqual({ state, frames: [] });
    const crawling = numberSnake.play(state, { type: 'tool', tool: 'crawl' })?.state;
    const next = /** @type {any} */ (numberSnake.play(crawling, { type: 'tick' })).state;
    expect(snakeOf(next)).toEqual([['5,4', 2]]);
    expect(looseOf(next)).toBe(1);
    expect(next.moves).toBe(1);
  });

  it('refuses saved games with a broken snake', () => {
    const state = game([['5,5', 2], ['4,5', 4]]);
    expect(numberSnake.isState(state)).toBe(true);
    for (const body of [[], [1, 1], [1, 9], ['1']]) expect(numberSnake.isState({ ...state, body })).toBe(false);
    expect(numberSnake.isState(game([['5,5', 2], ['3,5', 4]]))).toBe(false);
  });
});
