"""Synthesises every sound of the app into app/src/main/res/raw.

    uvx --with numpy python art/sounds.py                   build all files, then check them
    uvx --with numpy python art/sounds.py --check           check the files that are there
    uvx --with numpy python art/sounds.py --pictures DIR    also draw spectrograms into DIR

Needs ffmpeg (with libvorbis) and ffprobe on the PATH. Every random number comes from a fixed seed.
The checks measure the decoded OGG files, so they cover what the encoder does too.
"""

import argparse
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Callable

import numpy as np

RATE = 44100
OUT = Path(__file__).resolve().parent.parent / "app/src/main/res/raw"

# C major pentatonic from C5: high enough for phone speakers, low enough to stay warm.
C5, D5, E5, G5, A5 = 523.25, 587.33, 659.26, 783.99, 880.00
MERGE_NOTES = [C5, D5, E5, G5, A5]


def times(seconds):
    return np.arange(round(seconds * RATE)) / RATE


def glide(t, start, end, tau):
    """A sine whose pitch moves from start to end, most of the way within tau seconds."""
    freq = end + (start - end) * np.exp(-t / tau)
    return np.sin(2 * np.pi * np.cumsum(freq) / RATE)


def noise(t, seed, centre, width):
    """Noise through a two-pole band-pass whose centre, in Hz, may change over time."""
    white = np.random.RandomState(seed).uniform(-1, 1, len(t))
    centre = np.broadcast_to(centre, len(t))
    out = np.zeros(len(t))
    low = band = 0.0
    damping = width / centre
    g = np.tan(np.pi * centre / RATE)
    for i in range(len(t)):
        high = (white[i] - (damping[i] + g[i]) * band - low) / (1 + damping[i] * g[i] + g[i] ** 2)
        mid = g[i] * high + band
        out[i] = mid * damping[i]
        band = mid + g[i] * high
        deep = g[i] * mid + low
        low = deep + g[i] * mid
    return out


def mallet(freq, seconds, ring, knock=1.0):
    """A soft mallet on a glossy block: a marimba bar, a glassy octave and a wooden thump."""
    t = times(seconds)
    bar = np.sin(2 * np.pi * freq * t) * np.exp(-t / ring)
    glass = 0.16 * np.sin(2 * np.pi * freq * 2.003 * t) * np.exp(-t / (ring * 0.6))
    overtone = 0.13 * np.sin(2 * np.pi * freq * 3.93 * t) * np.exp(-t / (ring * 0.18))
    thump = 0.45 * glide(t, 330, 170, 0.012) * np.exp(-t / 0.022)
    wood = 0.7 * noise(t, 7, 1300, 900) * np.exp(-t / 0.005)
    # Every strike starts softly, also in the middle of a phrase.
    touch = 0.5 - 0.5 * np.cos(np.pi * np.minimum(t / 0.0025, 1))
    return touch * (bar + glass + overtone + knock * (thump + wood))


def phrase(seconds, notes):
    """Notes given as (start, frequency, ring, gain, knock) mixed on one timeline."""
    out = np.zeros(round(seconds * RATE))
    for start, freq, ring, gain, knock in notes:
        at = round(start * RATE)
        out[at:] += gain * mallet(freq, seconds - start, ring, knock)[: len(out) - at]
    return out


def slide():
    t = times(0.095)
    air = noise(t, 11, 520 + 520 * np.exp(-t / 0.035), 620)
    swell = 0.55 + 0.45 * np.sin(np.pi * np.minimum(t / 0.05, 1))
    body = 0.10 * glide(t, 300, 200, 0.02) * np.exp(-t / 0.02)
    return air * swell * np.exp(-t / 0.032) + body


def merge(step):
    # Higher merges ring a little longer, so that a bigger tile feels bigger.
    return lambda: mallet(MERGE_NOTES[step], 0.22 + 0.0175 * step, 0.062 + 0.006 * step)


def spawn():
    t = times(0.07)
    return glide(t, 380, 720, 0.012) * np.exp(-t / 0.014)


def shoot():
    t = times(0.17)
    pluck = glide(t, 290, 620, 0.030)
    edge = 0.22 * glide(t, 580, 1240, 0.030) * np.exp(-t / 0.018)
    snap = 0.5 * noise(t, 23, 1500, 1100) * np.exp(-t / 0.004)
    return (pluck + edge) * np.exp(-t / 0.042) + snap


def win():
    run = [C5, E5, G5, 2 * C5]
    notes = [(0.12 * i, f, 0.26, 0.75, 0.8) for i, f in enumerate(run)]
    # The last chord, rolled slightly like a hand on a marimba.
    chord = [C5, G5, 2 * C5, 2 * E5]
    notes += [(0.56 + 0.022 * i, f, 0.42, 0.55, 0.5 if i == 0 else 0.0) for i, f in enumerate(chord)]
    return phrase(2.1, notes)


def over():
    notes = [(0.0, G5, 0.17), (0.2, E5, 0.18), (0.4, D5, 0.20), (0.62, G5 / 2, 0.24)]
    return phrase(1.4, [(at, f, ring, 0.9 - 0.08 * i, 0.35) for i, (at, f, ring) in enumerate(notes)])


def tap():
    t = times(0.045)
    wood = np.sin(2 * np.pi * 820 * t) * np.exp(-t / 0.007)
    top = 0.25 * np.sin(2 * np.pi * 1870 * t) * np.exp(-t / 0.003)
    return wood + top


def tick():
    t = times(0.055)
    wood = np.sin(2 * np.pi * 1180 * t) * np.exp(-t / 0.007)
    top = 0.35 * np.sin(2 * np.pi * 2210 * t) * np.exp(-t / 0.004)
    body = 0.4 * np.sin(2 * np.pi * 520 * t) * np.exp(-t / 0.010)
    return wood + top + body


@dataclass(frozen=True)
class Sound:
    make: Callable[[], np.ndarray]
    level: float  # target of loudness(), in dB: the more often it plays, the lower
    shortest: float  # allowed length in seconds
    longest: float
    attack: float = 0.0025
    release: float = 0.012
    note: float | None = None  # fundamental in Hz, where the sound has one


SOUNDS = {
    "slide": Sound(slide, -31, 0.03, 0.12, attack=0.004, release=0.03),
    "spawn": Sound(spawn, -29, 0.03, 0.10),
    "tap": Sound(tap, -27, 0.02, 0.06),
    "tick": Sound(tick, -24, 0.02, 0.06),
    "shoot": Sound(shoot, -23, 0.08, 0.25, release=0.03),
    **{
        f"merge_{i + 1}": Sound(merge(i), -21 + 0.5 * i, 0.15, 0.30, release=0.05, note=MERGE_NOTES[i])
        for i in range(5)
    },
    "over": Sound(over, -18, 1.0, 1.5, release=0.25),
    "win": Sound(win, -16, 1.5, 2.5, release=0.4),
}


def loudness(x):
    """Loudest 100 ms with the K weighting of ITU-R BS.1770, in dB.

    The standard meter needs 400 ms of sound, longer than most of these effects.
    """
    window = RATE // 10
    x = np.concatenate([np.zeros(window), x, np.zeros(window)])
    z = np.exp(-2j * np.pi * np.fft.rfftfreq(len(x)))

    def biquad(f0, q, b):
        k = np.tan(np.pi * f0 / RATE)
        b0, b1, b2 = b(k, q)
        a0 = 1 + k / q + k * k
        top = b0 + b1 * z + b2 * z**2
        return top / (a0 + 2 * (k * k - 1) * z + (1 - k / q + k * k) * z**2)

    vh = 10 ** (3.999843853973347 / 20)
    vb = vh**0.4996667741545416
    shelf = biquad(
        1681.974450955533,
        0.7071752369554196,
        lambda k, q: (vh + vb * k / q + k * k, 2 * (k * k - vh), vh - vb * k / q + k * k),
    )
    high_pass = biquad(38.13547087602444, 0.5003270373238773, lambda k, q: (1, -2, 1))
    y = np.fft.irfft(np.fft.rfft(x) * shelf * high_pass, len(x))
    power = np.convolve(y**2, np.ones(window) / window, "valid")
    return -0.691 + 10 * np.log10(power.max())


def finish(sound):
    """Fades the edges, removes any offset without moving the silent ends, and sets the level."""
    x = sound.make()
    fade = np.ones(len(x))
    rise, fall = round(sound.attack * RATE), round(sound.release * RATE)
    fade[:rise] = 0.5 - 0.5 * np.cos(np.pi * np.arange(rise) / rise)
    fade[-fall:] = 0.5 + 0.5 * np.cos(np.pi * np.arange(1, fall + 1) / fall)
    x = x * fade
    x -= fade * x.sum() / fade.sum()
    return x * 10 ** ((sound.level - loudness(x)) / 20)


def ffmpeg(*args, stdin=None):
    command = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *map(str, args)]
    return subprocess.run(command, input=stdin, stdout=subprocess.PIPE, check=True).stdout


def write(path, x):
    pcm = np.round(x * 32767)
    if np.abs(pcm).max() > 32767:
        raise SystemExit(f"{path.name} clips")
    # The high quality keeps the encoder from smearing noise ahead of the attack; the files stay tiny.
    # Bit-exact flags keep the stream id and tags the same in every build.
    ffmpeg("-f", "s16le", "-ar", RATE, "-ac", 1, "-i", "-", "-c:a", "libvorbis", "-q:a", 9,
           "-map_metadata", -1, "-fflags", "+bitexact", "-flags:a", "+bitexact", path,
           stdin=pcm.astype("<i2").tobytes())


def pitch(x):
    """Strongest frequency below 1500 Hz once the knock has died away."""
    part = x[round(0.04 * RATE):]
    size = 1 << 18
    spectrum = np.abs(np.fft.rfft(part * np.hanning(len(part)), size))
    return np.argmax(spectrum[: 1500 * size // RATE]) * RATE / size


def measure(path):
    x = np.frombuffer(ffmpeg("-i", path, "-f", "f32le", "-"), "<f4").astype(float)
    # The container has the exact length; the ffmpeg decoder cuts or pads the silent end by up to a block.
    probe = ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)]
    seconds = float(subprocess.run(probe, stdout=subprocess.PIPE, check=True).stdout)
    x = x[: round(seconds * RATE)]
    power = np.abs(np.fft.rfft(x)) ** 2
    peak = np.abs(x).max()
    edge = 5  # samples: a click is a jump out of silence, not the attack that follows
    return {
        "ms": 1000 * seconds,
        "peak": 20 * np.log10(peak),
        "rms": 10 * np.log10(np.mean(x**2)),
        "loud": loudness(x),
        "onset": 1000 * np.argmax(np.abs(x) > peak / 10) / RATE,
        "centroid": (np.fft.rfftfreq(len(x), 1 / RATE) * power).sum() / power.sum(),
        "dc": x.mean(),
        "edges": max(np.abs(x[:edge]).max(), np.abs(x[-edge:]).max()) / peak,
        "kb": path.stat().st_size / 1024,
    }, x


def check():
    print(f"{'sound':8} {'ms':>6} {'peak':>6} {'rms':>6} {'loud':>6} {'onset':>5} {'centr':>5} "
          f"{'dc':>8} {'edge%':>5} {'KB':>4}  note")
    problems = []
    for name, sound in SOUNDS.items():
        m, x = measure(OUT / f"sfx_{name}.ogg")
        rules = {
            "length": sound.shortest <= m["ms"] / 1000 <= sound.longest,
            "peak above -3 dBFS": m["peak"] <= -3,
            "level off target": abs(m["loud"] - sound.level) <= 0.5,
            "late start": m["onset"] <= 5,
            "shrill": m["centroid"] <= 1800,
            "offset": abs(m["dc"]) <= 0.0005,
            "click at an edge": m["edges"] <= 0.02,
            "too big": m["kb"] < 40,
        }
        note = ""
        if sound.note:
            heard = pitch(x)
            cents = 1200 * np.log2(heard / sound.note)
            note = f"{heard:.1f} Hz, {cents:+.0f} cents"
            rules["out of tune"] = abs(cents) <= 15
        problems += [f"{name}: {rule}" for rule, fine in rules.items() if not fine]
        print(f"{name:8} {m['ms']:6.0f} {m['peak']:6.1f} {m['rms']:6.1f} {m['loud']:6.1f} {m['onset']:5.1f} "
              f"{m['centroid']:5.0f} {m['dc']:8.5f} {100 * m['edges']:5.1f} {m['kb']:4.1f}  {note}")
    return problems


def main():
    parser = argparse.ArgumentParser(description="Synthesises the sounds of the app.")
    parser.add_argument("--check", action="store_true", help="only check the existing files")
    parser.add_argument("--pictures", type=Path, metavar="DIR", help="draw spectrograms into DIR")
    args = parser.parse_args()
    if not args.check:
        OUT.mkdir(parents=True, exist_ok=True)
        for name, sound in SOUNDS.items():
            write(OUT / f"sfx_{name}.ogg", finish(sound))
    if args.pictures:
        args.pictures.mkdir(parents=True, exist_ok=True)
        for name in SOUNDS:
            ffmpeg("-i", OUT / f"sfx_{name}.ogg", "-lavfi",
                   "showspectrumpic=s=600x300:legend=1:scale=log:stop=8000", args.pictures / f"{name}.png")
    problems = check()
    if problems:
        sys.exit("\n".join(problems))
    print("All sounds pass.")


if __name__ == "__main__":
    main()
