import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  isBetter,
  isHelpSeen,
  loadModeBest,
  loadModeEnding,
  loadModeGame,
  markHelpSeen,
  recentModes,
  rememberMode,
  saveModeBest,
  saveModeEnding,
  saveModeGame,
} from './mode-storage.js';

/** @type {any} Only what storage looks at. */
const MODE = { id: 'demo', isState: (/** @type {any} */ data) => data.tiles.length > 0 };
/** @type {any} */
const LOW = { ...MODE, id: 'low', lowIsBest: true };
/** @type {any} */
const GAME = { score: 4, tiles: [2] };

/** @type {Map<string, string>} */
let items;
let full = false;

beforeEach(() => {
  items = new Map();
  full = false;
  vi.stubGlobal('localStorage', {
    getItem: (/** @type {string} */ key) => items.get(key) ?? null,
    setItem: (/** @type {string} */ key, /** @type {string} */ value) => {
      if (full) throw new Error('full');
      items.set(key, value);
    },
    removeItem: (/** @type {string} */ key) => {
      if (full) throw new Error('blocked');
      items.delete(key);
    },
  });
});
afterEach(() => vi.unstubAllGlobals());

describe('games', () => {
  it('keeps one for each mode and forgets it when asked', () => {
    saveModeGame(MODE, GAME);
    expect([...items.keys()]).toEqual(['2048:demo:game']);
    expect(loadModeGame(MODE)).toEqual(GAME);
    expect(loadModeGame(LOW)).toBe(null);
    saveModeGame(MODE, null);
    expect(items.size).toBe(0);
  });

  it.each(['{"tiles":', '{"tiles":[]}', '{}', '7', 'null'])('does not play broken data %s', (text) => {
    items.set('2048:demo:game', text);
    expect(loadModeGame(MODE)).toBe(null);
  });

  it('lasts for the visit when storage refuses it', () => {
    saveModeGame(MODE, GAME);
    full = true;
    saveModeGame(MODE, { ...GAME, score: 8 });
    expect(loadModeGame(MODE)?.score).toBe(8);
    full = false;
    saveModeGame(MODE, null);
    expect(loadModeGame(MODE)).toBe(null);
  });
});

describe('records', () => {
  it('only gets better', () => {
    expect(loadModeBest(MODE)).toBe(null);
    for (const score of [8, 20, 12]) saveModeBest(MODE, score);
    expect(loadModeBest(MODE)).toBe(20);
    for (const score of [20, 8, 12]) saveModeBest(LOW, score);
    expect(loadModeBest(LOW)).toBe(8);
    expect(isBetter(LOW, 8, 8)).toBe(false);
  });

  it('tells whether a score was one', () => {
    expect([8, 8, 9].map((score) => saveModeBest(MODE, score))).toEqual([true, false, true]);
  });

  it('ignores a record that is no number', () => {
    items.set('2048:demo:best', '"many"');
    expect(loadModeBest(MODE)).toBe(null);
  });
});

describe('endings', () => {
  it('keeps how the last game ended until it is forgotten', () => {
    expect(loadModeEnding(MODE)).toBe(null);
    saveModeEnding(MODE, { won: true, record: false });
    expect(loadModeEnding(MODE)).toEqual({ won: true, record: false });
    saveModeEnding(MODE, null);
    expect(loadModeEnding(MODE)).toBe(null);
  });

  it.each(['{"won":1}', '{"won":true}', '7', '{'])('ignores broken data %s', (text) => {
    items.set('2048:demo:ending', text);
    expect(loadModeEnding(MODE)).toBe(null);
  });
});

describe('modes played', () => {
  it('lists the latest first, each once and only a few', () => {
    for (const id of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'c']) rememberMode(id);
    expect(recentModes()).toEqual(['c', 'h', 'g', 'f', 'e', 'd', 'b']);
  });

  it('remembers whose rules were shown, next to the list', () => {
    rememberMode('a');
    expect(isHelpSeen('a')).toBe(false);
    markHelpSeen('a');
    expect(isHelpSeen('a')).toBe(true);
    expect(recentModes()).toEqual(['a']);
  });

  it('starts over from broken settings', () => {
    items.set('2048:settings', '{"recent":[1,"a"],"helped":{}}');
    expect(recentModes()).toEqual(['a']);
    expect(isHelpSeen('a')).toBe(false);
  });
});
