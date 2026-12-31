# Roadmap

Planned work on the [Android app](android/README.md), in order. Everything except the last item works offline, without a
server and without the network permission. Items keep their numbers. Remove an item
once it is released.

## Next

6. **Challenge a friend with a code.** The code holds the mode, the seed and the score to beat. It cannot prove a score,
   so it is for fun only.
7. **App shortcuts.** Hold the app icon to continue the last game or open the daily challenge.
8. **Home screen widget** with the streak and today's challenge.
9. **Tile colour sets**, one of them for colour-blind players. The blocks are rendered pictures, so every set is
   rendered again.
10. **Modes with other merge rules**, such as Threes or Fibonacci, ported from the web version with golden games.
11. **Move hints**, computed on the device, square boards first. The search must not use the random generator of the
    game, or it would know the tiles to come.

## Last, to be considered

12. **Google Play Games**: leaderboards, achievements and cloud saves. Not decided. It needs network access and sends
    data to Google, so the privacy policy, the store's data safety form and the offline promise would all change.

## With every item

- Keep the privacy policy in `android/app/src/main/res/values/privacy.xml` and `public/privacy.html` true and alike.
- Old saved games and records must still load.
