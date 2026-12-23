<script>
  import { COLS, maxValue } from './game/engine.js';
  import Board from './ui/Board.svelte';
  import Dialog from './ui/Dialog.svelte';
  import { GameSession } from './ui/game-session.svelte.js';
  import HelpDialog from './ui/HelpDialog.svelte';
  import TileFace from './ui/TileFace.svelte';

  const session = new GameSession();
  const format = new Intl.NumberFormat('vi-VN').format;

  /** @type {Board} */
  let board;
  /** @type {'help' | 'confirm' | null} */
  let asking = $state(session.settings.seenHelp ? null : 'help');
  const largest = $derived(maxValue(session.game.lanes));
  const longScores = $derived(Math.max(format(session.score).length, format(session.best).length) >= 9);
  const isRecord = $derived(session.game.score > 0 && session.game.score >= session.best);

  /** @param {'help' | 'confirm'} dialog Dialog to open. */
  function ask(dialog) {
    session.dropQueued();
    asking = dialog;
  }

  function closeAsking() {
    if (asking === 'help') session.markHelpSeen();
    asking = null;
    // Back on the board, Space shoots instead of pressing the button that opened the dialog.
    board.focusLane();
  }

  function closeResult() {
    session.finished = false;
    board.focusLane();
  }

  function restart() {
    session.restart();
    asking = null;
    board.focusLane();
  }

  function requestNewGame() {
    if (session.inProgress) ask('confirm');
    else restart();
  }

  /** @param {MouseEvent & { currentTarget: HTMLElement }} event Click on the sound button. */
  function toggleSound(event) {
    session.toggleSound();
    if (event.detail > 0) event.currentTarget.blur();
  }

  /** @param {KeyboardEvent} event Key pressed anywhere on the page. */
  function onkeydown(event) {
    const target = event.target instanceof Element ? event.target : null;
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    if (target?.closest('dialog') || document.querySelector('dialog[open]')) return;

    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      session.aimAt(session.aim + (event.key === 'ArrowLeft' ? -1 : 1));
      return;
    }
    const lane = /^[1-9]$/.test(event.key) ? Number(event.key) - 1 : session.aim;
    const isPress = event.key === ' ' || event.key === 'Enter';
    if (lane >= COLS || !(isPress || event.key === 'ArrowUp' || /^[1-9]$/.test(event.key))) return;
    // Space and Enter already press a focused control, lanes included; a held key shoots once.
    if (isPress && target?.closest('button, a') && !(event.repeat && target.closest('.lane'))) return;
    event.preventDefault();
    if (!event.repeat) session.fire(lane);
  }
</script>

<svelte:window {onkeydown} />

<main class="app">
  <section class="shutter left">
    <h1>Bắn <b>2048</b></h1>
    <dl class={['scores', { long: longScores }]}>
      <div>
        <dt>Điểm</dt>
        <dd data-testid="score" style:--chars={format(session.score).length}><span>{format(session.score)}</span></dd>
      </div>
      <div>
        <dt>Kỷ lục</dt>
        <dd data-testid="best" style:--chars={format(session.best).length}><span>{format(session.best)}</span></dd>
      </div>
    </dl>
  </section>

  <div class="window"><Board bind:this={board} {session} /></div>

  <section class="shutter right">
    <div class="tools">
      <button type="button" class="btn tool" onclick={requestNewGame} aria-label="Ván mới" title="Ván mới">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 12a7.5 7.5 0 1 1-2.4-5.5M19.5 3v4.5H15" /></svg>
        <span>Ván mới</span>
      </button>
      <button type="button" class="btn tool" onclick={() => ask('help')} aria-label="Cách chơi" title="Cách chơi">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 8.7a4 4 0 1 1 5.9 3.5c-1.3.7-1.9 1.4-1.9 2.8M12 19v.2" /></svg>
        <span>Cách chơi</span>
      </button>
      <button
        type="button"
        class="btn tool"
        onclick={toggleSound}
        aria-label="Âm thanh"
        aria-pressed={session.settings.sound}
        title={session.settings.sound ? 'Tắt âm thanh' : 'Bật âm thanh'}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" />
          <path d={session.settings.sound ? 'M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11' : 'M16 9.5l5 5M21 9.5l-5 5'} />
        </svg>
        <span>Âm thanh<i>: {session.settings.sound ? 'bật' : 'tắt'}</i></span>
      </button>
    </div>
    <p class="hint"><kbd>←</kbd><kbd>→</kbd> ngắm<br /><kbd>Space</kbd> bắn<br /><kbd>1</kbd>–<kbd>5</kbd> bắn thẳng</p>
    <footer>Made by <a href="https://miti99.com">miti99</a> with ❤️</footer>
  </section>
</main>

<p class="sr-only" aria-live="polite" data-testid="summary">{session.message}</p>

<HelpDialog open={asking === 'help'} onclose={closeAsking} />

<Dialog open={asking === 'confirm'} onclose={closeAsking} title="Bỏ ván đang chơi?">
  <p>Bàn chơi và {format(session.game.score)} điểm của ván này sẽ mất. Kỷ lục vẫn được giữ.</p>
  {#snippet actions()}
    <!-- svelte-ignore a11y_autofocus -->
    <button type="button" class="btn" autofocus onclick={closeAsking}>Chơi tiếp</button>
    <button type="button" class="btn primary" onclick={restart}>Bắt đầu ván mới</button>
  {/snippet}
</Dialog>

<!-- Opens on its own in the middle of play, so it must not take a shot for an answer. -->
<Dialog open={session.finished && asking === null} onclose={closeResult} title="Hết lượt!" guarded>
  <p>Không còn làn nào nhận khối {session.game.current.value}.</p>
  <div class="result">
    <dl>
      <div>
        <dt>Điểm</dt>
        <dd>{format(session.game.score)}</dd>
      </div>
      <div>
        <dt>{isRecord ? 'Kỷ lục mới' : 'Kỷ lục'}</dt>
        <dd>{format(session.best)}</dd>
      </div>
    </dl>
    <div class="largest">
      <span>Khối lớn nhất</span>
      {#if largest > 0}<div role="img" aria-label={String(largest)}><TileFace value={largest} /></div>{/if}
    </div>
  </div>
  {#snippet actions()}
    <!-- svelte-ignore a11y_autofocus -->
    <button type="button" class="btn primary" autofocus onclick={restart}>Chơi lại</button>
  {/snippet}
</Dialog>
