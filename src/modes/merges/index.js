import bases from './bases.js';
import divisors from './divisors.js';
import runs from './runs.js';
import sequences from './sequences.js';
import threes from './threes.js';

/** @type {import('../contract.js').Mode[]} */
export default [...threes, ...runs, ...divisors, ...sequences, ...bases];
