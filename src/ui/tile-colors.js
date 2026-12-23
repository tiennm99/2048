/**
 * Looks of the blocks, modelled on patterned cement floor tiles. Every value has its own colour and
 * its own corner motif. A motif is always further from the number's colour than the tile itself, or
 * close enough to keep the number readable where the two overlap.
 */

/** @typedef {{ tile: string, motif: string, ink: string, path: string }} TileLook */

/** Shapes for one corner or edge of a 100 x 100 tile; each is drawn four times, a quarter turn apart. */
const MOTIFS = {
  quarter: 'M0 0H25A25 25 0 0 1 0 25Z',
  ring: 'M19 0H30A30 30 0 0 1 0 30V19A19 19 0 0 0 19 0Z',
  triangle: 'M0 0H31L0 31Z',
  petal: 'M5 5C24 3 31 13 33 33C13 31 3 24 5 5Z',
  steps: 'M0 0H30V10H20V20H10V30H0Z',
  arch: 'M32 0A18 18 0 0 0 68 0Z',
  gem: 'M30 0L50 17L70 0Z',
  square: 'M9 9H25V25H9Z',
  band: 'M0 7H100V13H0Z',
  target: 'M0 0H12A12 12 0 0 1 0 12ZM20 0H29A29 29 0 0 1 0 29V20A20 20 0 0 0 20 0Z',
  fan: 'M0 0H34L12 12L0 34Z',
  star: 'M5 5C24 3 31 13 33 33C13 31 3 24 5 5ZM38 0L50 14L62 0Z',
};

/** @type {[string, string, string, keyof typeof MOTIFS][]} Tile, motif, number, shape; from 2 up. */
const LOOKS = [
  ['#f7ecd4', '#e3c795', '#3a2413', 'quarter'],
  ['#86cdea', '#c3e9f7', '#0b2e40', 'ring'],
  ['#f58b45', '#fbb988', '#371302', 'triangle'],
  ['#c5352c', '#93211b', '#ffffff', 'petal'],
  ['#2558bd', '#173b86', '#ffffff', 'steps'],
  ['#ffd034', '#fff0a8', '#3d2a00', 'arch'],
  ['#f59fc0', '#fcd3e2', '#470c28', 'gem'],
  ['#6f3fb0', '#4b2580', '#ffffff', 'square'],
  ['#a6d63f', '#d5f08f', '#1f3000', 'target'],
  ['#7a4327', '#532a15', '#ffffff', 'band'],
  ['#1b1512', '#8a1f18', '#ffd45c', 'star'],
  ['#1fb8a6', '#8be5d9', '#00201c', 'fan'],
  ['#b01c6c', '#7c0f49', '#ffffff', 'ring'],
  ['#4d5f73', '#33414f', '#ffffff', 'triangle'],
  ['#cbb8ff', '#ebe3ff', '#24124f', 'petal'],
  ['#686510', '#464405', '#ffffff', 'steps'],
];

/** @type {Record<NonNullable<import('../modes/contract.js').ViewTile['tone']>, [string, string, string]>} */
const TONES = {
  red: ['#c5352c', '#93211b', '#ffffff'],
  blue: ['#2558bd', '#173b86', '#ffffff'],
  stone: ['#9c9a8e', '#b9b7ab', '#1c1a14'],
  // White and green, since the cream of a 2 would make a sign look like a number.
  tool: ['#ffffff', '#6fc792', '#0f3a30'],
};

/**
 * Gives the look of a colour step. Past the last colour they start over with other motifs; the text
 * always tells the tiles apart.
 * @param {number} step Colour step, a whole number from 0 up.
 * @param {keyof typeof TONES} [tone] Colours that replace those of the step.
 * @returns {TileLook} Colours and motif.
 */
export function stepLook(step, tone) {
  const look = LOOKS[step % LOOKS.length];
  const [tile, motif, ink] = tone ? TONES[tone] : look;
  const shapes = Object.keys(MOTIFS);
  const turn = Math.floor(step / LOOKS.length) * 5;
  const shape = turn === 0 ? look[3] : shapes[(shapes.indexOf(look[3]) + turn) % shapes.length];
  return { tile, motif, ink, path: MOTIFS[/** @type {keyof typeof MOTIFS} */ (shape)] };
}

/**
 * Gives the colour step of a power of two.
 * @param {number} value Block value, from 2 up.
 * @returns {number} 0 for 2, 1 for 4 and so on.
 */
export function valueStep(value) {
  return Math.round(Math.log2(value)) - 1;
}

/**
 * Gives the look of a block.
 * @param {number} value Block value, a power of two from 2 up.
 * @returns {TileLook} Colours and motif.
 */
export function tileLook(value) {
  return stepLook(valueStep(value));
}

/**
 * Writes a block value in at most four characters: 8192, then 16K, 512K, 1M...
 * @param {number} value Block value, a power of two.
 * @returns {string} Text for the block.
 */
export function tileText(value) {
  if (value < 16384) return String(value);
  const units = ['K', 'M', 'G', 'T', 'P', 'E'];
  let short = value / 1024;
  let unit = 0;
  while (short >= 1024) {
    short /= 1024;
    unit += 1;
  }
  return `${short}${units[unit]}`;
}
