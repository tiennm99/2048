# Releasing the Android app

| Workflow | Runs on | Does |
| --- | --- | --- |
| `android.yml` | a push or pull request that touches `android/` | tests, lint, debug and release builds, keeps the debug APK for 7 days |
| `android-release.yml` | a tag `v*.*.*` | checks the version, tests, builds the signed AAB and APK, attaches them to a GitHub Release, sends the AAB and its release notes to the closed test on Google Play |
| `store-listing.yml` | a push or pull request that touches the texts or pictures in `store/` | checks them against Google's limits; on `main`, sends what changed to the store page |

## Cut a release

1. Raise `versionCode` and `versionName` in `android/app/build.gradle.kts`. The tag must be `v` plus `versionName`, and
   Google Play takes each `versionCode` only once.
2. Write what is new in `store/listing/<language>/release-notes.txt`, at most 500 characters each.
3. Commit, push, then tag:

   ```sh
   git tag v0.1.0
   git push origin v0.1.0
   ```

The move from the closed test to production is done in Play Console. The store page is kept in [`store/`](../store).

## Secrets of the repo

| Secret | What |
| --- | --- |
| `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD` | The upload key, a PKCS12 keystore. The release fails without them |

The upload to Google Play needs no secret: Workload Identity Federation lets a tag or the `main`
branch of this repo act as a Google Cloud service account for a short while. The repo variable `PLAY_IDENTITY_PROVIDER` names the provider,
`projects/<number>/locations/global/workloadIdentityPools/<pool>/providers/<provider>`. Without it the upload is skipped
and the GitHub Release is still made.

## First time on Google Play

1. Create the app in Play Console with the package name `com.miti99.twopoweleven`, and fill in the store page from
   `store/`. The privacy policy is `public/privacy.html`, served at <https://tiennm99.github.io/2048/privacy.html>.
2. Upload the first signed AAB by hand: the API works only after that.
3. Under **Users and permissions**, give the service account access to this app only, with **View app information**,
   **Release apps to testing tracks** and **Manage store presence**. Its Cloud project needs the Google Play Android Developer API, and the account
   needs no Cloud role.
4. In that project, create a workload identity pool with an OIDC provider for `https://token.actions.githubusercontent.com`
   that accepts only tags and the `main` branch of your own repos, and give this repo the role **Workload Identity User** on the service account.
   [google-github-actions/auth](https://github.com/google-github-actions/auth#indirect-wif) shows the commands.
5. Set the repo variable `PLAY_IDENTITY_PROVIDER`. From then on a tag reaches the testers, and a change in
   `store/` reaches the store page, by itself.

To sign a build on your own machine, set `GAME_KEYSTORE_PATH`, `GAME_KEYSTORE_PASSWORD`, `GAME_KEY_ALIAS` and
`GAME_KEY_PASSWORD`, then run `./gradlew :app:bundleRelease`. Without them the release build is unsigned.
