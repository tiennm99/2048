<script>
  import { COLS, ROWS, canShoot } from '../game/engine.js';
  import { LAUNCH_ROW } from './game-session.svelte.js';
  import { tileLook, tileText } from './tile-colors.js';
  import TileFace from './TileFace.svelte';

  /** @type {{ session: import('./game-session.svelte.js').GameSession }} */
  const { session } = $props();

  const LANES = Array.from({ length: COLS }, (_, lane) => lane);
  const CELLS = Array.from({ length: COLS * ROWS }, (_, index) => ({ lane: index % COLS, row: Math.floor(index / COLS) }));

  /** @type {HTMLElement} */
  let stage;
  /** @type {HTMLButtonElement[]} */
  const laneButtons = $state([]);
  /**
   * Pointers held down on the board, the latest to move last. Each shoots on its own release, so
   * two thumbs can overlap. The lane is null while the pointer is outside the board.
   * @type {{ id: number, lane: number | null }[]}
   */
  let held = $state.raw([]);
  let sawPointer = false;

  const { current, next, lanes, over } = $derived(session.game);
  const accepts = $derived(LANES.map((lane) => canShoot(lanes, lane, current.value)));
  const outside = $derived(held.at(-1)?.lane === null);
  const showGhost = $derived(!session.busy && !over && !outside);

  /** @typedef {import('./game-session.svelte.js').Tile} Tile */

  /**
   * @param {Tile} tile Tile to look at.
   * @returns {boolean} Whether it waits in the launcher.
   */
  function isLoaded(tile) {
    return tile.row === LAUNCH_ROW;
  }

  /**
   * @param {Tile} tile Tile to look at.
   * @returns {number} Its lane; the block in the launcher follows the aim.
   */
  function laneOf(tile) {
    return isLoaded(tile) ? session.aim : tile.lane;
  }

  // Focus follows the aim, so Enter always shoots the lane that is highlighted.
  $effect(() => {
    const target = laneButtons[session.aim];
    if (document.activeElement !== target && laneButtons.includes(/** @type {any} */ (document.activeElement))) {
      target.focus();
    }
  });

  /** Moves keyboard focus to the lane under the launcher. */
  export function focusLane() {
    laneButtons[session.aim].focus({ preventScroll: true });
  }

  /**
   * @param {number} row Row, the overflow row and the launcher included.
   * @returns {number} Distance from the top, in cells.
   */
  function top(row) {
    if (row < ROWS) return row;
    return row === LAUNCH_ROW ? ROWS + 1.24 : ROWS + 0.12;
  }

  /**
   * @param {number} lane Lane index.
   * @returns {string} Spoken description of the lane.
   */
  function describe(lane) {
    const blocks = lanes[lane];
    if (blocks.length === 0) return `Làn ${lane + 1}, trống`;
    const values = blocks.map(({ value }) => value).join(', ');
    const full = blocks.length < ROWS ? '' : accepts[lane] ? ', đầy nhưng nhận khối này' : ', đầy';
    return `Làn ${lane + 1}${full}, từ trên xuống: ${values}`;
  }

  /**
   * @param {PointerEvent} event Pointer to find.
   * @returns {number | null} Lane under the pointer, or null outside the board.
   */
  function laneAt({ clientX, clientY }) {
    const box = stage.getBoundingClientRect();
    if (clientX < box.left || clientX > box.right || clientY < box.top || clientY > box.bottom) return null;
    const border = stage.clientLeft;
    const lane = Math.floor(((clientX - box.left - border) / (box.width - 2 * border)) * COLS);
    return Math.min(Math.max(lane, 0), COLS - 1);
  }

  /** @param {number | null} [lane] Lane to aim at, if any. */
  function aimAt(lane = null) {
    if (lane !== null) session.aimAt(lane);
  }

  /**
   * @param {PointerEvent} event Pointer event.
   * @returns {boolean} Whether the pointer was pressed on the board and is still down.
   */
  function isHeld({ pointerId }) {
    return held.some(({ id }) => id === pointerId);
  }

  /** @param {PointerEvent} event Event of a pointer that is down. */
  function hold(event) {
    const lane = laneAt(event);
    release(event);
    held = [...held, { id: event.pointerId, lane }];
    aimAt(lane);
  }

  /** @param {PointerEvent} event Pointer event. */
  function onpointerdown(event) {
    if (event.button !== 0) return;
    sawPointer = true;
    stage.setPointerCapture(event.pointerId);
    hold(event);
  }

  /** @param {PointerEvent} event Pointer event. */
  function onpointermove(event) {
    if (isHeld(event)) hold(event);
    else if (held.length === 0 && event.pointerType === 'mouse') aimAt(laneAt(event));
  }

  /** @param {PointerEvent} event Pointer event. */
  function onpointerup(event) {
    if (!isHeld(event)) return;
    release(event);
    const lane = laneAt(event);
    if (lane !== null) session.fire(lane);
    aimAt(held.at(-1)?.lane);
  }

  /** @param {PointerEvent} event Pointer that no longer reports to the board. */
  function release({ pointerId }) {
    held = held.filter(({ id }) => id !== pointerId);
  }

  /**
   * Handles keyboard and assistive-technology clicks; pointer shots are made on release.
   * @param {MouseEvent} event Click.
   * @param {number} lane Lane index.
   */
  function onLaneClick(event, lane) {
    const fromPointer = event.detail > 0 && sawPointer;
    sawPointer = false;
    if (!fromPointer) session.fire(lane);
  }
</script>

<div
  bind:this={stage}
  class="stage"
  role="group"
  aria-label="Bàn chơi 5 làn"
  aria-describedby="launcher-status"
  data-testid="board"
  data-busy={session.busy}
  data-phase={session.phase}
  {onpointerdown}
  {onpointermove}
  {onpointerup}
  onpointercancel={release}
  onlostpointercapture={release}
  oncontextmenu={(event) => event.preventDefault()}
>
  <div class="cells" aria-hidden="true">
    {#each CELLS as cell (`${cell.lane}-${cell.row}`)}
      <i style:--x={cell.lane} style:--y={cell.row}></i>
    {/each}
    {#each LANES as lane (lane)}
      <i
        class={['overflow', { open: lanes[lane].length >= ROWS && accepts[lane], shut: !accepts[lane] }]}
        style:--x={lane}
        style:--y={top(ROWS)}
      ></i>
    {/each}
    <b class={['beam', { idle: over || outside }]} style:--x={session.aim}></b>
    {#if session.shakenLane !== null}<b class="refused" style:--x={session.shakenLane}></b>{/if}
    <b class="rail" style:--y={top(LAUNCH_ROW)}></b>
  </div>

  {#if showGhost && accepts[session.aim]}
    <div
      class="ghost"
      aria-hidden="true"
      data-testid="ghost"
      data-lane={session.aim}
      data-row={lanes[session.aim].length}
      style:--x={session.aim}
      style:--y={top(lanes[session.aim].length)}
      style:--tone={tileLook(current.value).tile}
    ></div>
  {/if}

  <div class="tiles" aria-hidden="true">
    {#each session.tiles as tile (tile.id)}
      <div
        class={[
          'column',
          {
            shaken: laneOf(tile) === session.shakenLane,
            absorbed: tile.absorbed,
            retired: tile.retired,
            loaded: isLoaded(tile),
          },
        ]}
        data-testid={isLoaded(tile) ? 'current' : 'tile'}
        data-lane={laneOf(tile)}
        data-row={tile.row}
        data-value={tile.value}
        style:--x={laneOf(tile)}
      >
        <div class="block" style:--y={top(tile.row)}>
          <div class="fit">
            {#key tile.value}<TileFace value={tile.value} effect={tile.effect} />{/key}
          </div>
        </div>
      </div>
    {/each}
  </div>

  {#each session.gains as gain (gain.key)}
    <span
      class="gain"
      aria-hidden="true"
      style:--x={gain.lane}
      style:--y={top(gain.row)}
      onanimationend={() => session.removeGain(gain.key)}><em>+{tileText(gain.value)}</em></span
    >
  {/each}

  <div class="tray" style:--y={top(LAUNCH_ROW) + 1.06}>
    <span class="label" aria-hidden="true">Tiếp theo</span>
    <div class="next" aria-hidden="true" data-testid="next" data-value={next.value}>
      {#key next.id}<TileFace value={next.value} effect="load" />{/key}
    </div>
    <span class="combo-slot" aria-hidden="true">
      {#if session.combo > 1}
        {#key session.combo}<strong class="combo" data-testid="combo">Liên hoàn {session.combo}</strong>{/key}
      {:else if over && !session.busy}
        <strong class="combo" data-testid="over">Hết lượt</strong>
      {/if}
    </span>
  </div>
  <p id="launcher-status" class="sr-only">Khối hiện tại {current.value}, tiếp theo {next.value}</p>

  {#each LANES as lane (lane)}
    <button
      bind:this={laneButtons[lane]}
      type="button"
      class="lane"
      style:--x={lane}
      tabindex={lane === session.aim ? 0 : -1}
      aria-label={describe(lane)}
      onfocus={() => session.aimAt(lane)}
      onclick={(event) => onLaneClick(event, lane)}
    ></button>
  {/each}

  {#if session.celebrating}
    <div class="party" data-testid="celebration">
      {#each { length: 18 }, index (index)}
        <i
          aria-hidden="true"
          style:--turn="{index * 20}deg"
          style:--far={1.7 + (index % 3) * 0.6}
          style:background={tileLook(2 ** ((index % 9) + 1)).tile}
        ></i>
      {/each}
      <p><strong>2048!</strong> Chơi tiếp nào</p>
    </div>
  {/if}
</div>

<style>
  .stage {
    /* A custom property cannot be scaled from itself, so the smaller next block needs a second name. */
    --stage-cell: var(--cell);
    position: relative;
    box-sizing: content-box;
    width: calc(var(--lane) * 5);
    height: calc(var(--cell) * var(--stage-rows));
    border: var(--frame) solid var(--shutter);
    border-radius: 6px;
    background: var(--night);
    box-shadow:
      0 0 0 2px var(--shutter-edge),
      0 6px 0 2px rgb(80 45 0 / 0.28);
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    -webkit-tap-highlight-color: transparent;
    cursor: pointer;
  }

  /* Everything on the stage is laid out from its top left corner and moved with transforms. */
  .cells i,
  .beam,
  .refused,
  .ghost,
  .column,
  .block,
  .gain,
  .lane {
    position: absolute;
    top: 0;
    left: 0;
    width: var(--lane);
  }
  .cells i {
    height: var(--cell);
    transform: translate(calc(var(--x) * var(--lane)), calc(var(--y) * var(--cell)));
  }
  .cells i::before {
    content: '';
    position: absolute;
    inset: 4%;
    border-radius: calc(var(--cell) * 0.09);
    background: var(--night-cell);
  }
  .cells .overflow::before {
    background: none;
    border: 1.5px dashed var(--night-line);
  }
  .cells .open::before {
    border-color: var(--lime);
    background: rgb(166 214 63 / 0.16);
  }
  .cells .shut::after {
    content: '';
    position: absolute;
    inset: 32%;
    background:
      linear-gradient(45deg, transparent 41%, var(--refusal) 41% 59%, transparent 59%),
      linear-gradient(-45deg, transparent 41%, var(--refusal) 41% 59%, transparent 59%);
  }
  .beam,
  .refused {
    height: calc(var(--cell) * 9.24);
    background: rgb(255 226 150 / 0.13);
    transform: translateX(calc(var(--x) * var(--lane)));
    transition: transform 70ms ease-out;
  }
  .beam.idle {
    visibility: hidden;
  }
  .refused {
    background: rgb(228 80 60 / 0.4);
    transition: none;
  }
  .rail {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 3px;
    border-radius: 2px;
    background: var(--shutter);
    transform: translateY(calc((var(--y) + 1.02) * var(--cell)));
  }

  .ghost {
    height: var(--cell);
    transform: translate(calc(var(--x) * var(--lane)), calc(var(--y) * var(--cell)));
  }
  .ghost::before {
    content: '';
    position: absolute;
    inset: 7%;
    border: max(2px, calc(var(--cell) * 0.045)) dashed #fff3d6;
    border-radius: calc(var(--cell) * 0.09);
    background: color-mix(in srgb, var(--tone) 38%, transparent);
  }

  .column {
    transform: translateX(calc(var(--x) * var(--lane)));
    z-index: 1;
  }
  .block {
    height: var(--cell);
    transform: translateY(calc(var(--y) * var(--cell)));
  }
  .fit {
    position: absolute;
    inset: 4%;
  }
  .loaded {
    z-index: 2;
    transition: transform 70ms ease-out;
  }
  .stage[data-phase='flight'] .column:not(.loaded) .block {
    transition: transform 120ms cubic-bezier(0.3, 0.1, 0.6, 1);
  }
  .stage[data-phase='absorb'] .absorbed,
  .stage[data-phase='absorb'] .absorbed .block,
  .stage[data-phase='slide'] .column:not(.loaded) .block {
    transition: transform 70ms ease-in-out;
  }
  .absorbed {
    z-index: 0;
  }
  .absorbed .fit {
    transform: scale(0.8);
    transition: transform 70ms ease-in;
  }
  .retired .fit {
    opacity: 0;
    transform: scale(0.35) rotate(20deg);
    transition:
      transform 200ms ease-in,
      opacity 200ms ease-in;
  }
  .shaken {
    animation: shake 280ms ease-in-out;
  }
  @keyframes shake {
    20%, 60% { translate: -7% 0; }
    40%, 80% { translate: 7% 0; }
  }

  .gain {
    z-index: 4;
    display: grid;
    place-items: center;
    height: var(--cell);
    pointer-events: none;
    transform: translate(calc(var(--x) * var(--lane)), calc(var(--y) * var(--cell)));
    animation: linger 720ms linear both;
  }
  .gain em {
    padding: 0.1em 0.4em;
    border-radius: 99px;
    background: var(--night);
    color: #ffe08a;
    font-size: max(13px, calc(var(--cell) * 0.27));
    font-style: normal;
    font-weight: 800;
    line-height: 1.2;
    animation: rise 720ms ease-out both;
  }
  @keyframes linger {
    0%, 70% { opacity: 1; }
    100% { opacity: 0; }
  }
  @keyframes rise {
    from { transform: translateY(-10%) scale(0.8); }
    to { transform: translateY(-150%); }
  }

  .tray {
    position: absolute;
    top: 0;
    left: 0;
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    gap: calc(var(--cell) * 0.12);
    width: 100%;
    height: calc(var(--cell) * 0.66);
    transform: translateY(calc(var(--y) * var(--cell)));
  }
  .label {
    justify-self: end;
    color: #cfe3d4;
    font-size: max(11px, calc(var(--cell) * 0.23));
    font-weight: 600;
    white-space: nowrap;
  }
  .next {
    width: calc(var(--stage-cell) * 0.56);
    height: calc(var(--stage-cell) * 0.56);
    --cell: calc(var(--stage-cell) * 0.56);
  }
  /* Short wide screens: the next block moves to the left shutter, which leaves the height to the lanes. */
  @media (min-aspect-ratio: 1/1) and (min-width: 560px) and (min-height: 260px) and (max-height: 500px) {
    .tray {
      top: auto;
      right: calc(100% + var(--frame));
      bottom: calc(var(--cell) * 0.35);
      left: auto;
      grid-template: auto / minmax(5rem, auto) auto;
      justify-content: start;
      width: var(--panel);
      height: auto;
      padding-inline: clamp(14px, 4.4dvh, 30px);
      pointer-events: none;
      transform: none;
    }
    .label {
      justify-self: start;
    }
    .next {
      --cell: calc(var(--stage-cell) * 0.9);
      width: var(--cell);
      height: var(--cell);
    }
    /* There is no room beside the label, so a message takes its place. */
    .label,
    .combo-slot {
      grid-area: 1 / 1;
    }
    .tray:has(.combo) .label {
      visibility: hidden;
    }
  }
  .combo {
    display: inline-block;
    padding: 0.18em 0.5em;
    border-radius: 3px;
    background: var(--clay);
    color: #fff;
    font-size: max(11px, calc(var(--cell) * 0.23));
    font-weight: 800;
    white-space: nowrap;
    animation: stamp 200ms ease-out;
  }
  @keyframes stamp {
    from { transform: scale(1.6) rotate(-6deg); }
    to { transform: none; }
  }

  .lane {
    z-index: 5;
    height: 100%;
    border-radius: 4px;
    cursor: pointer;
    transform: translateX(calc(var(--x) * var(--lane)));
  }
  .lane:focus-visible {
    outline: none;
  }

  /* The ring stops at the rail, clear of the next block and its label. */
  .lane:focus-visible::after {
    position: absolute;
    inset: 0 0 auto;
    height: min(100%, calc(var(--cell) * 9.24));
    border-radius: inherit;
    outline: 3px solid #fff;
    outline-offset: -2px;
    content: '';
  }

  .party {
    position: absolute;
    inset: 0;
    z-index: 6;
    overflow: hidden;
    pointer-events: none;
  }
  .party p {
    position: absolute;
    top: calc(var(--cell) * 2.5);
    left: 0;
    width: 100%;
    padding: calc(var(--cell) * 0.12) 0;
    background: var(--clay);
    color: #fff;
    font-size: calc(var(--cell) * 0.3);
    font-weight: 600;
    text-align: center;
    animation: unroll 260ms ease-out;
  }
  .party strong {
    display: block;
    font-size: calc(var(--cell) * 0.75);
    font-weight: 900;
    line-height: 1;
  }
  .party i {
    position: absolute;
    top: calc(var(--cell) * 3.1);
    left: 50%;
    width: calc(var(--cell) * 0.2);
    height: calc(var(--cell) * 0.2);
    animation: burst 1600ms cubic-bezier(0.1, 0.7, 0.4, 1) both;
  }
  @keyframes unroll {
    from { transform: scaleX(0); }
  }
  @keyframes burst {
    from { transform: rotate(var(--turn)) translateY(0); }
    70% { transform: rotate(var(--turn)) translateY(calc(var(--far) * var(--cell) * -0.95)) rotate(200deg); }
    to { transform: rotate(var(--turn)) translateY(calc(var(--far) * var(--cell) * -1)) rotate(260deg) scale(0); }
  }

  @media (prefers-reduced-motion: reduce) {
    .stage *,
    .stage .column:not(.loaded) .block {
      transition: none !important;
    }
    .shaken,
    .combo,
    .party p,
    .gain em {
      animation: none;
    }
    .gain em { transform: translateY(-90%); }
    .party i { display: none; }
  }
</style>
