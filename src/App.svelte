<script>
  import { modeById } from './modes/index.js';
  import { isModeId, SHOOTER } from './ui/mode-list.js';
  import { recentModes, rememberMode } from './ui/mode-storage.js';
  import ModeScreen from './ui/ModeScreen.svelte';
  import ShooterScreen from './ui/ShooterScreen.svelte';

  let id = $state(open());
  /** Whether the player came here from another mode; then the board takes the focus. */
  let moved = $state(false);
  const mode = $derived(modeById(id));

  /**
   * Reads the mode from the address. Without a known one there, it is the last mode played, and the
   * address gets its name, so that going back finds the same mode again.
   * @returns {string} Mode id.
   */
  function open() {
    const asked = location.hash.replace(/^#\/?/, '');
    const found = isModeId(asked) ? asked : (recentModes().find(isModeId) ?? SHOOTER.id);
    if (found !== asked) history.replaceState(null, '', `#/${found}`);
    rememberMode(found);
    return found;
  }

  function onhashchange() {
    moved = true;
    id = open();
  }
</script>

<svelte:window {onhashchange} />

{#key id}
  {#if mode}
    <ModeScreen {mode} autofocus={moved} />
  {:else}
    <ShooterScreen autofocus={moved} />
  {/if}
{/key}
