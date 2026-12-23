import anyPair from './any-pair.js';
import decay from './decay.js';
import leftovers from './leftovers.js';
import movingRules from './moving-rules.js';
import operators from './operators.js';
import sets from './sets.js';
import signs from './signs.js';
import sums from './sums.js';

/** @type {import('../contract.js').Mode[]} */
export default [...anyPair, ...signs, ...operators, ...sets, ...decay, ...sums, ...leftovers, ...movingRules];
