/**
 * Boards of the sliding modes. A board is plain data: the places to draw, and for every direction the
 * lines along which tiles slide. A line lists its cells from the wall end, the one tiles move towards;
 * a hole or a stone ends a line and starts a new one.
 */

/** @typedef {import('../contract.js').CellId} CellId */
/** @typedef {import('../contract.js').Direction} Direction */
/** @typedef {import('../contract.js').ViewCell} ViewCell */
/** @typedef {[number, number]} Point */
/** @typedef {{ x: number, y: number, width: number, height: number, label?: string }} Panel */
/**
 * @typedef {object} Board
 * @property {number} width Width in tiles.
 * @property {number} height Height in tiles.
 * @property {ViewCell[]} cells Places, in reading order.
 * @property {CellId[]} open Ids of the cells that can hold a tile, in the same order.
 * @property {Direction[]} directions Directions a player can use.
 * @property {Record<string, CellId[][]>} lines Lines of every direction, by its id.
 * @property {Panel[]} [panels] Frames behind groups of cells.
 */

/** Height of a triangle with sides of 1, and distance between rows of hexagons 1 wide. */
const ROW_HEIGHT = Math.sqrt(3) / 2;
/** Height of a hexagon that is 1 wide between its flat sides. */
const HEX_HEIGHT = 2 / Math.sqrt(3);
/** Room between panels; above each it also takes the panel's label. */
const PANEL_GAP = 0.5;

/** @type {(id: string, label: string, angle: number | null, ...keys: string[]) => Direction} */
const direction = (id, label, angle, ...keys) => ({ id, label, angle, keys });

/**
 * Directions by id. The letters lie around the S key the way the directions lie around a tile.
 * @type {Record<string, Direction>}
 */
const STRAIGHT = {
  left: direction('left', 'Trái', 180, 'ArrowLeft', 'a'),
  right: direction('right', 'Phải', 0, 'ArrowRight', 'd'),
  up: direction('up', 'Lên', 270, 'ArrowUp', 'w'),
  down: direction('down', 'Xuống', 90, 'ArrowDown', 's'),
};

/** @type {(spread: number) => Record<string, Direction>} Diagonals this many degrees off left and right. */
const diagonals = (spread) => ({
  'up-left': direction('up-left', 'Chéo lên trái', 180 + spread, 'q'),
  'up-right': direction('up-right', 'Chéo lên phải', 360 - spread, 'e'),
  'down-left': direction('down-left', 'Chéo xuống trái', 180 - spread, 'z'),
  'down-right': direction('down-right', 'Chéo xuống phải', spread, 'c'),
});

const SQUARE_DIRECTIONS = { ...STRAIGHT, ...diagonals(45) };
/** @type {Record<string, Point>} */
const SQUARE_STEPS = {
  left: [-1, 0],
  right: [1, 0],
  up: [0, -1],
  down: [0, 1],
  'up-left': [-1, -1],
  'up-right': [1, -1],
  'down-left': [-1, 1],
  'down-right': [1, 1],
};

/** The six directions through sides, then the six through corners, which use the keys U I O J K L. */
const HEX_DIRECTIONS = {
  left: STRAIGHT.left,
  right: STRAIGHT.right,
  ...diagonals(60),
  up: direction('up', 'Lên', 270, 'ArrowUp', 'i'),
  down: direction('down', 'Xuống', 90, 'ArrowDown', 'k'),
  'left-up': direction('left-up', 'Trái chếch lên', 210, 'u'),
  'right-up': direction('right-up', 'Phải chếch lên', 330, 'o'),
  'left-down': direction('left-down', 'Trái chếch xuống', 150, 'j'),
  'right-down': direction('right-down', 'Phải chếch xuống', 30, 'l'),
};
/** @type {Record<string, Point>} Steps in axial coordinates [q, r]. */
const HEX_STEPS = {
  left: [-1, 0],
  right: [1, 0],
  'up-left': [0, -1],
  'up-right': [1, -1],
  'down-left': [-1, 1],
  'down-right': [0, 1],
  up: [1, -2],
  down: [-1, 2],
  'left-up': [-1, -1],
  'right-up': [2, -1],
  'left-down': [-2, 1],
  'right-down': [1, 1],
};

/** Direction ids of a square board, for the `directions` option. */
export const FOUR_WAYS = Object.freeze(['left', 'right', 'up', 'down']);
/** Ids of the diagonal directions of square boards; hexagons and triangles have them too. */
export const DIAGONAL_WAYS = Object.freeze(['up-left', 'up-right', 'down-left', 'down-right']);
/** Direction ids through the sides of a hexagon, also the six directions of triangles. */
export const SIX_WAYS = Object.freeze(['left', 'right', ...DIAGONAL_WAYS]);
/** Direction ids through the corners of a hexagon. */
export const CORNER_WAYS = Object.freeze(['up', 'down', 'left-up', 'right-up', 'left-down', 'right-down']);

/**
 * Finds the lines of one direction. Steps must be reversible: no two cells share a next cell.
 * @param {readonly CellId[]} open Cells that can hold a tile.
 * @param {(cell: CellId) => CellId} next Id one step further in the direction, whether it exists or not.
 * @returns {CellId[][]} Lines from the wall end; every open cell is in exactly one.
 */
function linesTowards(open, next) {
  const inside = new Set(open);
  const behind = new Map(open.map((cell) => [next(cell), cell]));
  return open
    .filter((cell) => !inside.has(next(cell)))
    .map((wall) => {
      const line = [wall];
      for (let cell = behind.get(wall); cell !== undefined; cell = behind.get(cell)) line.push(cell);
      return line;
    });
}

/**
 * Builds a board from its places and a step function.
 * @param {{ cells: ViewCell[], width: number, height: number, panels?: Panel[] }} places What to draw.
 * @param {Direction[]} directions Directions a player can use.
 * @param {(cell: CellId, direction: string) => CellId} step Id of the next cell in a direction.
 * @returns {Board} The board.
 */
function buildBoard(places, directions, step) {
  const open = places.cells.filter((cell) => cell.kind !== 'blocked').map((cell) => cell.id);
  const lines = Object.fromEntries(directions.map(({ id }) => [id, linesTowards(open, (cell) => step(cell, id))]));
  return { ...places, open, directions, lines };
}

/** @type {(cell: CellId) => number[]} Coordinates in an id. */
const coordinates = (cell) => cell.split(',').map(Number);

/** @type {(cell: CellId, step: readonly number[]) => CellId} */
const add = (cell, step) => String(coordinates(cell).map((value, axis) => value + step[axis]));

/**
 * Steps to a neighbour on a board of square cells.
 * @param {CellId} cell Id 'x,y'.
 * @param {string} way Direction id.
 * @returns {CellId} Id of the next cell, whether it exists or not.
 */
export function squareStep(cell, way) {
  return add(cell, SQUARE_STEPS[way]);
}

/**
 * Builds a board of square cells at any whole coordinates, x to the right and y down. Ids are 'x,y'.
 * @param {readonly Point[]} points Cells, also negative ones; the board is as large as they need.
 * @param {object} [options] Options.
 * @param {readonly CellId[]} [options.blocked] Cells drawn as fixed blocks; they are among the points.
 * @param {readonly string[]} [options.directions] Direction ids, default the four straight ones.
 * @returns {Board} The board.
 */
export function gridBoard(points, { blocked = [], directions = FOUR_WAYS } = {}) {
  const left = Math.min(...points.map(([x]) => x));
  const top = Math.min(...points.map(([, y]) => y));
  const cells = points.map(([x, y]) => {
    const id = `${x},${y}`;
    /** @type {ViewCell} */
    const cell = { id, x: x - left + 0.5, y: y - top + 0.5, label: `Hàng ${y - top + 1}, cột ${x - left + 1}` };
    return blocked.includes(id) ? { ...cell, kind: 'blocked' } : cell;
  });
  const width = Math.max(...points.map(([x]) => x)) - left + 1;
  const height = Math.max(...points.map(([, y]) => y)) - top + 1;
  return buildBoard(
    { cells, width, height },
    directions.map((id) => SQUARE_DIRECTIONS[id]),
    squareStep,
  );
}

/**
 * Builds a rectangle of square cells. Ids are 'x,y' from the top left.
 * @param {number} width Columns.
 * @param {number} height Rows.
 * @param {object} [options] Options of `gridBoard`, and holes.
 * @param {(x: number, y: number) => boolean} [options.has] Leaves out the cells for which it is false.
 * @param {readonly CellId[]} [options.blocked] Cells drawn as fixed blocks.
 * @param {readonly string[]} [options.directions] Direction ids, default the four straight ones.
 * @returns {Board} The board.
 */
export function rectBoard(width, height, { has = () => true, ...options } = {}) {
  /** @type {Point[]} */
  const points = Array.from({ length: width * height }, (_, index) => [index % width, Math.floor(index / width)]);
  return gridBoard(
    points.filter(([x, y]) => has(x, y)),
    options,
  );
}

/**
 * Lists the cells of a regular hexagon in axial coordinates, row by row, the centre at [0, 0].
 * @param {number} side Cells along a side.
 * @returns {Point[]} Cells [q, r].
 */
export function hexagonCells(side) {
  /** @type {Point[]} */
  const cells = [];
  for (let r = 1 - side; r < side; r += 1) {
    for (let q = Math.max(1 - side, 1 - side - r); q <= Math.min(side - 1, side - 1 - r); q += 1) cells.push([q, r]);
  }
  return cells;
}

/**
 * Builds a board of hexagonal cells with a corner on top. Ids are 'q,r' in axial coordinates: q grows
 * to the right, r down and to the right.
 * @param {readonly Point[]} points Cells, row by row, such as those of `hexagonCells`.
 * @param {object} [options] Options.
 * @param {readonly CellId[]} [options.blocked] Cells drawn as fixed blocks; they are among the points.
 * @param {readonly string[]} [options.directions] Direction ids, default the six through the sides.
 * @returns {Board} The board.
 */
export function hexBoard(points, { blocked = [], directions = SIX_WAYS } = {}) {
  const across = points.map(([q, r]) => q + r / 2);
  const rows = points.map(([, r]) => r);
  const left = Math.min(...across);
  const top = Math.min(...rows);
  const cells = points.map(([q, r], index) => {
    const id = `${q},${r}`;
    /** @type {ViewCell} */
    const cell = {
      id,
      x: across[index] - left + 0.5,
      y: (r - top) * ROW_HEIGHT + HEX_HEIGHT / 2,
      shape: 'hex',
      label: `Hàng ${r - top + 1}, ô ${index - rows.indexOf(r) + 1}`,
    };
    return blocked.includes(id) ? { ...cell, kind: 'blocked' } : cell;
  });
  return buildBoard(
    { cells, width: Math.max(...across) - left + 1, height: (Math.max(...rows) - top) * ROW_HEIGHT + HEX_HEIGHT },
    directions.map((id) => HEX_DIRECTIONS[id]),
    (cell, way) => add(cell, HEX_STEPS[way]),
  );
}

/**
 * Finds the next triangle in a direction. Tiles zigzag along a strip of triangles that share sides.
 * @param {CellId} cell Id 'row,place'; even places point up.
 * @param {string} way Direction id.
 * @returns {CellId} Id of the next cell, whether it exists or not.
 */
function triangleStep(cell, way) {
  const [row, place] = coordinates(cell);
  const right = `${row},${place + 1}`;
  const left = `${row},${place - 1}`;
  const across = place % 2 === 0 ? `${row + 1},${place + 1}` : `${row - 1},${place - 1}`;
  const pointsUp = place % 2 === 0;
  /** @type {Record<string, CellId>} */
  const next = {
    right,
    left,
    'up-right': pointsUp ? right : across,
    'down-left': pointsUp ? across : left,
    'up-left': pointsUp ? left : across,
    'down-right': pointsUp ? across : right,
  };
  return next[way];
}

/**
 * Builds a large triangle cut into triangular cells, one more pair in every row. Ids are 'row,place'
 * from the top and the left. The centre of a cell is the middle of its height, not its centroid.
 * @param {number} rows Rows, also the length of a side.
 * @returns {Board} The board, with the six directions along the sides.
 */
export function triangleBoard(rows) {
  /** @type {ViewCell[]} */
  const cells = [];
  for (let row = 0; row < rows; row += 1) {
    for (let place = 0; place <= 2 * row; place += 1) {
      cells.push({
        id: `${row},${place}`,
        x: (rows - row + place) / 2,
        y: (row + 0.5) * ROW_HEIGHT,
        shape: place % 2 === 0 ? 'tri-up' : 'tri-down',
        label: `Hàng ${row + 1}, ô ${place + 1}`,
      });
    }
  }
  return buildBoard(
    { cells, width: rows, height: rows * ROW_HEIGHT },
    SIX_WAYS.map((id) => HEX_DIRECTIONS[id]),
    triangleStep,
  );
}

/**
 * @typedef {object} ExtraAxis An axis beyond the two of a panel.
 * @property {number} size Cells along the axis.
 * @property {[string, string]} ways Labels of the directions towards the first and the last cell.
 * @property {[string, string]} keys Keys of these two directions.
 */

/** Names of the axes in direction ids: 'z-' moves towards 0 on the third axis. */
const AXES = 'xyzwv';

/**
 * Builds a board of three or more dimensions out of flat panels. Ids are the coordinates, 'x,y,z'...
 * Inside a panel x runs to the right and y down, with the ids and keys of the four straight
 * directions; the other axes have no swipe, only buttons and keys: 'z-', 'z+', 'w-' and so on.
 * @param {number} width Size of x.
 * @param {number} height Size of y.
 * @param {readonly ExtraAxis[]} axes The other axes.
 * @param {(rest: number[]) => { column: number, row: number, label?: string }} panelAt Place and label of the panel with these
 * other coordinates.
 * @returns {Board} The board.
 */
export function spaceBoard(width, height, axes, panelAt) {
  /** @type {number[][]} */
  let depths = [[]];
  for (const { size } of axes) {
    depths = Array.from({ length: size }, (_, index) => depths.map((rest) => [...rest, index])).flat();
  }
  const panels = depths.map((rest) => {
    const { column, row, label } = panelAt(rest);
    return { x: column * (width + PANEL_GAP), y: PANEL_GAP + row * (height + PANEL_GAP), width, height, label };
  });
  const flat = rectBoard(width, height);
  const cells = depths.flatMap((rest, index) =>
    flat.cells.map((cell) => ({
      id: `${cell.id},${rest}`,
      x: cell.x + panels[index].x,
      y: cell.y + panels[index].y,
      label: [panels[index].label, cell.label?.toLowerCase()].filter(Boolean).join(', '),
    })),
  );
  /** @type {Record<string, number[]>} */
  const steps = {};
  const directions = [...flat.directions];
  for (const { id } of flat.directions) steps[id] = [...SQUARE_STEPS[id], ...axes.map(() => 0)];
  for (const [index, { ways, keys }] of axes.entries()) {
    for (const [side, sign] of ['-', '+'].entries()) {
      const id = `${AXES[index + 2]}${sign}`;
      directions.push(direction(id, ways[side], null, keys[side]));
      steps[id] = [0, 0, ...axes.map((_, axis) => (axis === index ? side * 2 - 1 : 0))];
    }
  }
  const right = Math.max(...panels.map((panel) => panel.x + panel.width));
  const bottom = Math.max(...panels.map((panel) => panel.y + panel.height));
  return buildBoard({ cells, width: right, height: bottom, panels }, directions, (cell, way) => add(cell, steps[way]));
}

/**
 * Builds a square board whose opposite edges join. Every line is a ring cut at one seam, where tiles stop.
 * @param {number} size Cells along a side.
 * @param {(row: number) => number} rowSeam For a row, the column just left of its seam.
 * @param {(column: number) => number} columnSeam For a column, the row just above its seam.
 * @returns {Board} The board, with ids 'x,y' and the four straight directions.
 */
export function torusBoard(size, rowSeam, columnSeam) {
  const all = Array.from({ length: size }, (_, index) => index);
  /** @type {(seam: number) => number[]} Places from the seam back; the other side counts forward from it. */
  const before = (seam) => all.map((offset) => (seam - offset + size) % size);
  /** @type {(seam: number) => number[]} */
  const after = (seam) => before(seam).reverse();
  return {
    ...rectBoard(size, size),
    lines: {
      right: all.map((y) => before(rowSeam(y)).map((x) => `${x},${y}`)),
      left: all.map((y) => after(rowSeam(y)).map((x) => `${x},${y}`)),
      down: all.map((x) => before(columnSeam(x)).map((y) => `${x},${y}`)),
      up: all.map((x) => after(columnSeam(x)).map((y) => `${x},${y}`)),
    },
  };
}

/**
 * Puts separate boards side by side so that one swipe moves all of them. Ids get the name of their
 * board in front: 'a:0,0'. The boards must have the same directions.
 * @param {readonly { name: string, label: string, board: Board }[]} parts Boards from left to right.
 * @returns {Board} One board with a panel for each part; its lines keep the order of the parts.
 */
export function joinBoards(parts) {
  let x = 0;
  const placed = parts.map((part) => {
    const panel = { x, y: PANEL_GAP, width: part.board.width, height: part.board.height, label: part.label };
    x += part.board.width + PANEL_GAP;
    return { ...part, panel };
  });
  const { directions } = parts[0].board;
  return {
    width: x - PANEL_GAP,
    height: PANEL_GAP + Math.max(...parts.map(({ board }) => board.height)),
    cells: placed.flatMap(({ name, label, board, panel }) =>
      board.cells.map((cell) => ({
        ...cell,
        id: `${name}:${cell.id}`,
        x: cell.x + panel.x,
        y: cell.y + panel.y,
        label: `${label}, ${cell.label?.toLowerCase()}`,
      })),
    ),
    open: parts.flatMap(({ name, board }) => board.open.map((id) => `${name}:${id}`)),
    directions,
    lines: Object.fromEntries(
      directions.map(({ id }) => [
        id,
        parts.flatMap(({ name, board }) => board.lines[id].map((line) => line.map((cell) => `${name}:${cell}`))),
      ]),
    ),
    panels: placed.map(({ panel }) => panel),
  };
}

/**
 * Lists the neighbours of every open cell: the cells next to it on any line of the board.
 * @param {Board} board Board.
 * @returns {Map<CellId, CellId[]>} Neighbours by cell, each once, in the order of the directions.
 */
export function neighbours(board) {
  /** @type {Map<CellId, Set<CellId>>} */
  const found = new Map(board.open.map((cell) => [cell, new Set()]));
  for (const line of Object.values(board.lines).flat()) {
    for (let index = 1; index < line.length; index += 1) found.get(line[index])?.add(line[index - 1]);
  }
  return new Map([...found].map(([cell, near]) => [cell, [...near]]));
}

/**
 * Tests a board, or one part of a linked board, for the usual loss.
 * @param {ReadonlyMap<CellId, CellId[]>} near Cells to look at with their neighbours, from `neighbours`.
 * @param {readonly { cell: CellId, value: number }[]} tiles Tiles.
 * @returns {boolean} Whether all these cells are full and no two neighbours are equal.
 */
export function isJammed(near, tiles) {
  const values = new Map(tiles.map(({ cell, value }) => [cell, value]));
  return [...near].every(
    ([cell, others]) => values.has(cell) && others.every((other) => values.get(other) !== values.get(cell)),
  );
}

/**
 * Remembers the boards of a mode whose board follows from a field of its state. Field values are shared
 * between states and never changed, so each needs its board only once.
 * @template {object} Value
 * @param {(value: Value) => Board} build Builds the board for a field value.
 * @returns {(value: Value) => Board} The same, without repeated work.
 */
export function rememberBoard(build) {
  /** @type {WeakMap<Value, Board>} */
  const known = new WeakMap();
  return (value) => {
    const board = known.get(value) ?? build(value);
    known.set(value, board);
    return board;
  };
}
