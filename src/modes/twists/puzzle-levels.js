/**
 * Levels of the puzzle mode, made for this game: drawn at random, then chosen by hand from those that an
 * exhaustive search could solve. A row lists its cells from the left: '.' is empty, '#' a fixed block and
 * a digit a tile. `best` is the least number of moves that leaves one tile; the tests prove it again.
 * @type {readonly ({ rows: string[], best: number })[]}
 */
export const LEVELS = Object.freeze([
  { rows: ['55#.', '....', '...6', '..#.'], best: 2 },
  { rows: ['..65', '#5##', '...#', '....'], best: 3 },
  { rows: ['.6.6', '#..#', '.7..', '....'], best: 4 },
  { rows: ['.35.', '#.3#', '....', '.4..'], best: 5 },
  { rows: ['.544', '#453', '..3.', '.#7.'], best: 6 },
  { rows: ['6553', '6..4', '4..3', '4...'], best: 7 },
  { rows: ['344.', '.5.4', '#.5#', '.3..'], best: 8 },
  { rows: ['34#.', '544.', '..43', '33#.'], best: 9 },
  { rows: ['31#2', '#3.2', '2#13', '2114'], best: 10 },
  { rows: ['6.44', '5423', '1531', '.354'], best: 11 },
  { rows: ['1465', '55.4', '22.1', '52.4'], best: 12 },
  { rows: ['5335', '344.', '545.', '2452'], best: 13 },
  { rows: ['4555', '3##5', '.#34', '54.5'], best: 14 },
  { rows: ['#515', '6.53', '54##', '1.25'], best: 15 },
  { rows: ['3454', '26#6', '4#24', '4...'], best: 16 },
  { rows: ['454.', '44#5', '5#45', '4.#5'], best: 17 },
  { rows: ['#7.5', '3#42', '32#.', '435.'], best: 18 },
  { rows: ['6465', '55#3', '#.3#', '#...'], best: 19 },
  { rows: ['5455', '###5', '.#44', '4454'], best: 20 },
  { rows: ['4#53', '52#5', '55#2', '4.54'], best: 22 },
]);
