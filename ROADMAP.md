# Roadmap

Planned work on the [Android app](android/README.md), in order. Everything except the last item works offline, without a
server and without the network permission. Items keep their
numbers. Remove an item once it is released.

## Done, not released yet

- **Undo.** Takes back up to 5 moves, except in `time-rush`. A game that used it sets no record from then on.

## Next

2. **Statistics and achievements.** Games played, share of games won and largest tile for every mode. Counting starts
   with the version that adds it, because only the best score is saved today.
3. **Daily challenge and streak.** The seed comes from the date, so everyone gets the same game. It has its own saved
   game and never replaces the one in progress.
4. **More boards.** 3×3, 5×5, 8×8 and a larger hexagon. `SlideMode` already takes any board; each one needs its texts,
   picture and golden game.

## Later

5. **Share a result as a picture**, through the share sheet of the system.
6. **Challenge a friend with a code.** The code holds the mode, the seed and the score to beat. It cannot prove a score,
   so it is for fun only.
7. **App shortcuts.** Hold the app icon to continue the last game or open the daily challenge. Needs 3.
8. **Home screen widget** with the streak and today's challenge. Needs 3.
9. **Tile colour sets**, one of them for colour-blind players. The blocks are rendered pictures, so every set is
   rendered again.
10. **Modes with other merge rules**, such as Threes or Fibonacci, ported from the web version with golden games.
11. **Move hints**, computed on the device, square boards first. The search must not use the random generator of the
    game, or it would know the tiles to come.

## Last, to be considered

12. **Google Play Games**: leaderboards, achievements and cloud saves. Not decided. It needs network access and sends
    data to Google, so the privacy policy, the store's data safety form and the offline promise would all change.

## With every item

- Keep the privacy policy in `android/app/src/main/res/values/privacy.xml` and `public/privacy.html` true and alike. Items
  2 and 3 add data kept on the device.
- Old saved games and records must still load.
