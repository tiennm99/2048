<script>
  import { cellAt, cellTowards, cellsAlong, indexBy, swipeDirection } from './board-geometry.js';
  import { describeBoard, tileName } from './board-text.js';
  import { pickText } from './mode-session.svelte.js';
  import { SHAPES, shapePath } from './shapes.js';
  import TileFace from './TileFace.svelte';

  /** @typedef {import('../modes/contract.js').CellId} CellId */
  /** @typedef {import('../modes/contract.js').ViewCell} ViewCell */

  /**
   * @typedef {object} Press
   * @property {number} x Where it began, in pixels.
   * @property {number} y Where it began, in pixels.
   * @property {ViewCell | null} from Cell it began on.
   * @property {{ x: number, y: number }} at Where it was last, in tiles.
   * @property {boolean} done Whether it has acted already.
   * @property {boolean} drags Whether it draws a path or a pair.
   */

  /** @type {{ session: import('./mode-session.svelte.js').ModeSession }} */
  const { session } = $props();

  /** Length of a swipe, in pixels: long enough to tell its direction, short enough to feel instant. */
  const SWIPE = 26;
  /** @type {Record<string, [number, number]>} */
  const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

  /** @type {HTMLElement} */
  let area;
  /** @type {HTMLElement} */
  let board;
  /** @type {Record<CellId, HTMLButtonElement>} */
  const cellButtons = $state({});
  /** @type {HTMLButtonElement[]} */
  const columnButtons = $state([]);
  /**
   * Pointers held down, by id. A swipe acts once per press; a press on a cell acts on its release.
   * @type {Record<number, Press>}
   */
  const held = {};
  let sawPointer = false;
  /** Cell that takes the keyboard focus, when it is still there. */
  let current = $state('');
  /** @type {CellId | null} Cell with a visible focus ring. */
  let ring = $state(null);
  /** @type {CellId | null} Cell under the pointer. */
  let hovered = $state(null);

  const { input } = $derived(session.mode);
  const { view, choosing } = $derived(session);
  const cells = $derived(indexBy(view.cells, 'id'));
  const tiles = $derived(indexBy(view.tiles, 'cell'));
  const open = $derived(view.cells.filter(({ kind }) => kind !== 'blocked'));
  const focusId = $derived(open.some(({ id }) => id === current) ? current : open[0]?.id);
  const chosen = $derived(session.chosen.flatMap((id) => cells.get(id) ?? []));
  /** Cells that can be chosen next, and whether they would begin the choice. */
  const options = $derived(open.filter(({ id }) => session.options.includes(id)));
  const first = $derived(chosen.length === 0 && !session.tool);
  const drags = $derived(!session.tool && (input === 'path' || input === 'pair'));
  const target = $derived(input === 'place' && !session.tool && !session.game.over ? cells.get(hovered ?? ring ?? '') : undefined);
  const piece = $derived(target ? (view.pieces?.[0]?.tiles ?? []) : []);
  const fits = $derived(target !== undefined && session.canPlace(target.id));
  const pathEnd = $derived(session.promise && chosen.at(-1));
  const hint = $derived(
    session.tool ? `${session.tool.label}: ${pickText(session.tool.picks ?? 0, session.chosen.length)}` : view.note,
  );

  // Choosing cells for a tool starts and ends with the focus on the board.
  let wasChoosing = false;
  $effect(() => {
    if (choosing === wasChoosing) return;
    if (wasChoosing && document.activeElement === document.body) focus();
    wasChoosing = choosing;
  });

  /** Moves the keyboard focus to the board: to a cell or a column where these are chosen. */
  export function focus() {
    const element = choosing ? cellButtons[focusId] : input === 'columns' ? columnButtons[session.aim] : area;
    element?.focus({ preventScroll: true });
  }

  /**
   * @param {PointerEvent} event Pointer.
   * @returns {{ x: number, y: number }} Its place on the board, in tiles.
   */
  function pointAt({ clientX, clientY }) {
    const box = board.getBoundingClientRect();
    const unit = (box.width - 2 * board.clientLeft) / view.width;
    return { x: (clientX - box.left - board.clientLeft) / unit, y: (clientY - box.top - board.clientLeft) / unit };
  }

  /**
   * @param {PointerEvent} event Pointer.
   * @returns {number | null} Column under it, or null beside the board.
   */
  function columnAt(event) {
    const { x, y } = pointAt(event);
    if (x < -0.3 || x > view.width + 0.3 || y < -0.3 || y > view.height + 0.3) return null;
    const off = session.columns.map((column) => Math.abs(column.x - x));
    return off.indexOf(Math.min(...off));
  }

  /** @param {PointerEvent} event Pointer that is over the board, pressed or not. */
  function aim(event) {
    if (choosing) {
      const { x, y } = pointAt(event);
      hovered = cellAt(view.cells, x, y)?.id ?? null;
    } else if (input === 'columns') session.aimAt(columnAt(event) ?? session.aim);
  }

  /** @param {PointerEvent} event Pointer event. */
  function onpointerdown(event) {
    if (event.button !== 0) return;
    sawPointer = true;
    area.setPointerCapture(event.pointerId);
    aim(event);
    const at = pointAt(event);
    const { clientX: x, clientY: y } = event;
    const from = choosing ? cellAt(view.cells, at.x, at.y) : null;
    held[event.pointerId] = { x, y, at, from, done: false, drags: false };
  }

  /** @param {PointerEvent} event Pointer event. */
  function onpointermove(event) {
    const press = held[event.pointerId];
    if (!press) {
      if (Object.keys(held).length === 0 && event.pointerType === 'mouse') aim(event);
      return;
    }
    aim(event);
    if (choosing) {
      if (drags) drag(press, pointAt(event));
      return;
    }
    const [dx, dy] = [event.clientX - press.x, event.clientY - press.y];
    if (input !== 'dirs' || press.done || Math.hypot(dx, dy) < SWIPE) return;
    press.done = true;
    const direction = swipeDirection(session.mode.directions ?? [], dx, dy);
    if (direction) session.act({ type: 'dir', dir: direction.id });
  }

  /**
   * Follows a press that draws a path or a pair.
   * @param {Press} press The press.
   * @param {{ x: number, y: number }} to Where the pointer is now.
   */
  function drag(press, to) {
    if (!press.from || press.done || (!press.drags && Object.values(held).some((other) => other.drags))) return;
    for (const cell of cellsAlong(view.cells, press.at, to)) {
      if (cell === press.from && !press.drags) continue;
      if (!press.drags) session.startDrag(press.from.id);
      press.drags = true;
      session.dragInto(cell.id);
      if (input === 'pair') {
        press.done = true;
        break;
      }
    }
    press.at = to;
  }

  /** @param {PointerEvent} event Pointer event. */
  function onpointerup(event) {
    const press = held[event.pointerId];
    delete held[event.pointerId];
    if (!press) return;
    if (choosing && !press.done) {
      const { x, y } = pointAt(event);
      const cell = cellAt(view.cells, x, y);
      if (press.drags) {
        // Letting go beside the board gives the path up.
        if (cell) session.finishPath();
        else session.cancel();
      } else if (cell && (cell.id === press.from?.id || !drags)) choose(cell.id);
    } else if (input === 'columns' && !press.done) {
      const column = columnAt(event);
      if (column !== null) session.drop(column);
    } else if (!press.done) session.showResult();
    if (event.pointerType !== 'mouse') hovered = null;
  }

  /** @param {PointerEvent} event Pointer that no longer reports to the board. */
  function release({ pointerId }) {
    if (held[pointerId]?.drags) session.cancel();
    delete held[pointerId];
    hovered = null;
  }

  /** @param {CellId} cell Cell to choose. */
  function choose(cell) {
    current = cell;
    session.choose(cell);
  }

  /**
   * Handles clicks of the keyboard and of assistive technology; those of a pointer act on its release.
   * @param {MouseEvent} event Click.
   * @param {() => void} action What the button does.
   */
  function onclick(event, action) {
    const fromPointer = event.detail > 0 && sawPointer;
    sawPointer = false;
    if (!fromPointer) action();
  }

  /** @param {KeyboardEvent} event Key pressed anywhere on the page. */
  function onkeydown(event) {
    const pressed = event.target instanceof Element ? event.target : null;
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    if (pressed?.closest('dialog') || document.querySelector('dialog[open]')) return;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    const act = keyAction(key, pressed);
    if (!act) return;
    event.preventDefault();
    if (!event.repeat || key in ARROWS) act(event.repeat);
  }

  /**
   * Finds what a key does now.
   * @param {string} key Key, letters in lower case.
   * @param {Element | null} pressed Element with the focus.
   * @returns {((repeated: boolean) => void) | null} The action, or null when the key is not ours.
   */
  function keyAction(key, pressed) {
    const isPress = key === ' ' || key === 'Enter';
    // Space and Enter already press a focused control, the cells and columns included.
    if (isPress && pressed?.closest('button, a')) return null;
    if (key === 'Escape') return session.tool || chosen.length > 0 ? () => session.cancel() : null;
    const tool = view.tools?.find((one) => one.enabled && one.key === key);
    if (tool) return (repeated) => !repeated && session.use(tool);
    if (choosing) {
      if (isPress) return () => choose(focusId);
      return ARROWS[key] ? () => step(...ARROWS[key]) : null;
    }
    if (input === 'columns') {
      if (key === 'ArrowLeft' || key === 'ArrowRight') return () => session.aimAt(session.aim + ARROWS[key][0]);
      if (isPress || key === 'ArrowDown' || key === 'ArrowUp') return (repeated) => !repeated && session.drop(session.aim);
      return /^[1-9]$/.test(key) && Number(key) <= session.columns.length ? () => session.drop(Number(key) - 1) : null;
    }
    const direction = session.mode.directions?.find(({ keys }) => keys.includes(key));
    return direction ? (repeated) => !repeated && session.act({ type: 'dir', dir: direction.id }) : null;
  }

  /**
   * Moves the focus to a neighbouring cell. The first press only shows where it is.
   * @param {number} dx -1 left, 1 right, else 0.
   * @param {number} dy -1 up, 1 down, else 0.
   */
  function step(dx, dy) {
    if (ring !== null) current = cellTowards(open, /** @type {ViewCell} */ (cells.get(focusId)), dx, dy).id;
    cellButtons[focusId]?.focus({ preventScroll: true });
    ring = focusId;
  }

  // The focus follows the aim, so Enter always plays the column that is highlighted.
  $effect(() => {
    const next = columnButtons[session.aim];
    if (document.activeElement !== next && columnButtons.includes(/** @type {any} */ (document.activeElement))) next?.focus();
  });
</script>

<svelte:window {onkeydown} />

<!-- A swipe may start beside the board too. -->
<div
  bind:this={area}
  class="area"
  role={choosing || input === 'columns' ? 'group' : 'application'}
  aria-label="Bàn chơi {session.mode.name}"
  aria-describedby="board-text"
  tabindex="-1"
  data-testid="mode-board"
  data-busy={session.busy}
  {onpointerdown}
  {onpointermove}
  {onpointerup}
  onpointercancel={release}
  onlostpointercapture={release}
  onpointerleave={() => (hovered = null)}
  oncontextmenu={(event) => event.preventDefault()}
>
  <div
    bind:this={board}
    style:--cols={view.width}
    style:--rows={view.height}
    class={['board', { moving: session.moving, refused: session.refused, choosing, columns: input === 'columns' && !choosing }]}
    style:--move="{session.moveMs}ms"
  >
    <svg viewBox="0 0 {view.width} {view.height}" aria-hidden="true">
      {#each view.panels ?? [] as panel, index (index)}
        <rect class="panel" x={panel.x - 0.06} y={panel.y - 0.06} width={panel.width + 0.12} height={panel.height + 0.12} rx="0.14" />
      {/each}
      {#each view.cells as cell (cell.id)}
        <path
          class={['cell', cell.kind, { hovered: choosing && cell.id === hovered }]}
          data-cell={cell.id}
          d={shapePath(cell.shape, cell.x, cell.y, cell.size)}
        />
      {/each}
      {#each options as cell (cell.id)}
        {#if !tiles.has(cell.id) && cell !== target}
          <circle class={['option', 'dot', { first }]} data-option={cell.id} cx={cell.x} cy={cell.y} r={(cell.size ?? 1) * 0.065} />
        {/if}
      {/each}
      {#if input === 'columns' && !choosing}
        <rect
          class={['beam', { idle: session.game.over }]}
          x={session.columns[session.aim].x - 0.5}
          y="0"
          width="1"
          height={view.height}
          rx="0.09"
        />
      {/if}
    </svg>
    {#each view.panels ?? [] as panel, index (index)}
      {#if panel.label}
        <span class="label" aria-hidden="true" style:--x={panel.x + panel.width / 2} style:--y={panel.y}>{panel.label}</span>
      {/if}
    {/each}

    <div class="tiles" aria-hidden="true">
      {#each session.tiles as tile (tile.key)}
        {const box = $derived(SHAPES[tile.place.shape ?? 'square'])}
        {const size = $derived(tile.place.size ?? 1)}
        <div
          class={['tile', { gone: tile.gone }]}
          data-testid="mode-tile"
          data-cell={tile.cell}
          data-text={tile.hidden ? '' : tile.text}
          style:--x={tile.place.x + box.left * size}
          style:--y={tile.place.y + box.top * size}
          style:--wide={box.width}
          style:--high={box.height}
          style:--size={size}
        >
          {#key tile.beat}<TileFace {...tile} shape={tile.place.shape} />{/key}
        </div>
      {/each}
      {#if target}
        {#each piece as part, index (index)}
          {const box = $derived(SHAPES[target.shape ?? 'square'])}
          {const size = $derived(target.size ?? 1)}
          <div
            class={['tile', 'ghost', { bad: !fits }]}
            style:--x={target.x + (part.dx ?? 0) + box.left * size}
            style:--y={target.y + (part.dy ?? 0) + box.top * size}
            style:--wide={box.width}
            style:--high={box.height}
            style:--size={size}
          >
            <TileFace {...part} shape={target.shape} />
          </div>
        {/each}
      {/if}
    </div>

    <svg class="marks" viewBox="0 0 {view.width} {view.height}" aria-hidden="true">
      <!-- All the dark rims first, so that none cuts through a wall that meets it. -->
      {#each view.walls ?? [] as { x1, y1, x2, y2 }, index (index)}<line class="wall rim" {x1} {y1} {x2} {y2} />{/each}
      {#each view.walls ?? [] as { x1, y1, x2, y2 }, index (index)}
        <line class="wall" data-testid="mode-wall" {x1} {y1} {x2} {y2} />
      {/each}
      <!-- In the dark gap around a tile, where the ring shows next to any colour. -->
      {#each options as cell (cell.id)}
        {#if tiles.has(cell.id)}
          <path class={['option', { first }]} data-option={cell.id} d={shapePath(cell.shape, cell.x, cell.y, (cell.size ?? 1) * 1.05)} />
        {/if}
      {/each}
      {#each chosen as cell (cell.id)}
        <path class="chosen" d={shapePath(cell.shape, cell.x, cell.y, cell.size)} />
      {/each}
      {#if drags && chosen.length > 1}
        <polyline class={['path', { legal: session.promise?.legal }]} points={chosen.map(({ x, y }) => `${x},${y}`).join(' ')} />
      {/if}
      {#if ring !== null && cells.has(ring)}
        {const { shape, x, y, size } = $derived(/** @type {ViewCell} */ (cells.get(ring)))}
        <path class="focused" d={shapePath(shape, x, y, size)} />
      {/if}
    </svg>

    {#if session.promise && pathEnd}
      <span class={['promise', { legal: session.promise.legal }]} aria-hidden="true" style:--x={pathEnd.x} style:--y={pathEnd.y}>
        {#if !session.promise.legal}chưa gộp được{:else if session.promise.gained > 0}+{session.promise.gained}{:else}gộp{/if}
      </span>
    {/if}
    {#each session.gains as gain (gain.key)}
      <span
        class="gain"
        aria-hidden="true"
        style:--x={gain.place.x}
        style:--y={gain.place.y}
        onanimationend={() => session.removeGain(gain.key)}><em>{gain.text}</em></span
      >
    {/each}

    {#if choosing}
      {#each open as cell (cell.id)}
        {const box = $derived(SHAPES[cell.shape ?? 'square'])}
        <button
          bind:this={cellButtons[cell.id]}
          type="button"
          class="hit"
          style:--x={cell.x}
          style:--y={cell.y}
          style:--wide={box.width * (cell.size ?? 1)}
          style:--high={box.height * (cell.size ?? 1)}
          tabindex={cell.id === focusId ? 0 : -1}
          aria-label="{cell.label ?? ''}, {tileName(tiles.get(cell.id))}{session.options.includes(cell.id) ? ', chọn được' : ''}"
          aria-pressed={session.chosen.includes(cell.id)}
          onfocus={(event) => {
            current = cell.id;
            ring = event.currentTarget.matches(':focus-visible') ? cell.id : null;
          }}
          onblur={() => (ring = null)}
          onclick={(event) => onclick(event, () => choose(cell.id))}
        ></button>
      {/each}
    {:else if input === 'columns'}
      {#each session.columns as column, index (column.x)}
        {const names = $derived(column.cells.flatMap((cell) => (tiles.has(cell.id) ? tileName(tiles.get(cell.id)) : [])))}
        <button
          bind:this={columnButtons[index]}
          type="button"
          class="hit"
          style:--x={column.x}
          style:--y={view.height / 2}
          style:--wide="1"
          style:--high={view.height}
          tabindex={index === session.aim ? 0 : -1}
          aria-label="Cột {index + 1}, {names.length > 0 ? `từ trên xuống: ${names.join(', ')}` : 'trống'}"
          onfocus={() => session.aimAt(index)}
          onclick={(event) => onclick(event, () => session.drop(index))}
        ></button>
      {/each}
    {/if}

    {#if session.celebrating}
      <p class="ribbon" data-testid="mode-celebration"><strong>Đạt mục tiêu!</strong> Chơi tiếp nào</p>
    {/if}
  </div>
</div>
<p class={['note', { said: hint }]} data-testid="mode-note">
  {hint}
  {#if session.tool}<button type="button" class="link" onclick={() => session.cancel()}>Bỏ</button>{/if}
</p>
{#if !choosing}<p id="board-text" class="sr-only">{describeBoard(view)}</p>{/if}

<style>
  .area {
    display: grid;
    flex: 1;
    place-items: center;
    align-self: stretch;
    min-height: 0;
    container-type: size;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    -webkit-tap-highlight-color: transparent;
  }
  .area:focus {
    outline: none;
  }
  .board {
    /* The board takes the room it is given; very large tiles would only make the eyes travel. */
    --unit: min(
      var(--largest-unit),
      (100cqw - 2 * var(--frame) - 4px) / var(--cols),
      (100cqh - 2 * var(--frame) - 8px) / var(--rows)
    );
    position: relative;
    box-sizing: content-box;
    width: calc(var(--unit) * var(--cols));
    height: calc(var(--unit) * var(--rows));
    border: var(--frame) solid var(--shutter);
    border-radius: 6px;
    background: var(--night);
    box-shadow:
      0 0 0 2px var(--shutter-edge),
      0 6px 0 2px rgb(80 45 0 / 0.28);
  }
  .choosing,
  .columns {
    cursor: pointer;
  }
  .refused {
    animation: shake 280ms ease-in-out;
  }
  @keyframes shake {
    20%, 60% { translate: -5px 0; }
    40%, 80% { translate: 5px 0; }
  }

  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: visible;
  }
  .panel {
    fill: rgb(255 255 255 / 0.06);
    stroke: #6fae98;
    stroke-width: 0.03;
  }
  .cell {
    fill: var(--night-cell);
  }
  .cell.blocked {
    fill: #7d7a6c;
    stroke: #57554a;
    stroke-width: 0.03;
  }
  .cell.mark {
    fill: #3d6b2c;
  }
  .cell.danger {
    fill: #7a2a22;
  }
  .cell.hovered:not(.blocked) {
    stroke: var(--lime);
    stroke-width: 0.04;
  }
  .beam {
    fill: rgb(255 226 150 / 0.16);
    transition: x 70ms ease-out;
  }
  .beam.idle {
    visibility: hidden;
  }

  /* Everything on the board is laid out from its top left corner and moved with transforms. */
  .tile,
  .label,
  .promise,
  .gain,
  .hit {
    position: absolute;
    top: 0;
    left: 0;
  }
  .tile {
    --cell: calc(var(--unit) * var(--size));
    z-index: 1;
    width: calc(var(--cell) * var(--wide));
    height: calc(var(--cell) * var(--high));
    transform: translate(calc(var(--x) * var(--unit)), calc(var(--y) * var(--unit)));
  }
  .moving .tile {
    transition: transform var(--move) ease-in-out;
  }
  .gone {
    z-index: 0;
  }
  .ghost {
    z-index: 2;
    opacity: 0.72;
  }
  .ghost.bad {
    opacity: 0.4;
    filter: grayscale(1);
  }
  .label {
    transform: translate(calc(var(--x) * var(--unit)), calc(var(--y) * var(--unit))) translate(-50%, -112%);
    color: #cfe3d4;
    font-size: clamp(9px, calc(var(--unit) * 0.3), 16px);
    font-weight: 700;
    line-height: 1.1;
    white-space: nowrap;
  }

  .marks {
    z-index: 3;
    fill: none;
    pointer-events: none;
  }
  .wall {
    stroke: #ffe08a;
    stroke-width: 0.08;
    stroke-linecap: round;
  }
  .wall.rim {
    stroke: var(--night);
    stroke-width: 0.15;
  }
  .option {
    fill: none;
    stroke: #fff;
    stroke-width: 0.035;
    stroke-dasharray: 0.09 0.09;
    stroke-linecap: round;
  }
  /* At rest the marks only tell what is possible; after a choice they answer it. */
  .option.first {
    opacity: 0.6;
  }
  .option.dot {
    fill: #fff;
    stroke: none;
  }
  .chosen {
    stroke: #ffe08a;
    stroke-width: 0.07;
  }
  .path {
    stroke: #ffe08a;
    stroke-width: 0.14;
    stroke-dasharray: 0.16 0.2;
    stroke-linecap: round;
    stroke-linejoin: round;
    opacity: 0.7;
  }
  .path.legal {
    stroke: var(--lime);
    stroke-dasharray: none;
  }
  .focused {
    stroke: #fff;
    stroke-width: 0.06;
  }
  .promise,
  .gain {
    z-index: 4;
    display: grid;
    place-items: center;
    pointer-events: none;
    transform: translate(calc(var(--x) * var(--unit)), calc(var(--y) * var(--unit))) translate(-50%, -50%);
  }
  .promise,
  .gain em {
    padding: 0.1em 0.45em;
    border-radius: 99px;
    background: var(--night);
    color: #ffe08a;
    font-size: clamp(13px, calc(var(--unit) * 0.27), 26px);
    font-style: normal;
    font-weight: 800;
    line-height: 1.25;
    white-space: nowrap;
  }
  .promise {
    /* Above the finger, not under it. */
    margin-top: calc(var(--unit) * -0.95);
    box-shadow: 0 0 0 2px #ffe08a;
  }
  .promise.legal {
    color: var(--lime);
    box-shadow: 0 0 0 2px var(--lime);
  }
  .gain {
    animation: linger 720ms linear both;
  }
  .gain em {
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

  .hit {
    z-index: 5;
    width: calc(var(--wide) * var(--unit));
    height: calc(var(--high) * var(--unit));
    border-radius: 4px;
    cursor: pointer;
    transform: translate(calc(var(--x) * var(--unit)), calc(var(--y) * var(--unit))) translate(-50%, -50%);
  }
  .choosing .hit:focus-visible {
    outline: none;
  }
  .columns .hit:focus-visible {
    outline: 3px solid #fff;
    outline-offset: -2px;
  }

  /* Lies over the upper edge, clear of most of the first row. */
  .ribbon {
    position: absolute;
    top: 0;
    left: 0;
    z-index: 6;
    width: 100%;
    padding: 0.3rem 0;
    background: var(--clay);
    color: #fff;
    font-size: 0.95rem;
    font-weight: 600;
    line-height: 1.2;
    text-align: center;
    pointer-events: none;
    translate: 0 -70%;
    animation: unroll 260ms ease-out;
  }
  .ribbon strong {
    font-size: 1.1rem;
    font-weight: 900;
  }
  @keyframes unroll {
    from { transform: scaleX(0); }
  }

  .note {
    min-height: var(--note-h);
    font-size: 0.9rem;
    font-weight: 600;
    line-height: var(--note-h);
    text-align: center;
  }
  .link {
    padding: 0 0.5rem;
    font-weight: 800;
    text-decoration: underline;
    text-underline-offset: 2px;
    cursor: pointer;
  }

  /* Wide screens: the window is as wide as the board and as tall as the shutters beside it. */
  @media (min-aspect-ratio: 1/1) and (min-width: 560px) and (min-height: 260px) {
    .area {
      container-type: normal;
      border: var(--frame) solid var(--shutter);
      border-radius: 6px;
      background: var(--night);
      box-shadow:
        0 0 0 2px var(--shutter-edge),
        0 6px 0 2px rgb(80 45 0 / 0.28);
    }
    .board {
      border: 0;
      background: none;
      box-shadow: none;
      --unit: min(
        var(--largest-unit),
        (100dvw - var(--pad-left) - var(--pad-right) - 2 * var(--panel) - 2 * var(--frame) - 4px) / var(--cols),
        (100dvh - var(--pad-top) - var(--pad-bottom) - 2 * var(--frame) - 2 * var(--note-h) - 8px) / var(--rows)
      );
    }
    .note {
      display: none;
      position: absolute;
      top: calc(100% + 6px);
      left: 50%;
      /* A window can be narrower than its note, and there is room for one line only. */
      width: max-content;
      max-width: calc(100dvw - 16px);
      translate: -50% 0;
    }
    .said {
      display: block;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .refused,
    .ribbon,
    .gain em {
      animation: none;
    }
    .gain em { transform: translateY(-90%); }
    .moving .tile,
    .beam {
      transition: none;
    }
  }
</style>
