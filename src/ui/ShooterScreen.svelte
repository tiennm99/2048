<script>
  import { onMount } from 'svelte';
  import { COLS, maxValue } from '../game/engine.js';
  import Board from './Board.svelte';
  import Dialog from './Dialog.svelte';
  import { GameSession } from './game-session.svelte.js';
  import HelpDialog from './HelpDialog.svelte';
  import ModePicker from './ModePicker.svelte';
  import { SHOOTER } from './mode-list.js';
  import Shell from './Shell.svelte';
  import TileFace from './TileFace.svelte';

  /** @type {{ autofocus: boolean }} */
  const { autofocus } = $props();

  const session = new GameSession();
  const format = new Intl.NumberFormat('vi-VN').format;

  /** @type {Board} */
  let board;
  /** @type {'help' | 'confirm' | 'modes' | null} */
  let asking = $state(session.settings.seenHelp ? null : 'help');
  const largest = $derived(maxValue(session.game.lanes));
  const isRecord = $derived(session.game.score > 0 && session.game.score >= session.best);

  onMount(() => {
    if (autofocus && !asking) board.focusLane();
    return () => session.stop();
  });

  /** @param {'help' | 'confirm' | 'modes'} dialog Dialog to open. */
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

<svelte:head><title>{SHOOTER.name}</title></svelte:head>
<svelte:window {onkeydown} />

<Shell
  kind="shooter"
  compact
  score={format(session.score)}
  best={format(session.best)}
  sound={session.settings.sound}
  onmodes={() => ask('modes')}
  onnew={requestNewGame}
  onhelp={() => ask('help')}
  onsound={() => session.toggleSound()}
>
  {#snippet title()}Bắn <b>2048</b>{/snippet}
  <Board bind:this={board} {session} />
  {#snippet hint()}
    <kbd>←</kbd><kbd>→</kbd> ngắm<br /><kbd>Space</kbd> bắn<br /><kbd>1</kbd>–<kbd>5</kbd> bắn thẳng
  {/snippet}
</Shell>

<p class="sr-only" aria-live="polite" data-testid="summary">{session.message}</p>

<HelpDialog open={asking === 'help'} onclose={closeAsking} />
<ModePicker open={asking === 'modes'} onclose={closeAsking} current={SHOOTER.id} />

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
