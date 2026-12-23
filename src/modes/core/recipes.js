/**
 * Merge recipes and the line resolvers that use them.
 *
 * A line reaches a resolver as its slots from the wall end, each a tile or null. The resolver answers
 * with placements: which tiles go to which slot, and what they become there.
 */

/** @typedef {import('./turn.js').Tile} Tile */
/** @typedef {import('./turn.js').Turn} Turn */
/**
 * @typedef {number | { value: number, [tag: string]: any }} Made What a new tile holds: its value alone,
 * or its value and tags.
 */
/**
 * @typedef {object} Placement
 * @property {number} at Slot of the tile, or of the first result.
 * @property {Tile[]} parts Tiles taken from the line, wall end first; a single one when it only moves.
 * @property {Made | Made[]} [make] Results in slots `at`, `at + 1`...; at most one for each part, an empty
 * list when all parts vanish. Left out when the tile only moves.
 * @property {number} [points] Points, when they are not what the mode's `points` gives.
 */
/** @typedef {(slots: (Tile | null)[], turn: Turn) => Placement[]} Resolver */
/**
 * Looks at the tiles from one position of a line to its end and says how many of the first ones merge
 * and into what; null when it does not apply.
 * @typedef {(rest: Tile[], turn: Turn) => { take: number, make: Made | Made[], points?: number } | null} Recipe
 */

/**
 * Turns what a recipe makes into a list of tile contents.
 * @param {Made | Made[]} make One result or several.
 * @returns {{ value: number, [tag: string]: any }[]} Values with their tags.
 */
export function contents(make) {
  return (Array.isArray(make) ? make : [make]).map((one) => (typeof one === 'number' ? { value: one } : one));
}

/**
 * Makes a recipe for a fixed number of equal tiles.
 * @param {number} [count] How many tiles merge.
 * @param {(value: number, parts: Tile[], turn: Turn) => Made | Made[] | null} [result] What they make;
 * null when they do not merge. The default is their sum.
 * @returns {Recipe} The recipe.
 */
export function equalTiles(count = 2, result = (value) => value * count) {
  return (rest, turn) => {
    const parts = rest.slice(0, count);
    if (parts.length < count || parts.some((tile) => tile.value !== parts[0].value)) return null;
    const make = result(parts[0].value, parts, turn);
    return make === null ? null : { take: count, make };
  };
}

/**
 * Makes a recipe for a whole run of two or more equal tiles, however long.
 * @param {(value: number, parts: Tile[], turn: Turn) => Made | Made[] | null} result What the run makes;
 * null when a run of this length does not merge.
 * @returns {Recipe} The recipe.
 */
export function equalRun(result) {
  return (rest, turn) => {
    const end = rest.findIndex((tile) => tile.value !== rest[0].value);
    const parts = end < 0 ? rest : rest.slice(0, end);
    const make = parts.length < 2 ? null : result(rest[0].value, parts, turn);
    return make === null ? null : { take: parts.length, make };
  };
}

/**
 * Makes a recipe for a fixed number of tiles whose order does not matter.
 * @param {number} count How many tiles merge.
 * @param {(values: number[], parts: Tile[], turn: Turn) => Made | Made[] | null} result What they make, from
 * their values in rising order; null when they do not merge.
 * @returns {Recipe} The recipe.
 */
export function anyOrder(count, result) {
  return (rest, turn) => {
    const parts = rest.slice(0, count);
    if (parts.length < count) return null;
    const values = parts.map((tile) => tile.value).sort((a, b) => a - b);
    const make = result(values, parts, turn);
    return make === null ? null : { take: count, make };
  };
}

/**
 * Makes the usual resolver: tiles pack against the wall, then from the wall on the first recipe that
 * applies takes its tiles. A result never merges again in the same slide. A merge whose result would be
 * too large to stay exact does not happen.
 * @param {readonly Recipe[]} recipes Recipes, the most important one first; none to only pack.
 * @returns {Resolver} The resolver.
 */
export function packing(recipes) {
  return (slots, turn) => {
    const tiles = slots.filter((tile) => tile !== null);
    /** @type {Placement[]} */
    const placements = [];
    let at = 0;
    for (let index = 0; index < tiles.length; ) {
      const rest = tiles.slice(index);
      /** @type {ReturnType<Recipe>} */
      let merge = null;
      for (const recipe of recipes) merge ??= exact(recipe(rest, turn));
      const { take, ...result } = merge ?? { take: 1 };
      placements.push({ at, parts: rest.slice(0, take), ...result });
      at += merge ? contents(merge.make).length : 1;
      index += take;
    }
    return placements;
  };
}

/**
 * Drops a merge that would lose digits.
 * @param {ReturnType<Recipe>} merge Merge or null.
 * @returns {ReturnType<Recipe>} The merge, or null.
 */
function exact(merge) {
  if (merge === null) return null;
  return contents(merge.make).every(({ value }) => Math.abs(value) <= Number.MAX_SAFE_INTEGER) ? merge : null;
}
