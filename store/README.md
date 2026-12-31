# Google Play listing

What the store page of the Android app (`com.miti99.twopoweleven`) shows. A push to `main` that
changes the texts, graphics or screenshots sends them to Google Play, and a release sends the release notes with the app
(see [`docs/android-release.md`](../docs/android-release.md)). Edits made in Play Console are overwritten.

Check the files before pushing with `node scripts/play-store.js check`.

| Path | What | Play's limits |
| --- | --- | --- |
| `listing/vi/`, `listing/en-US/` | Texts; Vietnamese is the default language | title 30, short 80, full 4000, release notes 500 characters |
| `listing/vi/alt-texts.txt` | Descriptions of the pictures, entered in Play Console by hand: Google's API does not take them | 140 characters each |
| `graphics/icon-512.png` | Icon, a full square: Play rounds the corners | 512×512, at most 1 MB |
| `graphics/feature-graphic.jpg` | Feature graphic | 1024×500 |
| `screenshots/phone/` | Framed, with a caption | 2 to 8, 1080×1920 |
| `screenshots/tablet-7/`, `screenshots/tablet-10/` | Plain captures | 9:16 or 16:9, sides from 1080 px |

Every claim must be true of the released
app: check the texts when a feature changes.

## Rebuilding the graphics

1. Capture the app on an emulator at 1080×2400 with prepared games, and put the pictures in `src/screens/` as WebP.
2. Render the feature graphic and the framed screenshots from `src/art.html`, which uses the app's own art and font:

   ```sh
   AGENT_BROWSER_EXECUTABLE_PATH=/path/to/chrome store/src/render.sh
   ```

The icon is the launcher icon's foreground on its background, cut to the part that launchers show (576 of 864 px of the
raw renders that `android/art/render.py` makes).
