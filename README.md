# Bắn 2048

A browser puzzle game: shoot number blocks up five lanes, and equal neighbours merge into bigger ones. Two equal
blocks give x2, three give x4, four give x8, and one shot can set off a chain. The interface is in Vietnamese.

**Play:** <https://tiennm99.github.io/2048/>

It works with touch, mouse and keyboard (Left/Right to aim, Space to shoot, 1-5 to shoot straight up a lane). The game
is saved in the browser and nothing is sent anywhere.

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

The full rules are in [docs/rules.md](docs/rules.md). The game is built with Svelte and Vite; the rules engine in
`src/game/` has no UI code.

## Licence

[Apache License 2.0](LICENSE)
