<script>
  /**
   * @type {{
   *   open: boolean,
   *   title: string,
   *   onclose: () => void,
   *   guarded?: boolean,
   *   wide?: boolean,
   *   closable?: boolean,
   *   head?: import('svelte').Snippet,
   *   children: import('svelte').Snippet,
   *   actions?: import('svelte').Snippet,
   * }}
   */
  const { open, title, onclose, guarded = false, wide = false, closable = false, head, children, actions } = $props();
  const titleId = $props.id();

  /** How long a guarded dialog ignores presses that were meant for the page under it. */
  const GUARD_MS = 500;

  /** @type {HTMLDialogElement} */
  let dialog;
  let ready = $state(false);

  $effect(() => {
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  });

  $effect(() => {
    if (!open) return;
    if (!guarded) {
      ready = true;
      return;
    }
    const timer = setTimeout(() => (ready = true), GUARD_MS);
    return () => {
      clearTimeout(timer);
      ready = false;
    };
  });

  // Nothing inert can take the focus when a guarded dialog opens, so its main button gets it here.
  $effect(() => {
    if (guarded && ready) /** @type {HTMLElement | null} */ (dialog.querySelector('[autofocus]'))?.focus();
  });

  /** @param {KeyboardEvent} event Key; one held since before the dialog opened presses nothing in it. */
  function onkeydown(event) {
    const onButton = event.target instanceof Element && event.target.closest('button');
    if (event.repeat && onButton && (event.key === 'Enter' || event.key === ' ')) event.preventDefault();
  }

  /** @param {MouseEvent} event Click; the dialog itself is only hit on its backdrop. Escape does the same. */
  function onclick(event) {
    if (event.target === dialog && ready) dialog.close();
  }
</script>

<dialog bind:this={dialog} class={{ wide }} aria-labelledby={titleId} {onclose} {onclick} {onkeydown}>
  <div class="sheet">
    <h2 id={titleId}>{title}</h2>
    {#if closable}
      <button type="button" class="close" aria-label="Đóng" onclick={() => dialog.close()}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
    {/if}
    {@render head?.()}
    <div class="body">{@render children()}</div>
    {#if actions}<div class="actions" inert={guarded && !ready}>{@render actions()}</div>{/if}
  </div>
</dialog>

<style>
  dialog {
    width: min(26rem, calc(100vw - 1.5rem));
    max-height: calc(100dvh - 1.5rem);
    margin: auto;
    overflow: hidden;
    border: 0;
    border-radius: 8px;
    background: var(--paper);
    color: var(--text);
    box-shadow:
      0 0 0 5px var(--shutter),
      0 0 0 7px var(--shutter-edge);
  }
  dialog:focus {
    outline: none;
  }
  dialog::backdrop {
    background: rgb(9 32 28 / 0.62);
  }
  /* A wide dialog keeps its size while its content changes. */
  .wide {
    width: min(62rem, calc(100vw - 1.5rem));
    height: calc(100dvh - 1.5rem);
    max-height: 54rem;
  }
  .wide .body {
    flex: 1;
  }
  .close {
    position: absolute;
    top: 0.5rem;
    right: 0.6rem;
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border-radius: 6px;
    cursor: pointer;
  }
  .close:hover {
    background: rgb(29 101 82 / 0.14);
  }
  .close svg {
    width: 24px;
    height: 24px;
    fill: none;
    stroke: currentcolor;
    stroke-width: 2.4;
    stroke-linecap: round;
  }
  .sheet {
    position: relative;
    display: flex;
    flex-direction: column;
    max-height: inherit;
  }
  .wide .sheet {
    height: 100%;
  }
  h2 {
    padding: 1rem 1.25rem 0.25rem;
    font-size: 1.4rem;
    font-weight: 800;
    line-height: 1.2;
  }
  .body {
    min-height: 0;
    padding: 0.5rem 1.25rem;
    overflow-y: auto;
    overscroll-behavior: contain;
    /* The shadow stays at the bottom edge; the paper scrolls over it once the end is reached. */
    background:
      linear-gradient(transparent, var(--paper) 70%) 0 calc(100% + 1px) / 100% 36px no-repeat local,
      linear-gradient(transparent, rgb(18 58 51 / 0.28)) bottom / 100% 14px no-repeat scroll;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.6rem;
    padding: 0.75rem 1.25rem 1.1rem;
  }
  .actions[inert] {
    opacity: 0.55;
  }
  .actions > :global(*) {
    flex: 1 1 auto;
  }
  @media (min-width: 560px) and (max-height: 500px) {
    dialog:not(.wide) {
      width: min(40rem, calc(100vw - 1.5rem));
    }
  }
  @media (max-height: 620px) {
    h2 {
      padding-top: 0.7rem;
    }
    .body {
      padding-block: 0.3rem;
    }
    .actions {
      padding-block: 0.4rem 0.8rem;
    }
  }
</style>
