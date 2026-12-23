<script>
  import { SHAPES } from './shapes.js';
  import TileFace from './TileFace.svelte';

  /**
   * `turns` keeps room for pieces that can stand upright, so that the board does not jump.
   * @type {{ view: import('../modes/contract.js').View, turns: boolean }}
   */
  const { view, turns } = $props();

  const pieces = $derived(view.pieces ?? []);
  const stats = $derived(view.stats ?? []);
  const shape = $derived(view.cells[0]?.shape);
  const box = $derived(SHAPES[shape ?? 'square']);

  /**
   * Finds the room a piece takes.
   * @param {{ dx?: number, dy?: number }[]} parts Its parts.
   * @returns {{ left: number, top: number, width: number, height: number }} Box in tiles.
   */
  function boxOf(parts) {
    const [xs, ys] = [parts.map(({ dx = 0 }) => dx), parts.map(({ dy = 0 }) => dy)];
    const [left, top] = [Math.min(...xs), Math.min(...ys)];
    return { left, top, width: Math.max(...xs) - left + box.width, height: Math.max(...ys) - top + box.height };
  }
</script>

{#if pieces.length > 0 || stats.length > 0}
  <div class={['info', { turns }]}>
    {#each pieces as piece, index (index)}
      {const { left, top, width, height } = $derived(boxOf(piece.tiles))}
      <div class={['piece', { now: index === 0, linked: piece.tiles.length > 1 }]}>
        <span>{piece.label}</span>
        <div
          class="parts"
          role="img"
          aria-label={piece.tiles.map(({ text }) => text).join(', ') || 'trống'}
          style:--wide={piece.tiles.length > 0 ? width : 1}
          style:--high={piece.tiles.length > 0 ? height : 1}
        >
          {#each piece.tiles as part, at (at)}
            <div
              style:--x={(part.dx ?? 0) - left}
              style:--y={(part.dy ?? 0) - top}
              style:width="calc(var(--cell) * {box.width})"
              style:height="calc(var(--cell) * {box.height})"
            >
              <TileFace {...part} {shape} />
            </div>
          {/each}
        </div>
      </div>
    {/each}
    {#if stats.length > 0}
      <dl>
        {#each stats as { label, value } (label)}
          <div><dt>{label}</dt><dd>{value}</dd></div>
        {/each}
      </dl>
    {/if}
  </div>
{/if}

<style>
  .info {
    display: flex;
    grid-area: info;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 6px 16px;
  }
  .piece {
    --cell: 30px;
    display: flex;
    align-items: center;
    gap: 0.4rem;
    font-size: 0.8rem;
    font-weight: 600;
  }
  .now {
    --cell: 42px;
  }
  .now.linked {
    --cell: 30px;
  }
  .turns {
    min-height: 60px;
  }
  .parts {
    position: relative;
    width: calc(var(--cell) * var(--wide));
    height: calc(var(--cell) * var(--high));
  }
  .parts > div {
    position: absolute;
    top: calc(var(--y) * var(--cell));
    left: calc(var(--x) * var(--cell));
  }
  dl {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 2px 14px;
    font-size: 0.875rem;
  }
  dl > div {
    display: flex;
    gap: 0.35rem;
  }
  dd {
    font-weight: 800;
    font-variant-numeric: tabular-nums;
  }
  @media (max-width: 380px) {
    .info {
      column-gap: 10px;
    }
    .piece,
    dl {
      font-size: 0.75rem;
    }
    .piece {
      --cell: 24px;
    }
    .now:not(.linked) {
      --cell: 34px;
    }
  }
  @media (min-aspect-ratio: 1/1) and (min-width: 560px) and (min-height: 260px) {
    .info {
      flex-direction: column;
      align-items: stretch;
      gap: clamp(4px, 1.6dvh, 12px);
    }
    .piece {
      justify-content: space-between;
    }
    dl {
      display: grid;
      justify-content: stretch;
      gap: 2px;
    }
    dl > div {
      justify-content: space-between;
    }
    dd {
      text-align: right;
    }
  }
</style>
