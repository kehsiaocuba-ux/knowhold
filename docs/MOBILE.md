# Knowhold on a phone or a tablet

The game is a web page, so it already plays on a phone or a tablet. This page is about making it feel like an
app: its own icon, the whole screen, and no internet needed.

| For | What | Made by |
|---|---|---|
| Android phones and tablets | the web app ("Install app" in Chrome), or `Knowhold-<version>-android.apk` | `npm run android` |
| iPhone and iPad | the web app ("Add to Home Screen" in Safari, or `Knowhold-<version>-iphone.mobileconfig`); the app in Xcode on a Mac | `npm run ios` |
| Chromebooks | the web app, or the Linux `.deb` | `npm run installers` |

Whatever the way, the game is the same and everything is kept on that phone or tablet: saved games, the Hall of
Fame and the options. There are no accounts and nothing is sent anywhere.

## The easy way: add it to the home screen

This works today, with no files to copy and nothing to allow.

- **Android, or a Chromebook:** open the game in Chrome, open the menu (the three dots) and choose
  **Install app** (or **Add to Home screen**). The game's Home screen also shows an **Install the app** button
  when the browser offers it.
- **iPhone and iPad:** open the game in **Safari**, tap the **Share** button (a square with an arrow going up),
  then **Add to Home Screen**. Safari has no install button of its own, so Knowhold shows these steps on its
  Home screen when it is opened on an iPhone or an iPad.

After that the game opens from its own icon, fills the screen, and plays **without the internet**: a service
worker (`src/web/sw-template.js`) keeps a copy of the whole game the first time it is opened.

The game must be served over **https** for this (GitHub Pages does that: `.github/workflows/pages.yml`).

## iPhone and iPad: the home screen profile

Apple does not let an app be installed from a file; an iPhone app comes only from the App Store, TestFlight,
or a Mac with Xcode. What a file *can* do is put the web app's icon on the home screen: a **configuration
profile** with a "web clip". `npm run ios` writes it to `dist/installers/Knowhold-<version>-iphone.mobileconfig`,
together with `Knowhold-<version>-web.zip`, the game ready for a website.

1. Send the `.mobileconfig` to the iPhone or iPad (AirDrop, Mail, or save it in the Files app) and open it.
   iOS says **Profile Downloaded**.
2. Open **Settings**: tap **Profile Downloaded** at the top (or General > VPN & Device Management), then
   **Install**. iOS asks for the passcode, and says the profile is "Not Signed" (signing needs an Apple
   Developer certificate). It contains one thing: the Knowhold icon.
3. The icon is on the home screen. It opens the game in full screen, like Add to Home Screen, and after the
   first opening it plays without the internet.

The icon opens the **published** game, by default `https://kehsiaocuba-ux.github.io/knowhold/`. So the website
must be online first: push the repository to GitHub and turn on Pages (Settings > Pages > Source: GitHub
Actions; `.github/workflows/pages.yml` then publishes every push). For another website, upload the contents of
`Knowhold-<version>-web.zip` there and make a profile for it: `KNOWHOLD_URL=https://example.org/knowhold/ npm run ios`.

To remove it: Settings > General > VPN & Device Management > Knowhold > Remove Profile (or just delete the icon).

## The Android app file (.apk)

For a phone with no internet at all, or a classroom where the game is copied from one phone to another, there is
an app file. `npm run android` writes it to `dist/installers/Knowhold-<version>-android.apk` (about 20 MB).

On the phone:

1. Copy the `.apk` to the phone (a cable, a USB stick, a memory card, or send it to yourself).
2. Open it with the Files app. Android asks to **allow installing apps from this place** the first time; allow
   it for the app you are opening the file with, then press Install.
3. Android says the app does not come from Google Play and may offer to scan it. That is normal for a file like
   this: it is not signed by a company certificate and not checked by the Play Store.

The app asks for **no permissions at all**. It works on Android 5 and newer.

What is inside (`mobile/android`):

- the game's files in the app itself, given to the window at `https://appassets.androidplatform.net/` — an
  address Google keeps for exactly this, which never goes out to the internet. The game then has a proper
  address, so Android keeps its saved games the same way a browser does;
- the player's guide (PDF) opens with a PDF reader of the phone, and a file the game makes (the Hall of Fame,
  a saved game) is passed to another app to keep or send;
- no service worker: every file is already there.

## Trying it on your own phone before publishing it

The phone and the computer only have to be on the same Wi-Fi:

```
npm run web -- --host      # prints an address like http://192.168.1.20:5173/
```

Open that address in the phone's browser. Everything plays. "Add to Home Screen" works too, but playing
**without the internet** needs an https address (a phone only trusts a service worker over https), so for that
use the published page: turn on GitHub Pages (`.github/workflows/pages.yml`) and open
`https://<your name>.github.io/knowhold/`.

## Building it yourself

```
npm install
npm run android            # the game into mobile/android, then the .apk if the tools are there
```

With **Android Studio**: set `ANDROID_HOME`, or open `mobile/android` in Android Studio and press Run (after
`npm run android` has put the game in place). Without Android Studio, the script can use `aapt`, `d8`,
`zipalign`, `apksigner` and an `android.jar`; see [mobile/android/README.md](../mobile/android/README.md).

The app file is signed with a key made the first time in `dist/android-key/`. Keep it: Android only lets an app
be updated by the same key. For **Google Play**, make a key of your own and build an app bundle (`.aab`).

For **iPhone and iPad**, `npm run ios` also puts the game into the Xcode project `mobile/ios/Knowhold.xcodeproj`
(a small app in Swift, about 150 lines). On a Mac: open it, choose your Apple ID as the team, and press Run;
see [mobile/ios/README.md](../mobile/ios/README.md). Apple needs a Mac to build it, and a paid developer account
to put it on a phone for more than seven days, which is why the home screen is the way we point families to.

## How it is tested

A phone cannot be plugged in here, so the app itself is tested as far as it can be without one:

- `tests/mobile.test.ts` checks the app's files: the same package name in the manifest, the Java files and the
  file provider, no permissions asked for, the icon in every size, and the meta tags and safe areas of the page.
- `e2e/mobile.spec.ts` plays the game **from the very files that go into the app**
  (`mobile/android/app/src/main/assets/web`), asked for by the same rules the app uses (`GameFiles.java`), in a
  real browser: a game starts, a language is chosen, the settings are kept, and the guide PDF is there.
- The app file is checked after it is built: it is signed (v1, v2 and v3), says Android 5 and newer, and holds
  the whole game.
- The iPhone parts: the Xcode project names the app's files, the bundle identifier and the game's version; the
  Swift app and the page use the same bridge name; the app icon is 1024 pixels with nothing see-through; and
  the home screen profile is a valid Apple property list that opens the game in full screen.
- What is left to try on a real phone: the Android window itself, the back key, the share sheet and the file
  chooser; the profile on an iPhone; and the iPhone app, which can only be built on a Mac.

## Playing on a small screen

- Turn the phone **sideways** for a bigger board.
- On a phone the question card goes under the board instead of over it, and the choices are one per line.
- A **tap** on a square shows the square's card (who owns it, its level, what a visitor pays); tap anywhere else
  to close it.
- The game is a hot-seat game: one phone or tablet is passed from player to player.
- The screen is kept awake while the Android app is open.

## What is not there yet

- No Play Store or App Store listing (they need accounts and yearly fees).
- The app file is for one phone at a time: there is no link to send between phones.
- Two phones cannot play one game against each other; that would need a server.
