<script>
  import { tick } from 'svelte';
  import Dialog from './Dialog.svelte';
  import { listModes, progressOf } from './mode-list.js';

  /** @type {{ open: boolean, onclose: () => void, current: string }} */
  const { open, onclose, current } = $props();

  /** @type {HTMLElement} */
  let content = $state();
  /** @type {HTMLInputElement | undefined} */
  let input = $state();
  let search = $state('');
  const sections = $derived(open ? listModes(search) : []);
  const found = $derived(
    new Set(sections.flatMap(({ entries }) => entries.map(({ id }) => id))).size,
  );

  $effect(() => {
    if (!open) search = '';
    // On a phone the keyboard would cover the list at once.
    else if (matchMedia('(pointer: fine)').matches) tick().then(() => input?.focus());
  });

  /** @param {string} id Section to show. */
  function jumpTo(id) {
    const heading = /** @type {HTMLElement} */ (content.querySelector(`[data-section="${id}"]`));
    heading.scrollIntoView({ block: 'start' });
    heading.focus({ preventScroll: true });
  }

  /**
   * Up and down go through the modes, also from the search box.
   * @param {KeyboardEvent} event Key.
   */
  function onkeydown(event) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const links = [...content.querySelectorAll('a')];
    const at = links.indexOf(/** @type {any} */ (document.activeElement));
    const next = links[at + (event.key === 'ArrowDown' ? 1 : -1)] ?? (event.key === 'ArrowUp' ? input : null);
    if (!next) return;
    event.preventDefault();
    next.focus();
  }

  /**
   * @param {MouseEvent} event Click on a mode.
   * @param {string} id Mode.
   */
  function onclick(event, id) {
    // The address does not change for the mode that is open already.
    if (id === current && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
      event.preventDefault();
      onclose();
    }
  }
</script>

<Dialog {open} {onclose} title="Chế độ chơi" wide closable>
  {#snippet head()}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="head" {onkeydown}>
      <input
        bind:this={input}
        bind:value={search}
        type="search"
        placeholder="Tìm chế độ, ví dụ: luc giac"
        aria-label="Tìm chế độ"
        autocomplete="off"
        spellcheck="false"
      />
      <nav aria-label="Các nhóm chế độ">
        {#each sections as { id, name } (id)}
          <button type="button" onclick={() => jumpTo(id)}>{name}</button>
        {/each}
      </nav>
      <p class="sr-only" aria-live="polite">{search ? `Tìm thấy ${found} chế độ` : ''}</p>
    </div>
  {/snippet}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div bind:this={content} {onkeydown}>
    {#each sections as section (section.id)}
      <h3 tabindex="-1" data-section={section.id}>
        {section.name}{#if section.entries.length > 1}<small>{section.entries.length}</small>{/if}
      </h3>
      <ul>
        {#each section.entries as { id, name, tagline, goal } (id)}
          {const { best, playing } = $derived(progressOf(id))}
          <li>
            <a href="#/{id}" aria-current={id === current ? 'page' : undefined} onclick={(event) => onclick(event, id)}>
              <strong>{name}</strong>
              {#if id === current}<em>Đang mở</em>{:else if playing}<em class="playing">Đang chơi dở</em>{/if}
              <span class="tagline">{tagline}</span>
              <span class="facts">
                <span>Mục tiêu: <b>{goal}</b></span>
                {#if best !== null}<span>Kỷ lục: <b>{best}</b></span>{/if}
              </span>
            </a>
          </li>
        {/each}
      </ul>
    {:else}
      {#if open}<p class="none">Không có chế độ nào khớp với “{search}”.</p>{/if}
    {/each}
  </div>
</Dialog>

<style>
  .head {
    padding: 0.35rem 1.25rem 0.6rem;
    border-bottom: 1px solid var(--paper-line);
  }
  input {
    width: 100%;
    min-height: 44px;
    padding: 0 0.8rem;
    border: 2px solid var(--shutter);
    border-radius: 6px;
    background: #fff;
    /* Smaller text makes phones zoom into the field. */
    font-size: 1rem;
  }
  nav {
    display: flex;
    gap: 6px;
    margin: 0.5rem -1.25rem 0;
    padding: 0 1.25rem 2px;
    overflow-x: auto;
    scrollbar-width: none;
  }
  nav button {
    flex: none;
    min-height: 36px;
    padding: 0 0.8rem;
    border-radius: 99px;
    background: rgb(29 101 82 / 0.14);
    font-size: 0.875rem;
    font-weight: 700;
    white-space: nowrap;
    cursor: pointer;
  }
  nav button:hover {
    background: rgb(29 101 82 / 0.26);
  }
  h3 {
    position: sticky;
    top: -0.5rem;
    z-index: 1;
    padding: 0.7rem 0 0.35rem;
    background: var(--paper);
    font-size: 1.05rem;
    font-weight: 800;
    outline-offset: -2px;
  }
  h3 small {
    margin-left: 0.4rem;
    font-weight: 600;
    opacity: 0.7;
  }
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 17rem), 1fr));
    gap: 8px;
    padding-bottom: 0.4rem;
  }
  a {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.1rem 0.6rem;
    height: 100%;
    padding: 0.55rem 0.75rem;
    border: 1px solid var(--paper-line);
    border-radius: 6px;
    background: #fffdf6;
    font-weight: 400;
    text-decoration: none;
    /* Clear of the section title that sticks to the top. */
    scroll-margin-top: 3rem;
  }
  a:hover {
    border-color: var(--shutter);
    background: #fff;
  }
  a[aria-current] {
    border-color: var(--shutter);
    box-shadow: inset 4px 0 0 var(--shutter);
  }
  em {
    padding: 0 0.5em;
    border-radius: 99px;
    background: rgb(29 101 82 / 0.16);
    font-size: 0.75rem;
    font-style: normal;
    font-weight: 700;
    line-height: 1.6;
  }
  .playing {
    background: #ffd45c;
  }
  .tagline {
    flex-basis: 100%;
    font-size: 0.875rem;
    line-height: 1.35;
  }
  .facts {
    display: flex;
    flex-basis: 100%;
    flex-wrap: wrap;
    align-self: flex-end;
    gap: 0 1rem;
    font-size: 0.8rem;
  }
  .none {
    padding: 1.5rem 0;
    text-align: center;
  }
  /* A mouse cannot drag the row sideways, and here is room for all of it. */
  @media (min-width: 560px) and (min-height: 501px) {
    nav {
      flex-wrap: wrap;
    }
  }
  @media (min-width: 560px) and (max-height: 500px) {
    .head {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }
    input {
      width: 14rem;
    }
    nav {
      flex: 1;
      min-width: 0;
      margin: 0 -1.25rem 0 0;
      padding-left: 0;
    }
  }
</style>
