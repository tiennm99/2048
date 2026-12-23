<script>
  import Dialog from './Dialog.svelte';
  import TileFace from './TileFace.svelte';

  /** @type {{ open: boolean, onclose: () => void }} */
  const { open, onclose } = $props();

  /** Cells are [column, row, value]; the shot block always lands in the middle of the lower row. */
  const EXAMPLES = [
    { name: '×2', text: 'Trúng 1 khối cùng số', around: [[1, 0, 4]], shot: 4, result: 8 },
    { name: '×4', text: 'Trúng 2 khối cùng số', around: [[0, 1, 2], [2, 1, 2]], shot: 2, result: 8 },
    { name: '×8', text: 'Trúng 3 khối cùng số', around: [[1, 0, 4], [0, 1, 4], [2, 1, 4]], shot: 4, result: 32 },
  ];
</script>

<Dialog {open} {onclose} title="Cách chơi">
  <p class="intro">
    Chạm một làn để bắn, hoặc giữ và kéo để ngắm rồi thả. Khối cùng số nằm sát nhau sẽ gộp lại, trừ khi nằm chéo.
  </p>
  <ul>
    {#each EXAMPLES as { name, text, around, shot, result } (name)}
      <li>
        <div class="mini" aria-hidden="true">
          {#each around as [column, row, value] (`${column}-${row}`)}
            <div style:grid-area="{row + 1} / {column + 1}"><TileFace {value} /></div>
          {/each}
          <div class="shot" style:grid-area="2 / 2"><TileFace value={shot} /></div>
        </div>
        <span class="arrow" aria-hidden="true">→</span>
        <div class="one" aria-hidden="true"><TileFace value={result} /></div>
        <p><strong>{name}</strong>{text}</p>
      </li>
    {/each}
    <li class="full">
      <div class="lanes" aria-hidden="true">
        {#each [{ shot: 2, mark: '✓' }, { shot: 8, mark: '✕' }] as { shot, mark } (shot)}
          <div class="mini single">
            <div><TileFace value={2} /></div>
            <div class="shot"><TileFace value={shot} /></div>
          </div>
          <span class={['mark', { no: mark === '✕' }]}>{mark}</span>
        {/each}
      </div>
      <p>
        <strong>Làn đầy</strong>Làn đủ 7 khối chỉ nhận khối cùng số với khối dưới cùng. Khi không làn nào nhận được khối đang
        bắn thì hết ván.
      </p>
    </li>
  </ul>
  <div class="more">
    <p><strong>Liên hoàn:</strong> gộp xong các khối trượt lên, lại chạm khối cùng số thì gộp tiếp.</p>
    <p><strong>Khối nhỏ:</strong> tạo được 2048 thì mọi khối 2 rời bàn, 4096 thì đến khối 4, cứ thế tiếp.</p>
  </div>
  <p class="keys">Bàn phím: <kbd>←</kbd> <kbd>→</kbd> chọn làn, <kbd>Space</kbd> bắn, <kbd>1</kbd>–<kbd>5</kbd> bắn thẳng vào làn.</p>
  {#snippet actions()}
    <!-- svelte-ignore a11y_autofocus -->
    <button type="button" class="btn primary" autofocus onclick={onclose}>Vào chơi</button>
  {/snippet}
</Dialog>

<style>
  .intro {
    font-size: 0.95rem;
    line-height: 1.4;
  }
  ul {
    margin: 0.75rem 0;
    border-block: 1px solid var(--paper-line);
  }
  li {
    --cell: 30px;
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.55rem 0;
  }
  li + li {
    border-top: 1px solid var(--paper-line);
  }
  .mini {
    display: grid;
    flex: none;
    grid-template: repeat(2, var(--cell)) / repeat(3, var(--cell));
    gap: 2px;
    padding: 3px;
    border-radius: 5px;
    background: var(--night);
  }
  .shot {
    outline: 2px solid #fff;
    outline-offset: -1px;
    border-radius: 4px;
  }
  .one {
    flex: none;
    width: var(--cell);
    height: var(--cell);
  }
  .arrow {
    font-weight: 800;
  }
  li p {
    font-size: 0.875rem;
    line-height: 1.35;
    text-wrap: balance;
  }
  li strong {
    display: block;
    font-size: 1rem;
  }
  .lanes {
    display: flex;
    flex: none;
    align-items: center;
    gap: 5px;
  }
  .single {
    grid-template-columns: var(--cell);
  }
  .mark {
    width: 1em;
    color: var(--shutter);
    font-weight: 900;
  }
  .no {
    color: var(--clay);
  }
  .more,
  .keys {
    font-size: 0.875rem;
    line-height: 1.35;
  }
  .more {
    display: grid;
    gap: 0.25rem;
    margin-bottom: 0.5rem;
  }
  kbd {
    display: inline-block;
    min-width: 1.5em;
    padding: 0 0.35em;
    border: 1px solid currentcolor;
    border-radius: 4px;
    font: inherit;
    font-size: 0.8em;
    text-align: center;
  }
  @media (max-width: 380px), (max-height: 620px) {
    li { --cell: 24px; padding: 0.35rem 0; }
  }
  @media (max-width: 380px) {
    li { --cell: 21px; padding: 0.25rem 0; }
    .intro { font-size: 0.875rem; }
    /* The examples stand side by side, each over its result; only the factor of the text has room. */
    ul {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      column-gap: 0.4rem;
      margin-block: 0.4rem;
    }
    li:not(.full) {
      display: grid;
      grid-template-columns: auto auto 1fr;
      gap: 0.2rem 0.3rem;
      border-top: 0;
    }
    li:not(.full) .mini { grid-column: 1 / -1; justify-self: start; }
    li:not(.full) p { font-size: 0; }
    .full {
      grid-column: 1 / -1;
      border-top: 1px solid var(--paper-line);
    }
    .more { margin-bottom: 0; font-size: 0.8125rem; }
    /* The long text runs under its picture, which takes fewer lines than a narrow column. */
    .full { display: flow-root; }
    .full .lanes { float: left; margin-right: 0.6rem; }
  }
  @media (min-width: 560px) and (max-height: 500px) {
    ul {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      column-gap: 0.75rem;
      margin-block: 0.3rem;
    }
    .more {
      gap: 0;
      margin-bottom: 0;
      font-size: 0.8125rem;
    }
    li + li {
      border-top: 0;
    }
    li:not(.full) {
      flex-wrap: wrap;
      row-gap: 0.15rem;
    }
    li:not(.full) p {
      flex-basis: 100%;
      font-size: 0.8rem;
    }
    li:not(.full) strong {
      display: inline;
      margin-right: 0.35em;
      font-size: inherit;
    }
    .full {
      grid-column: 1 / -1;
      border-top: 1px solid var(--paper-line);
    }
  }
  @media (pointer: coarse) {
    .keys { display: none; }
  }
</style>
