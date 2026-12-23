import { isCount, isFlag, isPowerOfTwo } from './checks.js';
import { numberFace } from './face.js';
import { equalTiles, packing } from './recipes.js';
import { anyEmptyCell, CLASSIC_TABLE, fromTable, Turn } from './turn.js';

/** @typedef {import('../contract.js').Action} Action */
/** @typedef {import('../contract.js').CellId} CellId */
/** @typedef {import('../contract.js').Mode} Mode */
/** @typedef {import('../contract.js').View} View */
/** @typedef {import('../contract.js').ViewTile} ViewTile */
/** @typedef {import('./boards.js').Board} Board */
/** @typedef {import('./turn.js').SlideState} SlideState */
/** @typedef {import('./turn.js').Tile} Tile */
/** @typedef {import('./turn.js').TurnRules} TurnRules */

/**
 * @typedef {object} Field A field that a mode adds to the state.
 * @property {(holder: SlideState) => any} start Its value in a new game, before the first tiles; may draw from
 * the holder's generator and read fields listed before it. JSON only, never undefined.
 * @property {(value: any, state: SlideState) => boolean} check Whether a value from storage is possible.
 */
/**
 * @typedef {object} CellAction An action on chosen cells.
 * @property {(state: SlideState) => CellId[][]} targets Every legal choice of cells now.
 * @property {(turn: Turn, cells: CellId[]) => void} use Applies a legal choice.
 */
/**
 * @typedef {CellAction & { id: string, label: string, key?: string, picks?: number, count?: (state: SlideState) => number }} Tool
 * A button. With no `picks`, `targets` answers `[[]]` when it can be used and `[]` when not. Using it
 * is not a move: nothing slides or spawns unless `use` does it.
 */
/**
 * @typedef {object} SlideRules The rules of a sliding mode; everything left out follows classic 2048.
 * @property {Board | ((state: SlideState) => Board)} board Board, or how it follows from the mode's fields.
 * @property {import('../contract.js').Direction[]} [directions] Directions of the player; needed when the board is a
 * function. Default: those of the board, or none when `input` is not 'dirs'.
 * @property {import('./recipes.js').Recipe[]} [recipes] Merges, the most important first. Default: two equal tiles.
 * @property {import('./recipes.js').Resolver} [resolve] Replaces packing with recipes for every line.
 * @property {TurnRules['points']} [points] Points of a merge. Default: the sum of the results.
 * @property {(turn: Turn) => boolean} [slide] Replaces the whole slide; false when the swipe is not legal. It
 * is also run to find the legal swipes. Default: `turn.slide()`.
 * @property {import('./rng.js').Weighted<import('./recipes.js').Made>} [table] New tiles and their weights. Default: 2 and 4, 90 to 10.
 * @property {TurnRules['value']} [value] Replaces the table: a bag, a sequence, neighbours.
 * @property {TurnRules['place']} [place] Cell of a new tile. Default: any empty one.
 * @property {number | ((turn: Turn) => number | void)} [start] First tiles: how many, or a rule that answers how many or
 * places them itself. Default 2.
 * @property {number | ((turn: Turn) => number | void)} [spawn] New tiles after a legal swipe, in the same form. Default 1.
 * @property {(turn: Turn) => void} [beforeSpawn] Effects after the slide and before the new tiles.
 * @property {(turn: Turn) => void} [afterSpawn] Effects after the new tiles.
 * @property {number} [target] Value whose first merge wins. Left out: no goal, unless `wins` is given.
 * @property {(state: SlideState, turn: Turn) => boolean} [wins] Replaces the target. `state` is the finished state, with
 * `over` already set.
 * @property {(state: SlideState) => boolean} [ends] Ends the game although an action may be left; must follow from
 * the state alone, because saved games are checked with it.
 * @property {Record<string, Field>} [fields] Fields the mode adds to the state.
 * @property {Record<string, (value: any, tile: Tile) => boolean>} [tags] Checks of the tags of tiles, also called with
 * undefined for a tile without the tag. Tiles with any other tag are refused.
 * @property {(value: number) => boolean} [isValue] Checks the values of tiles. Default: powers of two from 2.
 * @property {(tile: Tile, state: SlideState) => Omit<ViewTile, 'key' | 'cell'>} [face] Look of a tile. Default: its number.
 * @property {(state: SlideState) => NonNullable<View['stats']>} [stats] Extra numbers.
 * @property {(state: SlideState) => NonNullable<View['pieces']>} [pieces] Next pieces.
 * @property {(state: SlideState) => string | undefined} [note] Line under the board.
 * @property {(state: SlideState) => NonNullable<View['walls']>} [walls] Lines to draw where tiles stop between two
 * cells. They only show what the lines of the board already say.
 * @property {Tool[]} [tools] Buttons.
 * @property {CellAction & { allows?: (state: SlideState, cells: CellId[]) => boolean }} [cells] Actions on the board
 * itself, for modes whose `input` is not 'dirs'. With `allows`, which tests any choice of cells, `targets` only has
 * to list enough choices to prove that one is legal: a board can hold too many paths to list.
 * @property {{ targets: (state: SlideState) => number[], use: (turn: Turn, column: number) => void }} [columns] Actions of
 * modes whose `input` is 'columns': the columns that can be chosen, and what choosing one does.
 * @property {(state: SlideState) => boolean} [isSettled] Extra test of a saved game, for what no single tile or field
 * tells, such as tiles that must not hang in the air.
 * @property {(turn: Turn) => void} [tick] What a tick does; needs `clock`.
 */
/**
 * @typedef {Omit<Mode, 'input' | 'directions' | 'newGame' | 'play' | 'actions' | 'view' | 'isState'>
 *   & { input?: Mode['input'] } & SlideRules} SlideDefinition
 */

/** @type {Record<string, (value: any) => boolean>} Checks of the fields every sliding mode has. */
const BASE_FIELDS = {
  score: (value) => Number.isFinite(value) && Math.abs(value) <= Number.MAX_SAFE_INTEGER,
  rng: (value) => isCount(value) && value < 2 ** 32,
  nextId: (value) => isCount(value) && value < 2 ** 32,
  won: isFlag,
  over: isFlag,
  moves: isCount,
  tiles: Array.isArray,
};

/** @type {(a: CellId[], b: CellId[]) => boolean} */
const sameCells = (a, b) => a.length === b.length && a.every((cell, index) => cell === b[index]);

/**
 * Makes a mode in which a swipe slides all tiles.
 *
 * One swipe runs in this order: slide and merge, `beforeSpawn`, new tiles, `afterSpawn`, then the end
 * of the game and the goal are tested. The slide is one animation step and the rest another.
 * @param {SlideDefinition} definition Description and rules.
 * @returns {Mode} The mode.
 */
export function makeSlideMode(definition) {
  const {
    board,
    input = 'dirs',
    directions = input === 'dirs' && typeof board !== 'function' ? board.directions : [],
    recipes = [equalTiles()],
    resolve = packing(recipes),
    points = ({ tiles }) => tiles.reduce((sum, tile) => sum + tile.value, 0),
    slide = (turn) => turn.slide(),
    table = CLASSIC_TABLE,
    value = fromTable(table),
    place = anyEmptyCell,
    start = 2,
    spawn = 1,
    beforeSpawn,
    afterSpawn,
    target,
    wins = (_, turn) => turn.made.some(({ tiles }) => tiles.some((tile) => tile.value === target)),
    ends = () => false,
    fields = {},
    tags = {},
    isValue = isPowerOfTwo,
    face = (tile) => numberFace(tile.value),
    stats,
    pieces,
    note,
    walls,
    tools = [],
    cells,
    columns,
    isSettled = () => true,
    tick,
    ...description
  } = definition;
  const fieldChecks = { ...BASE_FIELDS, ...Object.fromEntries(Object.entries(fields).map(([name, field]) => [name, field.check])) };

  /** @type {TurnRules} */
  const rules = {
    board: typeof board === 'function' ? board : () => board,
    slide,
    resolve,
    points,
    value,
    place,
    show: (state) => state.tiles.map((tile) => ({ key: tile.key, cell: tile.cell, ...face(tile, state) })),
  };

  /**
   * Adds the tiles of `start` or `spawn`.
   * @param {Turn} turn Turn.
   * @param {number | ((turn: Turn) => number | void)} count How many, or the rule.
   */
  function addTiles(turn, count) {
    turn.spawn((typeof count === 'number' ? count : count(turn)) ?? 0);
  }

  /**
   * Lists the legal actions, whether the game has ended or not.
   * @param {SlideState} state State.
   * @returns {Action[]} Actions.
   */
  function legal(state) {
    const turn = new Turn(rules, state);
    return [
      ...directions.filter(({ id }) => turn.trial(id)).map(({ id }) => /** @type {Action} */ ({ type: 'dir', dir: id })),
      ...(cells?.targets(state) ?? []).map((chosen) => /** @type {Action} */ ({ type: 'cells', cells: chosen })),
      ...(columns?.targets(state) ?? []).map((column) => /** @type {Action} */ ({ type: 'column', column })),
      ...tools.flatMap(({ id, targets }) =>
        targets(state).map((chosen) => /** @type {Action} */ ({ type: 'tool', tool: id, cells: chosen })),
      ),
    ];
  }

  /** @type {(state: SlideState) => boolean} */
  const hasEnded = (state) => ends(state) || legal(state).length === 0;

  /**
   * Tests the end and the goal, and closes the turn.
   * @param {Turn} turn Turn after all its effects.
   * @returns {SlideState} The finished state.
   */
  function finish(turn) {
    const { state } = turn;
    state.over = hasEnded(state);
    state.won ||= wins(state, turn);
    return state;
  }

  /**
   * Works out an action.
   * @param {SlideState} state State before.
   * @param {Action} action Action.
   * @returns {Turn | null} The turn without its last tests, or null when the action is not legal.
   */
  function perform(state, action) {
    if (action.type === 'dir') {
      if (!directions.some(({ id }) => id === action.dir)) return null;
      const turn = new Turn(rules, state, action.dir);
      if (!slide(turn)) return null;
      turn.snap();
      turn.state.moves += 1;
      beforeSpawn?.(turn);
      addTiles(turn, spawn);
      afterSpawn?.(turn);
      return turn;
    }
    if (action.type === 'column') {
      if (!columns?.targets(state).includes(action.column)) return null;
      const turn = new Turn(rules, state);
      columns.use(turn, action.column);
      return turn;
    }
    if (action.type === 'cells' || action.type === 'tool') {
      const handler = action.type === 'cells' ? cells : tools.find(({ id }) => id === action.tool);
      const chosen = action.cells ?? [];
      const isLegal =
        action.type === 'cells' && cells?.allows
          ? cells.allows(state, chosen)
          : handler?.targets(state).some((target) => sameCells(target, chosen));
      if (!handler || !isLegal) return null;
      const turn = new Turn(rules, state);
      handler.use(turn, chosen);
      return turn;
    }
    if (action.type !== 'tick' || !tick) return null;
    const turn = new Turn(rules, state);
    tick(turn);
    return turn;
  }

  /**
   * Checks a tile from storage.
   * @param {any} tile Anything.
   * @returns {boolean} Whether its value and tags are possible.
   */
  function isTile(tile) {
    const { key, cell, value: number, ...rest } = tile;
    return (
      isCount(key) &&
      typeof cell === 'string' &&
      isValue(number) &&
      Object.keys(rest).every((tag) => Object.hasOwn(tags, tag)) &&
      Object.entries(tags).every(([tag, check]) => check(rest[tag], tile))
    );
  }

  /**
   * Checks a state from storage.
   * @param {any} data Anything but null and undefined.
   * @returns {boolean} Whether it can be played.
   */
  function isConsistent(data) {
    const names = Object.keys(fieldChecks);
    if (Object.keys(data).length !== names.length) return false;
    if (!names.every((name) => Object.hasOwn(data, name) && fieldChecks[name](data[name], data))) return false;
    /** @type {Tile[]} */
    const tiles = data.tiles;
    const open = new Set(rules.board(data).open);
    return (
      tiles.every((tile) => isTile(tile) && tile.key < data.nextId && open.has(tile.cell)) &&
      new Set(tiles.map((tile) => tile.key)).size === tiles.length &&
      new Set(tiles.map((tile) => tile.cell)).size === tiles.length &&
      isSettled(data) &&
      data.over === hasEnded(data)
    );
  }

  return {
    ...description,
    input,
    directions,
    newGame(seed) {
      /** @type {SlideState} */
      const state = { score: 0, rng: seed >>> 0, nextId: 1, won: false, over: false, moves: 0, tiles: [] };
      for (const [name, field] of Object.entries(fields)) state[name] = field.start(state);
      const turn = new Turn(rules, state);
      addTiles(turn, start);
      return finish(turn);
    },
    play(state, action) {
      const turn = state.over ? null : perform(state, action);
      if (!turn) return null;
      const next = finish(turn);
      turn.snap();
      if (turn.frames.length === 0 && action.type !== 'tick') turn.frames.push({ tiles: rules.show(next) });
      return { state: next, frames: turn.frames };
    },
    actions: (state) => (state.over ? [] : legal(state)),
    view(state) {
      const { width, height, cells: places, panels } = rules.board(state);
      /** @type {View} */
      const view = { width, height, cells: places, tiles: rules.show(state) };
      if (panels) view.panels = panels;
      if (stats) view.stats = stats(state);
      if (pieces) view.pieces = pieces(state);
      if (note) view.note = note(state);
      if (walls) view.walls = walls(state);
      if (tools.length > 0) {
        view.tools = tools.map(({ id, label, key, picks, count, targets }) => ({
          id,
          label,
          enabled: !state.over && targets(state).length > 0,
          ...(count && { count: count(state) }),
          ...(picks && { picks }),
          ...(key && { key }),
        }));
      }
      return view;
    },
    isState(data) {
      if (typeof data !== 'object' || data === null) return false;
      try {
        return isConsistent(data);
      } catch {
        // The checks of a mode may read any part of the data, and broken data can lack that part.
        return false;
      }
    },
  };
}
