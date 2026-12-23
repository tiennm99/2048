import { numberText } from './face.js';
import { contents } from './recipes.js';
import { pick, weighted } from './rng.js';

/** @typedef {import('../contract.js').CellId} CellId */
/** @typedef {import('../contract.js').Frame} Frame */
/** @typedef {import('./boards.js').Board} Board */
/** @typedef {import('./recipes.js').Made} Made */
/** @typedef {import('./recipes.js').Resolver} Resolver */
/** @typedef {{ key: number, cell: CellId, value: number, [tag: string]: any }} Tile */
/**
 * @typedef {import('../contract.js').ModeState & { moves: number, tiles: Tile[], [field: string]: any }} SlideState
 * State of a sliding mode: the shared fields, the number of moves made, the tiles in no special order, and
 * the mode's own fields.
 */
/** @typedef {{ parts: Tile[], tiles: Tile[], points: number }} Merge Tiles taken, tiles made, and points. */
/**
 * @typedef {object} TurnRules What a turn needs to know about its mode.
 * @property {(state: SlideState) => Board} board Board of a state.
 * @property {(turn: Turn) => boolean} slide Slides in the direction of the turn; false when not legal.
 * @property {Resolver} resolve Resolves one line.
 * @property {(merge: { parts: Tile[], tiles: Tile[] }, turn: Turn) => number} points Points of a merge.
 * @property {(turn: Turn, cell: CellId) => Made} value Content of a new tile.
 * @property {(turn: Turn, empty: CellId[]) => CellId} place Cell of a new tile.
 * @property {(state: SlideState) => import('../contract.js').ViewTile[]} show Tiles to draw.
 */

/** Scores stop here, where adding would no longer be exact. */
const MAX_SCORE = Number.MAX_SAFE_INTEGER;

/**
 * One action being worked out. It owns a draft of the next state, `turn.state`, which rules change by
 * giving its fields new values; arrays and objects inside it are shared with the old state and must be
 * replaced, never changed. The methods below keep the tiles, the score and the animation in step.
 */
export class Turn {
  /**
   * @param {TurnRules} rules Rules of the mode.
   * @param {SlideState} state State before the action.
   * @param {string | null} [dir] Direction id when the action is a swipe.
   */
  constructor(rules, state, dir = null) {
    this.rules = rules;
    /** State before the action. */
    this.before = state;
    /** Draft of the next state. */
    this.state = { ...state };
    /** Direction id of a swipe, else null. */
    this.dir = dir;
    /** Board; a rule that changes the board gives this a new value too. */
    this.board = rules.board(state);
    /** @type {{ key: number, from: CellId, to: CellId }[]} Tiles that changed cell, merged ones included. */
    this.shifts = [];
    /** @type {Merge[]} Merges made so far. */
    this.made = [];
    /** @type {Frame[]} Animation so far. */
    this.frames = [];
    /** @type {{ key: number, cell: CellId }[]} */
    this.gone = [];
    /** @type {{ cell: CellId, text: string }[]} */
    this.gains = [];
  }

  /** @returns {boolean} Whether any tile moved or merged. */
  get changed() {
    return this.shifts.length > 0 || this.made.length > 0;
  }

  /**
   * @param {CellId} cell Cell id.
   * @returns {Tile | undefined} Tile in the cell now.
   */
  tileAt(cell) {
    return this.state.tiles.find((tile) => tile.cell === cell);
  }

  /**
   * @param {number} key Key of a tile.
   * @returns {boolean} Whether the tile is the result of a merge of this turn.
   */
  isMade(key) {
    return this.made.some(({ tiles }) => tiles.some((tile) => tile.key === key));
  }

  /** @returns {CellId[]} Empty cells in the order of the board. */
  emptyCells() {
    const taken = new Set(this.state.tiles.map((tile) => tile.cell));
    return this.board.open.filter((cell) => !taken.has(cell));
  }

  /**
   * Puts a new tile on the board.
   * @param {CellId} cell An empty cell.
   * @param {Made} make Its value, or its value and tags.
   * @returns {Tile} The tile.
   */
  add(cell, make) {
    const tile = { ...contents(make)[0], key: this.state.nextId, cell };
    this.state.nextId += 1;
    this.state.tiles = [...this.state.tiles, tile];
    return tile;
  }

  /**
   * Takes a tile off the board.
   * @param {Tile} tile The tile.
   * @param {CellId} [cell] Where it moves while it vanishes.
   */
  remove(tile, cell = tile.cell) {
    this.state.tiles = this.state.tiles.filter(({ key }) => key !== tile.key);
    this.gone.push({ key: tile.key, cell });
  }

  /**
   * Gives a tile a new content; it stays the same tile in the same cell.
   * @param {Tile} tile The tile.
   * @param {Made} make Its whole new content; tags not named here are dropped.
   * @returns {Tile} The tile as it is now.
   */
  change(tile, make) {
    return this.replace({ ...contents(make)[0], key: tile.key, cell: tile.cell });
  }

  /**
   * Moves a tile to another cell.
   * @param {Tile} tile The tile.
   * @param {CellId} cell Its new cell.
   * @returns {Tile} The tile as it is now.
   */
  move(tile, cell) {
    if (cell === tile.cell) return tile;
    this.shifts.push({ key: tile.key, from: tile.cell, to: cell });
    return this.replace({ ...tile, cell });
  }

  /**
   * Puts the new version of a tile in place of the old one.
   * @param {Tile} tile Tile with the key of one on the board.
   * @returns {Tile} The same tile.
   */
  replace(tile) {
    this.state.tiles = this.state.tiles.map((old) => (old.key === tile.key ? tile : old));
    return tile;
  }

  /**
   * Merges tiles, scores the merge and shows its points. Each result keeps the key of one part.
   * @param {Tile[]} parts Tiles to merge.
   * @param {CellId[]} cells Cells of the results; all other parts vanish into the first one.
   * @param {Made | Made[]} make Results, at most one for each part.
   * @param {number} [points] Points, when they are not what the mode's `points` gives.
   * @returns {Tile[]} The results.
   */
  merge(parts, cells, make, points) {
    const tiles = contents(make).map((content, index) => ({ ...content, key: parts[index].key, cell: cells[index] }));
    for (const [index, part] of parts.entries()) {
      const to = tiles[index]?.cell ?? cells[0];
      if (part.cell !== to) this.shifts.push({ key: part.key, from: part.cell, to });
      if (tiles[index]) this.replace(tiles[index]);
      else this.remove(part, to);
    }
    const gained = points ?? this.rules.points({ parts, tiles }, this);
    this.made.push({ parts, tiles, points: gained });
    this.gain(cells[0], gained);
    return tiles;
  }

  /**
   * Adds points to the score and lets them float up from a cell.
   * @param {CellId} cell Where they show.
   * @param {number} points Points, negative to lose some; nothing shows for 0.
   */
  gain(cell, points) {
    if (points === 0) return;
    this.state.score = Math.max(-MAX_SCORE, Math.min(MAX_SCORE, this.state.score + points));
    this.gains.push({ cell, text: `${points > 0 ? '+' : ''}${numberText(points)}` });
  }

  /**
   * Slides tiles along lines and merges them.
   * @param {CellId[][]} [lines] Lines from the wall end, no cell twice; the default is every line of the
   * direction of this turn. Tiles on no line stay.
   * @param {Resolver} [resolve] Resolves a line, the default is that of the mode.
   * @returns {boolean} Whether anything has changed in this turn.
   */
  slide(lines = this.board.lines[this.dir ?? ''], resolve = this.rules.resolve) {
    const at = new Map(this.state.tiles.map((tile) => [tile.cell, tile]));
    for (const line of lines) {
      const slots = line.map((cell) => at.get(cell) ?? null);
      if (slots.every((tile) => tile === null)) continue;
      for (const { at: slot, parts, make, points } of resolve(slots, this)) {
        if (make === undefined) this.move(parts[0], line[slot]);
        else this.merge(parts, line.slice(slot, slot + parts.length), make, points);
      }
    }
    return this.changed;
  }

  /**
   * Adds new tiles one after the other; for each its cell is chosen first and then its content. Stops
   * when no cell is empty.
   * @param {number} [count] How many.
   * @param {object} [how] Rules for these tiles only.
   * @param {TurnRules['value']} [how.value] Content, default the mode's.
   * @param {TurnRules['place']} [how.place] Cell, default the mode's.
   * @param {(cell: CellId) => boolean} [how.where] Limits the cells to those for which it is true.
   * @returns {Tile[]} The new tiles.
   */
  spawn(count = 1, { value = this.rules.value, place = this.rules.place, where = () => true } = {}) {
    const tiles = [];
    while (tiles.length < count) {
      const empty = this.emptyCells().filter(where);
      if (empty.length === 0) break;
      const cell = place(this, empty);
      tiles.push(this.add(cell, value(this, cell)));
    }
    return tiles;
  }

  /**
   * Tries a swipe on the state as it is now, without spawns.
   * @param {string} dir Direction id.
   * @returns {Turn | null} The turn after the slide, or null when the swipe is not legal.
   */
  trial(dir) {
    const turn = new Turn(this.rules, this.state, dir);
    return this.rules.slide(turn) ? turn : null;
  }

  /**
   * Ends an animation step: what happened since the last one is shown at once. Not needed after the
   * slide and at the end of the turn, where the mode does it.
   */
  snap() {
    const tiles = this.rules.show(this.state);
    const shown = this.frames.at(-1)?.tiles ?? this.rules.show(this.before);
    if (this.gone.length > 0 || this.gains.length > 0 || JSON.stringify(tiles) !== JSON.stringify(shown)) {
      /** @type {Frame} */
      const frame = { tiles };
      if (this.gone.length > 0) frame.gone = this.gone;
      if (this.gains.length > 0) frame.gains = this.gains;
      this.frames.push(frame);
    }
    this.gone = [];
    this.gains = [];
  }
}

/** Usual start and spawn odds: 2 nine times out of ten, else 4. */
export const CLASSIC_TABLE = Object.freeze([
  /** @type {const} */ ([2, 90]),
  /** @type {const} */ ([4, 10]),
]);

/**
 * Makes the usual rule for the content of new tiles.
 * @param {import('./rng.js').Weighted<Made>} table Contents and weights.
 * @returns {TurnRules['value']} Draws a content; one draw.
 */
export const fromTable = (table) => (turn) => weighted(turn.state, table);

/** @type {TurnRules['place']} Usual rule for the cell of new tiles: any empty one, all equally likely; one draw. */
export const anyEmptyCell = (turn, empty) => pick(turn.state, empty);
