import clocks from './clocks.js';
import goals from './goals.js';
import motion from './motion.js';
import opponents from './opponents.js';
import puzzles from './puzzles.js';
import spawns from './spawns.js';
import toolbox from './toolbox.js';

/** @type {import('../contract.js').Mode[]} */
export default [...motion, ...spawns, ...opponents, ...goals, ...puzzles, ...toolbox, ...clocks];
