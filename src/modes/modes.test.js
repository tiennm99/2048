import { describe, expect, it } from 'vitest';
import { random } from './core/rng.js';
import { GROUPS, modeById, MODES } from './index.js';

/** @typedef {import('./contract.js').Action} Action */
/** @typedef {import('./contract.js').Mode} Mode */
/** @typedef {import('./contract.js').ModeState} ModeState */

const SEEDS = [1, 20260, 4294967295];
/** Actions checked in full for every seed; the first seed then plays on with only the light checks. */
const CHECKED_ACTIONS = 40;
const LONG_RUN = 300;

const copy = (/** @type {any} */ value) => JSON.parse(JSON.stringify(value));

/**
 * Freezes a value and everything in it, so that a rule that changes its input throws.
 * @template T
 * @param {T} value JSON value.
 * @returns {T} The same value.
 */
function deepFreeze(value) {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
}

/**
 * Chooses an action: first its kind, so that tools with many targets do not crowd out the moves.
 * @param {{ rng: number }} player Generator of the test player.
 * @param {Action[]} actions Legal actions.
 * @returns {Action} One of them.
 */
function choose(player, actions) {
  const kinds = [...new Set(actions.map((action) => (action.type === 'tool' ? action.tool : action.type)))];
  const kind = kinds[Math.floor(random(player) * kinds.length)];
  const same = actions.filter((action) => (action.type === 'tool' ? action.tool : action.type) === kind);
  return same[Math.floor(random(player) * same.length)];
}

/**
 * Plays random legal actions, with a tick before each one in modes with a clock.
 * @param {Mode} mode Mode.
 * @param {number} seed Seed of the game and of the player.
 * @param {number} count Most actions to play.
 * @param {(before: ModeState, action: Action, result: NonNullable<ReturnType<Mode['play']>>) => void} [visit] Called after every action.
 * @returns {{ start: ModeState, end: ModeState, log: Action[] }} First and last state, and the actions between.
 */
function playRandomly(mode, seed, count, visit = () => {}) {
  const player = { rng: seed };
  const start = deepFreeze(mode.newGame(seed));
  /** @type {Action[]} */
  const log = [];
  let state = start;
  const act = (/** @type {Action} */ action) => {
    const result = mode.play(state, deepFreeze(action));
    if (!result) throw new Error(`${mode.id} refused ${JSON.stringify(action)} after ${log.length} actions of seed ${seed}`);
    deepFreeze(result);
    visit(state, action, result);
    log.push(action);
    state = result.state;
  };
  for (let turn = 0; turn < count && !state.over; turn += 1) {
    if (mode.clock) act({ type: 'tick' });
    if (!state.over) act(choose(player, mode.actions(state)));
  }
  return { start, end: state, log };
}

/**
 * Checks what the screen relies on when it draws a state.
 * @param {Mode} mode Mode.
 * @param {ModeState} state State.
 */
function checkView(mode, state) {
  const view = mode.view(state);
  const cells = new Map(view.cells.map((cell) => [cell.id, cell]));
  expect(cells.size, 'cell ids are unique').toBe(view.cells.length);
  expect(new Set(view.cells.map(({ x, y }) => `${x.toFixed(3)} ${y.toFixed(3)}`)).size, 'cells do not overlap').toBe(cells.size);
  for (const { x, y } of view.cells) {
    expect(x > 0 && x < view.width && y > 0 && y < view.height, 'cells lie on the board').toBe(true);
  }
  expect(new Set(view.tiles.map((tile) => tile.key)).size, 'tile keys are unique').toBe(view.tiles.length);
  expect(new Set(view.tiles.map((tile) => tile.cell)).size, 'one tile per cell').toBe(view.tiles.length);
  for (const tile of view.tiles) {
    expect(cells.has(tile.cell) && cells.get(tile.cell)?.kind !== 'blocked', `tile on cell ${tile.cell}`).toBe(true);
    expect(typeof tile.text).toBe('string');
    expect(Number.isInteger(tile.look) && tile.look >= 0, `look ${tile.look}`).toBe(true);
  }
  for (const { label, value } of view.stats ?? []) expect([typeof label, typeof value]).toEqual(['string', 'string']);
  for (const tool of view.tools ?? []) {
    const isListed = mode.actions(state).some((action) => action.type === 'tool' && action.tool === tool.id);
    expect(tool.enabled, `tool ${tool.id} is enabled exactly when it can be used`).toBe(isListed);
  }
}

/**
 * Checks the shared fields of a state and its list of actions.
 * @param {Mode} mode Mode.
 * @param {ModeState} state State.
 */
function checkState(mode, state) {
  expect(Number.isFinite(state.score), 'score is finite').toBe(true);
  expect(Number.isInteger(state.rng) && state.rng >= 0 && state.rng < 2 ** 32, 'rng is 32 bits').toBe(true);
  expect(mode.actions(state).length === 0, 'no actions exactly when over').toBe(state.over);
  expect(mode.isState(copy(state)), 'a saved game loads').toBe(true);
}

/**
 * Checks the animation of one action.
 * @param {Mode} mode Mode.
 * @param {ModeState} before State before.
 * @param {Action} action Action.
 * @param {NonNullable<ReturnType<Mode['play']>>} result What `play` answered.
 */
function checkFrames(mode, before, action, { state, frames }) {
  if (action.type !== 'tick') expect(frames.length, 'an action has a frame').toBeGreaterThan(0);
  let shown = new Set(mode.view(before).tiles.map((tile) => tile.key));
  for (const { tiles, gone = [] } of frames) {
    const next = new Set(tiles.map((tile) => tile.key));
    expect(next.size, 'keys in a frame are unique').toBe(tiles.length);
    for (const { key } of gone) expect(shown.has(key) && !next.has(key), `tile ${key} was there and is gone`).toBe(true);
    shown = next;
  }
  if (frames.length > 0) expect(frames[frames.length - 1].tiles).toEqual(mode.view(state).tiles);
}

/**
 * Lists actions that are not legal in a state.
 * @param {Mode} mode Mode.
 * @param {ModeState} state State.
 * @returns {any[]} Actions, some of them malformed.
 */
function illegalActions(mode, state) {
  const legal = new Set(mode.actions(state).map((action) => JSON.stringify(action)));
  const { cells, tools = [] } = mode.view(state);
  /** @type {any[]} */
  const tries = [
    { type: 'nonsense' },
    { type: 'dir', dir: 'nowhere' },
    { type: 'column', column: -1 },
    { type: 'column', column: 99 },
    { type: 'column', column: 0.5 },
    { type: 'cells', cells: [] },
    { type: 'cells', cells: ['nowhere'] },
    { type: 'tool', tool: 'nothing' },
    ...(mode.directions ?? []).map(({ id }) => ({ type: 'dir', dir: id })),
    ...tools.filter((tool) => !tool.enabled).map(({ id }) => ({ type: 'tool', tool: id })),
  ];
  if (!mode.clock) tries.push({ type: 'tick' });
  if (mode.input === 'columns') tries.push(...Array.from({ length: 12 }, (_, column) => ({ type: 'column', column })));
  if (mode.input === 'tap' || mode.input === 'place') tries.push(...cells.map(({ id }) => ({ type: 'cells', cells: [id] })));
  return tries.filter((action) => !legal.has(JSON.stringify(action)));
}

describe('the list of modes', () => {
  it('has unique ids that can be looked up', () => {
    expect(new Set(MODES.map((mode) => mode.id)).size).toBe(MODES.length);
    for (const mode of MODES) expect(modeById(mode.id)).toBe(mode);
    expect(modeById('nothing')).toBeUndefined();
  });

  it('has a different name for every mode', () => {
    const names = MODES.map((mode) => mode.name);
    expect(names.filter((name, index) => names.indexOf(name) !== index)).toEqual([]);
  });
});

describe.each(MODES.map((mode) => ({ id: mode.id, mode })))('$id', ({ mode }) => {
  it('is described for the picker and the help', () => {
    expect(mode.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect(GROUPS.map((group) => group.id)).toContain(mode.group);
    for (const text of [mode.name, mode.tagline, mode.goal, ...mode.rules]) {
      expect(text.trim().length).toBeGreaterThan(0);
      expect(text).toBe(text.trim().normalize('NFC'));
    }
    expect(mode.name.length).toBeLessThanOrEqual(28);
    expect(mode.tagline.length).toBeLessThanOrEqual(70);
    expect(mode.rules.length).toBeGreaterThanOrEqual(2);
    expect(mode.rules.length).toBeLessThanOrEqual(6);
    for (const source of mode.sources) expect(URL.canParse(source), source).toBe(true);
  });

  it('has controls that do not clash', () => {
    expect(['dirs', 'columns', 'tap', 'path', 'pair', 'place']).toContain(mode.input);
    const directions = mode.directions ?? [];
    if (mode.input === 'dirs') expect(directions.length).toBeGreaterThan(1);
    const angles = directions.map(({ angle }) => angle).filter((angle) => angle !== null);
    expect(new Set(directions.map(({ id }) => id)).size).toBe(directions.length);
    expect(new Set(directions.map(({ label }) => label)).size).toBe(directions.length);
    expect(new Set(angles).size).toBe(angles.length);
    expect(angles.every((angle) => angle >= 0 && angle < 360)).toBe(true);
    for (const { keys } of directions) expect(keys.length).toBeGreaterThan(0);
    const toolKeys = (mode.view(mode.newGame(1)).tools ?? []).flatMap(({ key }) => (key ? [key] : []));
    const keys = [...directions.flatMap((direction) => direction.keys), ...toolKeys];
    expect(new Set(keys).size).toBe(keys.length);
    for (const key of keys) if (key.length === 1) expect(key).toBe(key.toLowerCase());
    if (mode.clock !== undefined) expect(mode.clock).toBeGreaterThan(0);
  });

  it.each(SEEDS)('keeps its promises during random play from seed %i', (seed) => {
    const start = deepFreeze(mode.newGame(seed));
    expect(start.over).toBe(false);
    expect(start.won).toBe(false);
    checkState(mode, start);
    checkView(mode, start);
    playRandomly(mode, seed, CHECKED_ACTIONS, (before, action, result) => {
      checkState(mode, result.state);
      checkView(mode, result.state);
      checkFrames(mode, before, action, result);
      expect(result.state.won || !before.won, 'a win stays').toBe(true);
    });
  });

  it('accepts every listed action and refuses the others', () => {
    let { start: state } = playRandomly(mode, SEEDS[0], 0);
    const player = { rng: 5 };
    for (let turn = 0; turn < 8 && !state.over; turn += 1) {
      const actions = mode.actions(state);
      for (const action of actions.slice(0, 60)) expect(mode.play(state, action), JSON.stringify(action)).not.toBeNull();
      for (const action of illegalActions(mode, state)) expect(mode.play(state, action), JSON.stringify(action)).toBeNull();
      state = deepFreeze(/** @type {any} */ (mode.play(state, choose(player, actions))).state);
    }
  });

  it('replays from its seed and ends or plays on for long', () => {
    const { end, log } = playRandomly(mode, SEEDS[0], LONG_RUN);
    let state = mode.newGame(SEEDS[0]);
    for (const action of log) state = /** @type {any} */ (mode.play(state, action)).state;
    expect(state).toEqual(end);
    checkState(mode, end);
    checkView(mode, end);
    if (end.over) {
      for (const action of [...log.slice(-5), ...illegalActions(mode, end), { type: 'tick' }]) {
        expect(mode.play(end, /** @type {Action} */ (action))).toBeNull();
      }
    }
  });

  it('refuses broken saves', () => {
    for (const data of [null, undefined, 0, 'x', true, [], {}, [1, 2], { score: 0 }]) expect(mode.isState(data)).toBe(false);
    const { end } = playRandomly(mode, SEEDS[1], 5);
    expect(mode.isState({ ...copy(end), over: !end.over }), 'over must follow from the rest').toBe(false);
    for (const field of Object.keys(end)) {
      const missing = copy(end);
      delete missing[field];
      expect(mode.isState(missing), `without ${field}`).toBe(false);
      expect(mode.isState({ ...copy(end), [field]: '§' }), `nonsense in ${field}`).toBe(false);
    }
    for (const field of ['score', 'rng', 'nextId']) {
      expect(mode.isState({ ...copy(end), [field]: null }), `null in ${field}`).toBe(false);
    }
    for (const rng of [-1, 0.5, 2 ** 32]) expect(mode.isState({ ...copy(end), rng }), `rng ${rng}`).toBe(false);
  });
});
