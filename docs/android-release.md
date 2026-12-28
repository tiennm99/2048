# Releasing the Android app

| Workflow | Runs on | Does |
| --- | --- | --- |
| `android.yml` | a push or pull request that touches `android/` | tests, lint, debug and release builds, keeps the debug APK for 7 days |
| `android-release.yml` | a tag `v*.*.*` | checks the version, tests, builds the signed AAB and APK, attaches them to a GitHub Release, sends the AAB to the closed test on Google Play |

## Cut a release

1. Raise `versionCode` and `versionName` in `android/app/build.gradle.kts`. The tag must be `v` plus `versionName`, and
   Google Play takes each `versionCode` only once.
2. Commit, push, then tag:

   ```sh
   git tag v0.1.0
   git push origin v0.1.0
   ```

Release notes and the move from the closed test to production are done in Play Console. The store texts and pictures
are in [`store/`](../store).

## Secrets of the repo

| Secret | What |
| --- | --- |
| `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD` | The upload key, a PKCS12 keystore. The release fails without them |
| `PLAY_SERVICE_ACCOUNT_JSON` | Key of a Google Cloud service account. Without it the upload to Google Play is skipped and the GitHub Release is still made |

## First time on Google Play

1. Create the app in Play Console with the package name `com.miti99.twopoweleven`, and fill in the store page from
   `store/`. The privacy policy is `public/privacy.html`, served at <https://tiennm99.github.io/2048/privacy.html>.
2. Upload the first signed AAB by hand: the API works only after that.
3. Under **Users and permissions**, give the service account access to this app only, with **View app information** and
   **Release apps to testing tracks**. Its Cloud project needs the Google Play Android Developer API, and the account
   needs no Cloud role.
4. Set `PLAY_SERVICE_ACCOUNT_JSON`. From then on a tag reaches the testers by itself.

To sign a build on your own machine, set `GAME_KEYSTORE_PATH`, `GAME_KEYSTORE_PASSWORD`, `GAME_KEY_ALIAS` and
`GAME_KEY_PASSWORD`, then run `./gradlew :app:bundleRelease`. Without them the release build is unsigned.
