# 2^11: Đa vũ trụ nhân đôi

The Android app of 2048, named "2^11: The Doubling Multiverse" in English: a native app in Kotlin and Jetpack Compose with
ten modes of the web version. The interface is in Vietnamese. It works offline, asks for no network permission, and keeps
games, records, statistics, achievements and the days of the daily challenge on the device. Up to 5 moves can be taken
back, except in the mode with a clock and in the daily challenge; a game in which that was done sets no record and earns
no achievement from then on.

A result can be shared as a picture through the share sheet of the system. `ui/game/ResultPicture.kt` draws it on the device;
a `FileProvider` gives it to the chosen app from the cache folder, where pictures older than an hour are removed when
the app is opened again or shares another.

The daily challenge is one game a day, the same for everyone: the date gives the mode (`classic-4x4`, `hex-19`, `cube-27`
and `shooter` in turn) and the seed, see `game/.../Daily.kt`. A 512 tile completes it and days in a row make a streak. It
has its own saved game and no undo, and sets no record of its mode.

| Mode | Id, shared with the web version | Goal |
| --- | --- | --- |
| Cổ điển 4×4 | `classic-4x4` | 2048 |
| Nhỏ 3×3 | `size-3x3` | 256 |
| Rộng 5×5 | `size-5x5` | 4096 |
| Lớn 6×6 | `size-6x6` | 8192 |
| Khổng lồ 8×8 | `size-8x8` | 16384 |
| Một phút | `time-rush` | the most points in 60 seconds |
| Lục giác 19 ô | `hex-19` | 2048 |
| Lục giác 37 ô | `hex-37` | 8192, with three new tiles after every move |
| Khối 3×3×3 | `cube-27` | 2048 |
| Bắn 2048 | `shooter` | 2048, by shooting blocks into five lanes |

## Build

Needs JDK 21 and the Android SDK, found through `ANDROID_HOME` or `sdk.dir` in `local.properties`. The app runs on
Android 8 (API 26) and newer.

```sh
./gradlew :app:installDebug      # on a connected device or emulator
./gradlew :app:assembleRelease   # shrunk and unsigned
```

[docs/android-release.md](../docs/android-release.md) explains signing and releases.

## Checks

```sh
./gradlew :game:test :app:testDebugUnitTest :app:lintDebug
./gradlew :app:connectedDebugAndroidTest   # needs a device; the app and its data are removed afterwards
```

## Layout

| Path | What |
| --- | --- |
| `game/` | The rules, as a plain Kotlin module without Android. `Contract.kt` is all that the app sees of a mode |
| `app/` | The app: `data` saves games and settings, `play` runs one game, `ui` draws, `feedback` has sound and vibration |
| `art/` | Scripts that make every picture and sound |
| `licenses/` | Licence of the font, also shown in the settings |

A mode is pure: its state is immutable and carries its random generator, so the same seed and moves give the same game.

## Golden games

`game/src/test/resources/golden/` holds games played with the web rules in `src/`. The tests replay them and compare
every state. After a change to the rules on the web, or to the list of games in the script, write them again from the
repo root, with Node.js:

```sh
node scripts/golden-games.js
node scripts/golden-games.js --check   # only tells whether they are up to date
```

## Art and sounds

Nothing in `drawable-nodpi` or `raw` is edited by hand. [art/README.md](art/README.md) explains the pictures (Blender) and
[art/sounds.md](art/sounds.md) the sounds (synthesis in Python).
