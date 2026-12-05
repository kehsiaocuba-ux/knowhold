# Knowhold for Android

The Android app is the whole game (the web version) inside a window of its own. It asks for **no permissions**,
and nothing is sent anywhere: every file is in the app, and a link to another website is handed to the phone's
browser.

```
app/src/main/java/io/github/kehsiaocuba_ux/knowhold/
  MainActivity.java   the window, the back key, the files the game makes, choosing a saved game
  GameFiles.java      answers the game's requests from the app's own files (assets/web)
  SavedFiles.java     lets a PDF reader or the Files app read a file Knowhold has just written
app/src/main/res/     the app's name (in English, Spanish and French) and its icon
app/src/main/assets/  the game itself, put there by npm run android (not kept in git)
```

## Building it

From the top of the repository:

```
npm install
npm run android
```

That builds the game, copies it into `app/src/main/assets/web`, and then makes the app file if the computer has
the tools for it: `dist/installers/Knowhold-<version>-android.apk`.

- **With Android Studio** (the usual way): set `ANDROID_HOME` to your Android SDK, or simply open this folder
  (`mobile/android`) in Android Studio and press Run. `npm run android` must have been run once first, so that
  the game is in `app/src/main/assets/`.
- **Without Android Studio**: the script can also use the small tools `aapt`, `d8`, `zipalign` and `apksigner`
  with an `android.jar`. Point it at them with `AAPT`, `D8_JAR` (or `D8`), `ZIPALIGN`, `APKSIGNER_JAR` (or a
  program called `apksigner`) and `ANDROID_JAR` if they are not in the PATH.

The app is signed with a key made the first time in `dist/android-key/knowhold.jks`. **Keep that folder**:
Android only lets an app be updated by the same key. For Google Play, make a key of your own
(Android Studio: Build > Generate Signed App Bundle) and keep it somewhere safe.

## Installing the app file on a phone

Copy the `.apk` to the phone (a cable, a USB stick, or send it to yourself) and open it. Android asks to allow
installing apps from this place the first time; it warns because the app does not come from the Play Store.
See [docs/MOBILE.md](../../docs/MOBILE.md).

## Google Play

For the Play Store, Google wants an **app bundle** (`.aab`) signed with your own key:
Android Studio > Build > Generate Signed App Bundle, or `gradle bundleRelease`. The app already targets the
Android version the Play Store asks for (see `app/build.gradle`).
