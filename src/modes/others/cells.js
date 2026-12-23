/** What games of columns, taps, paths, placements and swaps share: reading a board, falling and refilling. */
import { packing } from '../core/recipes.js';

/** @typedef {import('../contract.js').CellId} CellId */
/** @typedef {import('../core/boards.js').Board} Board */
/** @typedef {import('../core/turn.js').SlideState} SlideState */
/** @typedef {import('../core/turn.js').Tile} Tile */
/** @typedef {import('../core/turn.js').Turn} Turn */
/** @typedef {ReadonlyMap<CellId, CellId[]>} Near Neighbours by cell. */

const PACK = packing([]);

/**
 * @param {Pick<SlideState, 'tiles'>} state State.
 * @returns {Map<CellId, Tile>} Its tiles by cell.
 */
export const tilesByCell = ({ tiles }) => new Map(tiles.map((tile) => [tile.cell, tile]));

/**
 * Lists the tiles at the wall end of a line, up to its first empty cell.
 * @param {Pick<SlideState, 'tiles'>} state State.
 * @param {readonly CellId[]} line Cells from the wall end.
 * @returns {Tile[]} Tiles from the wall end.
 */
export function stackOn(state, line) {
  const at = tilesByCell(state);
  const gap = line.findIndex((cell) => !at.has(cell));
  return line.slice(0, gap < 0 ? line.length : gap).flatMap((cell) => at.get(cell) ?? []);
}

/**
 * Lets all tiles fall to the bottom of their columns.
 * @param {Turn} turn Turn on a board with the direction 'down'.
 */
export function fall(turn) {
  turn.slide(turn.board.lines.down, PACK);
}

/**
 * Fills the empty cells, column by column from the left and each from below.
 * @param {Turn} turn Turn on a board with the direction 'down'.
 * @param {() => number} draw Draws the value of one new tile.
 */
export function refill(turn, draw) {
  const taken = tilesByCell(turn.state);
  for (const cell of turn.board.lines.down.flat()) if (!taken.has(cell)) turn.add(cell, draw());
}

/**
 * Fills an empty board, again and again until it can be played.
 * @param {Turn} turn Turn of a new game.
 * @param {() => number} draw Draws the value of one tile.
 * @param {(state: SlideState) => boolean} isPlayable Whether the board has a move.
 */
export function deal(turn, draw, isPlayable) {
  do {
    turn.state.tiles = [];
    refill(turn, draw);
  } while (!isPlayable(turn.state));
}

/**
 * @param {Board} board Board.
 * @returns {(state: SlideState) => boolean} Whether a game has a tile in every cell.
 */
export const isFull = (board) => (state) => state.tiles.length === board.open.length;

/**
 * Lists the pairs of equal neighbours, each in both orders.
 * @param {Pick<SlideState, 'tiles'>} state State.
 * @param {Near} near Neighbours.
 * @returns {[CellId, CellId][]} Cells of the pairs.
 */
export function equalPairs(state, near) {
  const at = tilesByCell(state);
  return state.tiles.flatMap(({ cell, value }) =>
    (near.get(cell) ?? []).filter((other) => at.get(other)?.value === value).map((other) => /** @type {[CellId, CellId]} */ ([cell, other])),
  );
}

/**
 * Finds the equal tiles connected to a tile.
 * @param {Pick<SlideState, 'tiles'>} state State.
 * @param {Near} near Neighbours.
 * @param {Tile} first The tile.
 * @returns {Tile[]} The whole group, beginning with that tile.
 */
export function groupOf(state, near, first) {
  const at = tilesByCell(state);
  const group = new Set([first]);
  // A set also visits what is added to it on the way.
  for (const { cell } of group) {
    for (const other of near.get(cell) ?? []) {
      const tile = at.get(other);
      if (tile?.value === first.value) group.add(tile);
    }
  }
  return [...group];
}
