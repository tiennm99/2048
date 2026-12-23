/** Short synthesized sounds. The audio context is only created by `unlock`, inside a user gesture. */

/** @type {AudioContext | null} */
let context = null;

/** Creates or resumes the audio context; call it from a pointer or key handler. */
export function unlock() {
  try {
    context ??= new AudioContext();
    if (context.state === 'suspended') context.resume().catch(() => {});
  } catch {
    // No audio device or no Web Audio: the game stays silent.
  }
}

/**
 * Plays one note that fades out.
 * @param {number} from Start frequency in Hz.
 * @param {number} to End frequency in Hz.
 * @param {{ type?: OscillatorType, length?: number, gain?: number, delay?: number }} [options] Shape of the note.
 */
function note(from, to, { type = 'triangle', length = 0.12, gain = 0.12, delay = 0 } = {}) {
  if (context?.state !== 'running') return;
  const start = context.currentTime + delay;
  const oscillator = context.createOscillator();
  const volume = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(from, start);
  oscillator.frequency.exponentialRampToValueAtTime(to, start + length);
  volume.gain.setValueAtTime(gain, start);
  volume.gain.exponentialRampToValueAtTime(0.0001, start + length);
  oscillator.connect(volume).connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + length);
}

/** Pentatonic steps keep any run of merges in tune. */
const SCALE = [0, 2, 4, 7, 9];

/** Sounds of the game by event. */
export const sounds = {
  /** Block leaves the launcher. */
  shoot() {
    note(240, 520, { length: 0.09, gain: 0.07 });
  },
  /**
   * Blocks merge; bigger values sound higher.
   * @param {number} value Merged value.
   */
  merge(value) {
    const step = Math.min(Math.log2(value), 20);
    const pitch = 196 * 2 ** (Math.floor(step / 5) + SCALE[step % 5] / 12);
    note(pitch, pitch, { length: 0.2 });
    note(pitch * 2, pitch * 2, { type: 'sine', length: 0.12, gain: 0.05 });
  },
  /** Shot into a full lane. */
  refuse() {
    note(150, 95, { type: 'square', length: 0.14, gain: 0.05 });
  },
  /** First 2048 of a game. */
  celebrate() {
    [523, 659, 784, 1047].forEach((hz, i) => note(hz, hz, { length: 0.3, delay: 0.1 + i * 0.09 }));
  },
  /** No legal lane is left. */
  over() {
    [392, 330, 262].forEach((hz, i) => note(hz, hz, { length: 0.32, delay: i * 0.16 }));
  },
};
