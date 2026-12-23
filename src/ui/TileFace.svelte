<script>
  import { tileLook, tileText } from './tile-colors.js';

  /** @type {{ value: number, effect?: 'none' | 'load' | 'pop' }} */
  const { value, effect = 'none' } = $props();
  const look = $derived(tileLook(value));
  const text = $derived(tileText(value));
</script>

<!-- Fills its parent, which may be wider than tall; the number scales with the inherited --cell size. -->
<div class={['face', effect]} style:background={look.tile} style:color={look.ink}>
  <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" fill={look.motif}>
    {#each [0, 90, 180, 270] as angle (angle)}
      <path d={look.path} transform="rotate({angle} 50 50)" />
    {/each}
  </svg>
  <span class="n{text.length}">{text}</span>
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
  }
  .n1 { font-size: calc(var(--cell) * 0.56); }
  .n2 { font-size: calc(var(--cell) * 0.5); }
  .n3 { font-size: calc(var(--cell) * 0.4); }
  .n4 { font-size: calc(var(--cell) * 0.32); }

  .pop { animation: pop 170ms ease-out; }
  .load { animation: load 160ms ease-out; }
  @keyframes pop {
    0% { transform: scale(0.9); }
    45% { transform: scale(1.17); }
    100% { transform: scale(1); }
  }
  @keyframes load {
    from { transform: translateY(35%) scale(0.5); }
    to { transform: none; }
  }
  @media (prefers-reduced-motion: reduce) {
    .face { animation: none; }
  }
</style>
