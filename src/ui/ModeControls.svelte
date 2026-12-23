<script>
  import { padPlace } from './board-geometry.js';
  import { keyName } from './board-text.js';

  /** @type {{ session: import('./mode-session.svelte.js').ModeSession }} */
  const { session } = $props();

  const directions = $derived(session.mode.directions ?? []);
  const around = $derived(directions.flatMap((direction) => (direction.angle === null ? [] : { ...direction, angle: direction.angle })));
  const others = $derived(directions.filter(({ angle }) => angle === null));
  /** Swipes and arrow keys give up to four directions well enough; their buttons only serve screen readers. */
  const showsAround = $derived(around.length > 4);
  const tools = $derived(session.view.tools ?? []);

  /** @param {string} dir Direction whose button was pressed. */
  function go(dir) {
    session.act({ type: 'dir', dir });
  }
</script>

{#if directions.length > 0}
  <div class="pads" role="group" aria-label="Hướng trượt" data-testid="pad">
    {#if around.length > 0}
      <div class={showsAround ? ['compass', { many: around.length > 8 }] : 'sr-only'}>
        {#each around as { id, label, angle, keys } (id)}
          {const { x, y } = $derived(padPlace(angle, around.length > 8))}
          <button
            type="button"
            class="way"
            tabindex={showsAround ? 0 : -1}
            style:--x={x}
            style:--y={y}
            aria-label={label}
            title="{label} ({keys.map(keyName).join(', ')})"
            onclick={() => go(id)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" style:rotate="{angle}deg"><path d="M4 12h15M13 5.5l6.5 6.5-6.5 6.5" /></svg>
          </button>
        {/each}
      </div>
    {/if}
    {#if others.length > 0}
      <div class="others">
        {#each others as { id, label, keys } (id)}
          <button type="button" class="way named" aria-label={label} onclick={() => go(id)}>
            {label}{#if keys.length > 0}<kbd aria-hidden="true">{keyName(keys[0])}</kbd>{/if}
          </button>
        {/each}
      </div>
    {/if}
  </div>
{/if}

{#if tools.length > 0}
  <div class="kit" role="group" aria-label="Công cụ">
    {#each tools as tool (tool.id)}
      <button
        type="button"
        class="way named"
        disabled={!tool.enabled}
        aria-pressed={tool.picks ? session.tool?.id === tool.id : undefined}
        aria-label={tool.count === undefined ? tool.label : `${tool.label}, còn ${tool.count} lượt`}
        title={tool.key ? `${tool.label} (${keyName(tool.key)})` : tool.label}
        onclick={() => session.use(tool)}
      >
        {tool.label}{#if tool.count !== undefined}<b aria-hidden="true">{tool.count}</b>{/if}
      </button>
    {/each}
  </div>
{/if}

<style>
  .pads {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 8px 14px;
  }
  .compass {
    --step: 46px;
    position: relative;
    flex: none;
    width: calc(2 * var(--step) + 44px);
    height: calc(2 * var(--step) + 44px);
  }
  .way {
    display: grid;
    place-items: center;
    min-width: 44px;
    min-height: 44px;
    border-radius: 6px;
    background: var(--shutter);
    color: #fff;
    cursor: pointer;
    touch-action: manipulation;
    user-select: none;
    -webkit-user-select: none;
  }
  .way:hover {
    background: var(--shutter-edge);
  }
  .way:active {
    translate: 0 1px;
  }
  .compass .way {
    position: absolute;
    top: calc((1 + var(--y)) * var(--step));
    left: calc((1 + var(--x)) * var(--step));
  }
  /* More than eight buttons stand in a circle and shrink with the room there is. */
  .pads:has(.many) {
    width: 100%;
  }
  .many {
    width: min(100%, 184px);
    height: auto;
    aspect-ratio: 1;
  }
  .many .way {
    top: calc((1 + var(--y)) * 40%);
    left: calc((1 + var(--x)) * 40%);
    width: 20%;
    min-width: 0;
    height: 20%;
    min-height: 0;
    border-radius: 50%;
  }
  svg {
    width: 24px;
    height: 24px;
    fill: none;
    stroke: currentcolor;
    stroke-width: 2.6;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .many svg {
    width: 62%;
    height: 62%;
  }
  /* Opposite directions stand below each other, and beside each other in the shutter. */
  .others {
    display: grid;
    grid-auto-flow: column;
    grid-template-rows: repeat(2, auto);
    gap: 6px;
  }
  .named {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    padding: 0.2rem 0.6rem;
    font-size: 0.85rem;
    font-weight: 700;
    line-height: 1.15;
  }
  .kit {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 6px;
  }
  .way:disabled {
    background: rgb(18 58 51 / 0.45);
    cursor: default;
  }
  .way[aria-pressed='true'] {
    background: var(--clay);
  }
  kbd {
    padding: 0 0.35em;
    border-radius: 3px;
    background: rgb(255 255 255 / 0.2);
    font: inherit;
    font-size: 0.85em;
  }
  b {
    min-width: 1.35em;
    padding: 0 0.3em;
    border-radius: 99px;
    background: #ffd45c;
    color: var(--text);
    text-align: center;
  }
  @media (pointer: coarse) {
    kbd {
      display: none;
    }
  }
  @media (min-aspect-ratio: 1/1) and (min-width: 560px) and (min-height: 260px) {
    .way {
      background: var(--paper);
      color: var(--text);
    }
    .way:hover {
      background: #ffe7a6;
    }
    .way:disabled {
      background: rgb(255 247 228 / 0.35);
    }
    .way[aria-pressed='true'] {
      background: #ffd45c;
    }
    kbd {
      background: rgb(18 58 51 / 0.14);
    }
    .others {
      flex: 1;
      grid-auto-flow: row;
      grid-template: none / repeat(2, minmax(0, 1fr));
    }
    .kit {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .kit > :only-child {
      grid-column: 1 / -1;
    }
    .named {
      padding-inline: 0.3rem;
      font-size: 0.8rem;
    }
  }
  @media (min-aspect-ratio: 1/1) and (min-width: 560px) and (min-height: 260px) and (max-width: 640px) {
    .named {
      gap: 0.2rem;
      padding-inline: 0.15rem;
      font-size: 0.72rem;
    }
  }
</style>
