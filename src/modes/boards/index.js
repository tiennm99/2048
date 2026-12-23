import hex from './hex.js';
import linked from './linked.js';
import shapes from './shapes.js';
import sizes from './sizes.js';
import space from './space.js';
import triangles from './triangles.js';

/** @type {import('../contract.js').Mode[]} */
export default [...sizes, ...hex, ...triangles, ...space, ...shapes, ...linked];
