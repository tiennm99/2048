<script>
  /**
   * The page around a board: title, scores, tools and footer. On a short phone a compact page leaves the
   * title out for the sake of a tall board.
   * @type {{
   *   kind: 'shooter' | 'generic',
   *   compact: boolean,
   *   title: import('svelte').Snippet,
   *   scoreName?: string,
   *   score: string,
   *   best: string,
   *   sound: boolean,
   *   onmodes: () => void,
   *   onnew: () => void,
   *   onhelp: () => void,
   *   onsound: () => void,
   *   hint: import('svelte').Snippet,
   *   info?: import('svelte').Snippet,
   *   controls?: import('svelte').Snippet,
   *   children: import('svelte').Snippet,
   * }}
   */
  const { kind, compact, title, scoreName = 'Điểm', score, best, sound, onmodes, onnew, onhelp, onsound, hint, info, controls, children } = $props();

  const longScores = $derived(Math.max(score.length, best.length) >= 9);

  /** @param {MouseEvent & { currentTarget: HTMLElement }} event Click on the sound button. */
  function toggleSound(event) {
    onsound();
    if (event.detail > 0) event.currentTarget.blur();
  }
</script>

<main class={['app', kind, { compact }]}>
  <section class="shutter left">
    <h1>{@render title()}</h1>
    <dl class={['scores', { long: longScores }]}>
      <div>
        <dt>{scoreName}</dt>
        <dd data-testid="score" style:--chars={score.length}><span>{score}</span></dd>
      </div>
      <div>
        <dt>Kỷ lục</dt>
        <dd data-testid="best" style:--chars={best.length}><span>{best}</span></dd>
      </div>
    </dl>
    {@render info?.()}
  </section>

  <div class="window">{@render children()}</div>

  <section class="shutter right">
    <button type="button" class="btn modes" onclick={onmodes} aria-haspopup="dialog">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" /></svg>
      Chế độ
    </button>
    <div class="tools">
      <button type="button" class="btn tool" onclick={onnew} aria-label="Ván mới" title="Ván mới">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 12a7.5 7.5 0 1 1-2.4-5.5M19.5 3v4.5H15" /></svg>
        <span>Ván mới</span>
      </button>
      <button type="button" class="btn tool" onclick={onhelp} aria-label="Cách chơi" title="Cách chơi">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 8.7a4 4 0 1 1 5.9 3.5c-1.3.7-1.9 1.4-1.9 2.8M12 19v.2" /></svg>
        <span>Cách chơi</span>
      </button>
      <button
        type="button"
        class="btn tool"
        onclick={toggleSound}
        aria-label="Âm thanh"
        aria-pressed={sound}
        title={sound ? 'Tắt âm thanh' : 'Bật âm thanh'}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" />
          <path d={sound ? 'M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11' : 'M16 9.5l5 5M21 9.5l-5 5'} />
        </svg>
        <span>Âm thanh<i>: {sound ? 'bật' : 'tắt'}</i></span>
      </button>
    </div>
    {#if controls}<div class="controls">{@render controls()}</div>{/if}
    <p class="hint">{@render hint()}</p>
    <footer>Made by <a href="https://miti99.com">miti99</a> with ❤️</footer>
  </section>
</main>
