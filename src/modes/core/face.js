import { tileText } from '../../ui/tile-colors.js';

/**
 * Writes any tile number in few characters: powers of two like the shooter does (16K is 16384), other
 * numbers in full up to five digits and then rounded (177K is 177147), halves as 1/2, 1/4 and so on. The
 * decimal sign is a comma, as in the scores.
 * @param {number} value Any number; may be negative.
 * @returns {string} Text for a tile.
 */
export function numberText(value) {
  if (value < 0) return `−${numberText(-value)}`;
  if (value > 0 && value < 1) return `1/${numberText(1 / value)}`;
  if (value < 1e5 && !Number.isInteger(Math.log2(value))) return String(value).replace('.', ',');
  if (value < 16384 || Number.isInteger(Math.log2(value))) return tileText(value);
  const power = Math.min(5, Math.floor(Math.log10(value) / 3));
  const short = value / 1000 ** power;
  const digits = short < 10 ? 1 : 0;
  return `${String(Math.floor(short * 10 ** digits) / 10 ** digits).replace('.', ',')}${'KMGTP'[power - 1]}`;
}

/**
 * Shows a number tile.
 * @param {number} value Number on the tile.
 * @param {number} [look] Colour step; the default is that of classic 2048 tiles, 2 being step 0.
 * @returns {{ text: string, look: number }} Text and colour step.
 */
export function numberFace(value, look = Math.log2(Math.abs(value)) - 1) {
  return { text: numberText(value), look: Math.max(0, Math.round(look)) };
}

/**
 * Makes the face of modes whose tiles follow a list of numbers: the colour step is the place in it.
 * @param {readonly number[]} numbers The numbers in rising order; larger ones get further steps.
 * @returns {(tile: { value: number }) => { text: string, look: number }} Face for a mode definition.
 */
export function ladderFace(numbers) {
  return ({ value }) => {
    const place = numbers.findIndex((number) => number >= value);
    return numberFace(value, place < 0 ? numbers.length : place);
  };
}
