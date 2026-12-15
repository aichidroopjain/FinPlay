# FinPlay for Android

A small Android app that opens the live FinPlay site, https://finplay.theexcelist.com, full screen
(a "Trusted Web Activity"). It has no game code of its own: every change made to the website shows
in the app at once, with no new app upload.

| | |
|---|---|
| App name | FinPlay |
| App ID (permanent once on Play Store) | `com.theexcelist.finplay` |
| Works on | Android 7.0 and newer |
| Targets | Android 16 (API level 36) |

## How the app and the site are linked

The site serves `/.well-known/assetlinks.json` (kept in `public/.well-known/assetlinks.json`).
It lists the fingerprint of the key the app is signed with. While that matches, the app opens
full screen; if it does not match, the same site opens with a browser address bar on top.

**After the first upload to Play Store:** Google signs the app again with its own key. Copy the
"SHA-256 certificate fingerprint" from Play Console > Test and release > App integrity >
App signing, and add it as a second line in `sha256_cert_fingerprints`.

## Building again

Needs JDK 17 or newer, Gradle 8.13 or newer and the Android SDK (platform 36, build-tools 36.0.0).

    export ANDROID_HOME=/path/to/android-sdk
    export FINPLAY_KEYSTORE_PROPERTIES=/path/outside/this/repo/keystore.properties
    gradle assembleRelease bundleRelease

- `app/build/outputs/apk/release/app-release.apk` - install directly on a phone
- `app/build/outputs/bundle/release/app-release.aab` - upload to Play Store

Raise `versionCode` in `app/build.gradle` by 1 for every new upload to Play Store.

## The signing key

The signing key and its password are **not** in this repository and must never be added to it.
Keep the key file safe: every future update must be signed with the same key.

`keystore.properties` has four lines: `storeFile`, `storePassword`, `keyAlias`, `keyPassword`.

## Store listing pictures

`store-listing/play-store-icon-512.png` and `store-listing/feature-graphic-1024x500.png`.
