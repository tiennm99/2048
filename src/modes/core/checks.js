/** Checks for data read from storage, used by `isState` and by the field and tag checks of modes. */

/**
 * @param {unknown} value Anything.
 * @returns {value is number} Whether it is a whole number from 0 up that is still exact.
 */
export function isCount(value) {
  return Number.isSafeInteger(value) && Number(value) >= 0;
}

/**
 * @param {unknown} value Anything.
 * @returns {value is boolean} Whether it is true or false.
 */
export function isFlag(value) {
  return typeof value === 'boolean';
}

/**
 * @param {unknown} value Anything.
 * @returns {boolean} Whether it is 2, 4, 8 and so on, within the exact numbers.
 */
export function isPowerOfTwo(value) {
  return isCount(value) && value >= 2 && Number.isInteger(Math.log2(value));
}

/**
 * Makes the check of a bag filled by `drawBag`.
 * @param {readonly unknown[]} items Content of a full bag; plain values.
 * @returns {(value: unknown) => boolean} Whether a value is a part of that bag.
 */
export function isBagOf(items) {
  return (value) => {
    if (!Array.isArray(value)) return false;
    const left = [...items];
    return value.every((item) => {
      const index = left.indexOf(item);
      if (index >= 0) left.splice(index, 1);
      return index >= 0;
    });
  };
}
