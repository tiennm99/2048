# 2048 for Android

A native app in Kotlin and Jetpack Compose with six modes of the web version. The interface is in Vietnamese. It works
offline, asks for no network permission, and keeps games and records on the device.

| Mode | Id, shared with the web version | Goal |
| --- | --- | --- |
| Cổ điển 4×4 | `classic-4x4` | 2048 |
| Lớn 6×6 | `size-6x6` | 8192 |
| Lục giác 19 ô | `hex-19` | 2048 |
| Khối 3×3×3 | `cube-27` | 2048 |
| Một phút | `time-rush` | the most points in 60 seconds |
| Bắn 2048 | `shooter` | 2048, by shooting blocks into five lanes |

## Build

Needs JDK 21 and the Android SDK, found through `ANDROID_HOME` or `sdk.dir` in `local.properties`. The app runs on
Android 8 (API 26) and newer.

```sh
./gradlew :app:installDebug      # on a connected device or emulator
./gradlew :app:assembleRelease   # shrunk and unsigned
```

[docs/android-release.md](../docs/android-release.md) explains signing and releases. The id on Google Play is
`com.miti99.twopoweleven`; the code keeps the namespace `com.miti99.game2048`.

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
