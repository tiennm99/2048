import { cardColumns, dropNeighbours, dropPairs, shortColumns } from './columns.js';
import { pathDoubling, pathEqual } from './paths.js';
import { placeThree, placeThreeHex } from './places.js';
import { numberSnake } from './snake.js';
import { sphereFusion, sphereIsotopes } from './sphere.js';
import { swapThree, swapThreeCylinder } from './swaps.js';
import { tapToTen, tapWithBombs } from './taps.js';

/** @type {import('../contract.js').Mode[]} Modes played by columns, paths, taps, places and swaps. */
export default [
  dropPairs,
  dropNeighbours,
  cardColumns,
  shortColumns,
  pathDoubling,
  pathEqual,
  tapToTen,
  tapWithBombs,
  placeThree,
  placeThreeHex,
  swapThree,
  swapThreeCylinder,
  numberSnake,
  sphereFusion,
  sphereIsotopes,
];
