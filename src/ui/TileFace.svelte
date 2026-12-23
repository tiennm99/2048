<script>
  import { CENTROID, SHAPES } from './shapes.js';
  import { stepLook, tileText, valueStep } from './tile-colors.js';

  /**
   * A power of two only needs `value`; any other tile gives its own `text` and `look`.
   * @type {{
   *   value?: number,
   *   text?: string,
   *   look?: number,
   *   tone?: import('../modes/contract.js').ViewTile['tone'],
   *   shape?: import('./shapes.js').Shape,
   *   note?: string,
   *   hidden?: boolean,
   *   effect?: 'none' | 'load' | 'appear' | 'pop',
   * }}
   */
  const {
    value = 2,
    text = tileText(value),
    look = valueStep(value),
    tone,
    shape = 'square',
    note = '',
    hidden = false,
    effect = 'none',
  } = $props();

  /** Font size by number of characters, in cells; longer texts keep the width of four characters. */
  const SIZES = [0.56, 0.56, 0.5, 0.4, 0.32];
  /** Room of a wide letter, in digits. */
  const WIDE = 1.6;
  /** Triangles are narrow around their centre. */
  const NARROW = 0.62;

  const colours = $derived(stepLook(look, tone));
  const face = $derived(hidden ? '?' : text);
  const length = $derived([...face].length);
  /** Wide letters, as in Mg24, need smaller type than as many digits. */
  const squeeze = $derived(length < 3 ? 1 : length / (length + (face.match(/[MW]/g)?.length ?? 0) * (WIDE - 1)));
  const isTriangle = $derived(shape === 'tri-up' || shape === 'tri-down');
  const fontSize = $derived((SIZES[length] ?? 1.3 / length) * squeeze * (isTriangle ? NARROW : 1));
  const outline = $derived(shape === 'square' ? null : SHAPES[shape]);

  /**
   * Places a motif, drawn for the top left corner of a square, in a corner of another shape.
   * @param {import('./shapes.js').Point} corner Corner, from the centre of the tile.
   * @returns {string} SVG transform.
   */
  function toCorner([x, y]) {
    const lower = shape === 'tri-up' ? CENTROID : shape === 'tri-down' ? -CENTROID : 0;
    const inwards = (Math.atan2(lower - y, -x) * 180) / Math.PI;
    return `translate(${x * 100} ${y * 100}) rotate(${inwards - 45}) scale(${isTriangle ? 0.6 : 0.72})`;
  }
</script>

<!-- Fills its parent, which may be wider than tall; the text scales with the inherited --cell size. -->
<div
  class={['face', effect, { covered: hidden, shaped: outline }]}
  style:background={hidden ? null : colours.tile}
  style:color={hidden ? null : colours.ink}
  style:clip-path={outline?.clip}
>
  {#if outline}
    {const { left, top, width, height, points } = $derived(outline)}
    {const edge = $derived(`M${points.map(([x, y]) => `${x * 100} ${y * 100}`).join('L')}Z`)}
    <svg viewBox="{left * 100} {top * 100} {width * 100} {height * 100}" aria-hidden="true">
      {#if !hidden}
        <g fill={colours.motif}>
          {#each outline.corners as corner, index (index)}<path d={colours.path} transform={toCorner(corner)} />{/each}
        </g>
      {/if}
      <path d={edge} fill="none" stroke="rgb(255 255 255 / 0.28)" stroke-width="5" />
      <!-- The same outline a little higher leaves only the lower edge in the shade. -->
      <path d="{edge}{`M${points.map(([x, y]) => `${x * 100} ${y * 100 - 5.5}`).join('L')}Z`}" fill="rgb(0 0 0 / 0.2)" fill-rule="evenodd" />
    </svg>
  {:else if !hidden}
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" fill={colours.motif}>
      {#each [0, 90, 180, 270] as angle (angle)}
        <path d={colours.path} transform="rotate({angle} 50 50)" />
      {/each}
    </svg>
  {/if}
  <span class={shape} style:font-size="calc(var(--cell) * {fontSize})">{face}</span>
  {#if note && !hidden}<small class={shape}>{note}</small>{/if}
</div>

<style>
  .face {
    position: relative;
    display: grid;
    place-items: center;
    width: 100%;
    height: 100%;
    overflow: hidden;
    border-radius: calc(var(--cell) * 0.09);
    box-shadow:
      inset 0 0 0 max(1px, calc(var(--cell) * 0.025)) rgb(255 255 255 / 0.28),
      inset 0 calc(var(--cell) * -0.055) 0 rgb(0 0 0 / 0.2);
  }
  .shaped {
    border-radius: 0;
    box-shadow: none;
  }
  .covered {
    background: repeating-linear-gradient(45deg, var(--shutter) 0 12%, var(--shutter-dark) 12% 24%);
    color: #ffd45c;
  }
  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  span {
    position: relative;
    font-weight: 800;
    line-height: 1;
    letter-spacing: -0.03em;
    font-variant-numeric: lining-nums tabular-nums;
    white-space: nowrap;
  }
  /* The box of a triangle is centred higher or lower than the triangle itself. */
  .tri-up {
    top: 16%;
  }
  .tri-down {
    top: -16%;
  }
  small {
    position: absolute;
    top: 5%;
    right: 7%;
    font-size: max(8px, calc(var(--cell) * 0.19));
    font-weight: 800;
    line-height: 1;
  }
  small:not(.square) {
    inset: auto 0 9%;
    text-align: center;
  }
  /* A triangle has its free room towards the tip. */
  small.tri-up {
    inset: 24% 0 auto;
  }
  small.tri-down {
    inset: auto 0 24%;
  }

  .pop { animation: pop 170ms ease-out; }
  .load { animation: load 160ms ease-out; }
  .appear { animation: appear 130ms ease-out; }
  @keyframes pop {
    0% { transform: scale(0.9); }
    45% { transform: scale(1.17); }
    100% { transform: scale(1); }
  }
  @keyframes load {
    from { transform: translateY(35%) scale(0.5); }
    to { transform: none; }
  }
  @keyframes appear {
    from { transform: scale(0.2); opacity: 0.4; }
    to { transform: none; }
  }
  @media (prefers-reduced-motion: reduce) {
    .face { animation: none; }
  }
</style>
