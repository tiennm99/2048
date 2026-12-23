<script>
  import { onMount } from 'svelte';
  import { CONTROLS, keyName, scoreFormat } from './board-text.js';
  import Dialog from './Dialog.svelte';
  import ModeBoard from './ModeBoard.svelte';
  import ModeControls from './ModeControls.svelte';
  import ModeHelp from './ModeHelp.svelte';
  import ModeInfo from './ModeInfo.svelte';
  import ModePicker from './ModePicker.svelte';
  import { ModeSession } from './mode-session.svelte.js';
  import { isHelpSeen, markHelpSeen } from './mode-storage.js';
  import Shell from './Shell.svelte';

  /** @type {{ mode: import('../modes/contract.js').Mode, autofocus: boolean }} */
  const { mode, autofocus } = $props();

  // The page makes a new screen for every mode, so the mode never changes under a session.
  // svelte-ignore state_referenced_locally
  const session = new ModeSession(mode);
  // svelte-ignore state_referenced_locally
  const format = scoreFormat(mode);
  // svelte-ignore state_referenced_locally
  const { scoreName = 'Điểm' } = mode;

  /** @type {ModeBoard} */
  let board;
  /** @type {'help' | 'confirm' | 'modes' | null} */
  // svelte-ignore state_referenced_locally
  let asking = $state(isHelpSeen(mode.id) ? null : 'help');
  let hidden = $state(document.hidden);

  const best = $derived(session.best === null ? '–' : format(session.best));
  const isRecord = $derived(
    !!session.ending?.record && session.best === session.game.score && (mode.lowIsBest || session.game.score > 0),
  );
  const ticking = $derived(session.started && !session.game.over && asking === null && !hidden);

  onMount(() => {
    if (autofocus && !asking) board.focus();
    return () => session.stop();
  });

  $effect(() => {
    if (!mode.clock || !ticking) return;
    const timer = setInterval(() => session.tick(), mode.clock);
    return () => clearInterval(timer);
  });

  function closeAsking() {
    if (asking === 'help') markHelpSeen(mode.id);
    asking = null;
    board.focus();
  }

  function closeResult() {
    session.finished = false;
    board.focus();
  }

  function restart() {
    session.restart();
    asking = null;
    board.focus();
  }

  function requestNewGame() {
    if (session.inProgress) asking = 'confirm';
    else restart();
  }
</script>

<svelte:head><title>{mode.name} – 2048</title></svelte:head>
<svelte:document onvisibilitychange={() => (hidden = document.hidden)} />

<Shell
  kind="generic"
  compact={session.view.height > session.view.width * 1.25}
  {scoreName}
  score={format(session.score)}
  {best}
  sound={session.sound}
  onmodes={() => (asking = 'modes')}
  onnew={requestNewGame}
  onhelp={() => (asking = 'help')}
  onsound={() => session.toggleSound()}
>
  {#snippet title()}{mode.name}{/snippet}
  {#snippet info()}<ModeInfo view={session.view} turns={mode.input === 'place'} />{/snippet}
  <ModeBoard bind:this={board} {session} />
  {#snippet controls()}<ModeControls {session} />{/snippet}
  {#snippet hint()}
    {#if mode.input === 'dirs'}
      {#each mode.directions ?? [] as { id, keys } (id)}<kbd>{keyName(keys[0])}</kbd>{/each} trượt
    {:else}
      {#each CONTROLS[mode.input].keys as { keys, text } (text)}
        <span>{#each keys as key (key)}<kbd>{key}</kbd>{/each} {text}</span>
      {/each}
    {/if}
  {/snippet}
</Shell>

<p class="sr-only" aria-live="polite" data-testid="summary">{session.message}</p>

<ModeHelp open={asking === 'help'} onclose={closeAsking} {mode} tools={session.view.tools ?? []} />
<ModePicker open={asking === 'modes'} onclose={closeAsking} current={mode.id} />

<Dialog open={asking === 'confirm'} onclose={closeAsking} title="Bỏ ván đang chơi?">
  <p>
    {#if mode.scoreName || mode.scoreText}
      Bàn chơi của ván này sẽ mất ({scoreName}: {format(session.game.score)}). Kỷ lục vẫn được giữ.
    {:else}
      Bàn chơi và {format(session.game.score)} điểm của ván này sẽ mất. Kỷ lục vẫn được giữ.
    {/if}
  </p>
  {#snippet actions()}
    <!-- svelte-ignore a11y_autofocus -->
    <button type="button" class="btn" autofocus onclick={closeAsking}>Chơi tiếp</button>
    <button type="button" class="btn primary" onclick={restart}>Bắt đầu ván mới</button>
  {/snippet}
</Dialog>

<!-- Opens on its own in the middle of play, so it must not take a move for an answer. -->
<Dialog
  open={session.finished && asking === null}
  onclose={closeResult}
  title={session.ending?.won ? 'Thắng rồi!' : 'Hết ván!'}
  guarded
>
  <p>
    {#if session.ending?.won}
      Bạn đã đạt mục tiêu {mode.goal} và kết thúc ván chơi.
    {:else if session.game.won}
      Ván này đã đạt mục tiêu {mode.goal}.
    {:else}
      Mục tiêu của chế độ này: {mode.goal}.
    {/if}
    {session.view.note ?? ''}
  </p>
  <dl class="numbers">
    <div>
      <dt>{scoreName}</dt>
      <dd>{format(session.game.score)}</dd>
    </div>
    <div>
      <dt>{isRecord ? 'Kỷ lục mới' : 'Kỷ lục'}</dt>
      <dd>{best}</dd>
    </div>
    {#each session.view.stats ?? [] as { label, value } (label)}
      <div class="small">
        <dt>{label}</dt>
        <dd>{value}</dd>
      </div>
    {/each}
  </dl>
  {#snippet actions()}
    <button type="button" class="btn" onclick={() => (asking = 'modes')}>Chế độ khác</button>
    <!-- svelte-ignore a11y_autofocus -->
    <button type="button" class="btn primary" autofocus onclick={restart}>Chơi lại</button>
  {/snippet}
</Dialog>

<style>
  .numbers {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.6rem 1rem;
    margin-top: 0.75rem;
  }
  dt {
    font-size: 0.875rem;
  }
  dd {
    font-size: 1.9rem;
    font-weight: 800;
    line-height: 1.1;
    overflow-wrap: anywhere;
  }
  .small dd {
    font-size: 1.1rem;
  }
</style>
