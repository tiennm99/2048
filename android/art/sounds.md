# Sounds

`sounds.py` synthesises every sound of the app as OGG Vorbis (mono, 44.1 kHz) in `app/src/main/res/raw`.
The character is a soft mallet on glossy blocks: a marimba bar, a touch of glass and a wooden thump. All notes
come from the C major pentatonic scale, so sounds that overlap still fit together.

| File | Purpose | Length | Level | Peak |
| --- | --- | --- | --- | --- |
| `sfx_slide` | Every slide: a short breath of air | 95 ms | -31 dB | -17.9 dBFS |
| `sfx_spawn` | A new tile: a tiny pop | 70 ms | -29 dB | -14.6 dBFS |
| `sfx_tap` | A button | 45 ms | -27 dB | -9.6 dBFS |
| `sfx_tick` | The clock, in the last ten seconds | 55 ms | -24 dB | -7.0 dBFS |
| `sfx_shoot` | Shooting a block: a pluck going up | 170 ms | -23 dB | -12.2 dBFS |
| `sfx_merge_1` to `sfx_merge_5` | A merge, from small to large: C5, D5, E5, G5, A5 | 220 to 290 ms | -21 to -19 dB | -10.0 to -8.8 dBFS |
| `sfx_over` | The game is over: G5, E5, D5, G4 | 1.4 s | -18 dB | -10.1 dBFS |
| `sfx_win` | The goal is reached: an arpeggio and a chord | 2.1 s | -16 dB | -7.5 dBFS |

Level is the loudest 100 ms with K weighting (ITU-R BS.1770). A sound that plays more often is quieter.

## Rebuild

From `android/`, with ffmpeg and uv installed:

```sh
uvx --with numpy python art/sounds.py
```

The script builds all files and then checks length, level, peak, start, tuning, offset, edges and size; it fails
when one is out of range. `--check` only checks, and `--pictures DIR` also draws spectrograms. With the same
versions of the tools, a rebuild gives the same bytes.
