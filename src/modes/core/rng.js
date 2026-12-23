/**
 * Random draws from the generator kept in the state. Every helper takes a holder: an object of its
 * own caller, such as `turn.state`, whose `rng` field it advances. Never pass a state that was
 * already returned, because states are not mutated.
 */

/** @typedef {{ rng: number }} Holder */
/**
 * @template T
 * @typedef {readonly (readonly [T, number])[]} Weighted Pairs of an item and its weight. Weights may
 * have any positive total; an item of weight 0 is never drawn.
 */

/**
 * Draws a number (mulberry32). All other helpers are built on this one.
 * @param {Holder} holder Owner of the generator; one draw.
 * @returns {number} At least 0 and below 1.
 */
export function random(holder) {
  holder.rng = (holder.rng + 0x6d2b79f5) >>> 0;
  let t = Math.imul(holder.rng ^ (holder.rng >>> 15), holder.rng | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
}

/**
 * Decides whether something with a given probability happens.
 * @param {Holder} holder Owner of the generator; one draw.
 * @param {number} probability From 0, never, to 1, always.
 * @returns {boolean} True when it happens.
 */
export function chance(holder, probability) {
  return random(holder) < probability;
}

/**
 * Draws a whole number, all equally likely.
 * @param {Holder} holder Owner of the generator; one draw.
 * @param {number} from Smallest number.
 * @param {number} to Largest number, included.
 * @returns {number} The number.
 */
export function randomInt(holder, from, to) {
  return from + Math.floor(random(holder) * (to - from + 1));
}

/**
 * Draws one item, all equally likely.
 * @template T
 * @param {Holder} holder Owner of the generator; one draw, also for a single item.
 * @param {readonly T[]} items At least one item.
 * @returns {T} The item.
 */
export function pick(holder, items) {
  return items[randomInt(holder, 0, items.length - 1)];
}

/**
 * Draws one item by weight.
 * @template T
 * @param {Holder} holder Owner of the generator; one draw.
 * @param {Weighted<T>} table Items and weights.
 * @returns {T} The item.
 */
export function weighted(holder, table) {
  const usable = table.filter(([, weight]) => weight > 0);
  let rest = random(holder) * usable.reduce((sum, [, weight]) => sum + weight, 0);
  const found = usable.find(([, weight]) => (rest -= weight) < 0);
  // Rounding can leave a tiny rest after the last item.
  return (found ?? usable[usable.length - 1])[0];
}

/**
 * Puts items in random order, all orders equally likely.
 * @template T
 * @param {Holder} holder Owner of the generator; one draw for every item but one.
 * @param {readonly T[]} items Items; not changed.
 * @returns {T[]} New list.
 */
export function shuffle(holder, items) {
  const list = [...items];
  for (let last = list.length - 1; last > 0; last -= 1) {
    const other = randomInt(holder, 0, last);
    [list[last], list[other]] = [list[other], list[last]];
  }
  return list;
}

/**
 * Takes the next item of a shuffled bag kept in a state field. An empty bag is filled and shuffled first.
 * @template T
 * @param {Holder & Record<string, any>} holder Owner of the generator and of the bag.
 * @param {string} field Name of the field with the items left; start it as an empty list.
 * @param {readonly T[]} items Content of a full bag.
 * @returns {T} The item.
 */
export function drawBag(holder, field, items) {
  const [item, ...left] = holder[field].length > 0 ? holder[field] : shuffle(holder, items);
  holder[field] = left;
  return item;
}
