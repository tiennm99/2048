<script>
  import { CONTROLS, keyName, pointerText } from './board-text.js';
  import Dialog from './Dialog.svelte';

  /**
   * @type {{
   *   open: boolean,
   *   onclose: () => void,
   *   mode: import('../modes/contract.js').Mode,
   *   tools: import('../modes/contract.js').ViewTool[],
   * }}
   */
  const { open, onclose, mode, tools } = $props();

  const boardKeys = $derived(CONTROLS[mode.input].keys);
  const toolKeys = $derived(tools.flatMap(({ label, key }) => (key ? { label, key } : [])));
</script>

<Dialog {open} {onclose} title={mode.name}>
  <p class="goal"><strong>Mục tiêu:</strong> {mode.goal}</p>
  <div class="rules">
    {#each mode.rules as rule, index (index)}<p>{rule}</p>{/each}
  </div>
  <h3>Điều khiển</h3>
  <p>{pointerText(mode)}</p>
  <ul>
    {#each mode.directions ?? [] as { id, label, keys } (id)}
      <li>{#each keys as key (key)}<kbd>{keyName(key)}</kbd>{/each} {label}</li>
    {/each}
    {#each boardKeys as { keys, text } (text)}
      <li>{#each keys as key (key)}<kbd>{key}</kbd>{/each} {text}</li>
    {/each}
    {#each toolKeys as { label, key } (key)}
      <li><kbd>{keyName(key)}</kbd> {label}</li>
    {/each}
  </ul>
  {#snippet actions()}
    <!-- svelte-ignore a11y_autofocus -->
    <button type="button" class="btn primary" autofocus onclick={onclose}>Vào chơi</button>
  {/snippet}
</Dialog>

<style>
  .rules {
    display: grid;
    gap: 0.5rem;
    margin: 0.5rem 0 0.75rem;
    padding-block: 0.6rem;
    border-block: 1px solid var(--paper-line);
  }
  p {
    font-size: 0.95rem;
    line-height: 1.4;
  }
  h3 {
    font-size: 1rem;
    font-weight: 800;
  }
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(9.5rem, 1fr));
    gap: 0.25rem 0.75rem;
    margin-top: 0.4rem;
    font-size: 0.875rem;
  }
  kbd {
    display: inline-block;
    min-width: 1.5em;
    margin-right: 3px;
    padding: 0 0.35em;
    border: 1px solid currentcolor;
    border-radius: 4px;
    font: inherit;
    font-size: 0.8em;
    text-align: center;
  }
  @media (pointer: coarse) {
    ul {
      display: none;
    }
  }
</style>
