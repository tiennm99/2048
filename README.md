# 2048

A browser collection of 2048 variants: the original 4×4 game, other sizes such as 6×6, hexagons, cubes, other number
chains, puzzles, and a five-lane shooter. There are more than 160 modes. The interface is in Vietnamese.

**Play:** <https://tiennm99.github.io/2048/>

It works with touch, mouse and keyboard. Press "Chế độ" to choose a mode and "?" for its rules. Each mode keeps its own
game and record in the browser, and nothing is sent anywhere.

## Quick start

```sh
npm install
npm run dev
```

## Checks

```sh
npm run lint
npm test
npm run test:e2e   # once before: npx playwright install chromium
npm run build
```

## Android app

`android/` holds 2^11: Đa vũ trụ nhân đôi, a native app (Kotlin, Jetpack Compose) with ten of the modes: five square
boards from 3×3 to 8×8, 19 and 37 hexagons, the 3×3×3 cube, one minute, and the five-lane shooter. It follows the
rules of the web version and works offline.

```sh
cd android
./gradlew :app:assembleDebug   # needs JDK 21 and the Android SDK (ANDROID_HOME or local.properties)
```

## Docs

- [Modes](docs/modes.md): every mode, where its rules come from, credits, and what is left out.
- [Shooter rules](docs/rules.md): the full rules of the five-lane shooter.
- [Android app](android/README.md): layout, checks, art and sounds.
- [Android releases](docs/android-release.md): workflows, signing and Google Play. The store page is in [store/](store/README.md).
- [Roadmap](ROADMAP.md): what is planned for the Android app.

The game is built with Svelte and Vite. The rules in `src/game/` (shooter) and `src/modes/` (everything else) have no UI
code; `src/modes/contract.js` describes what a mode must provide.

## Licence

[Apache License 2.0](LICENSE)
