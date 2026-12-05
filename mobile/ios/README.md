# Knowhold on iPhone and iPad

There are three ways to put Knowhold on an iPhone or an iPad. The first two need no Mac.

## 1. Add to Home Screen (the easy way)

Open the game in **Safari** (<https://kehsiaocuba-ux.github.io/knowhold/>), tap the **Share** button, then
**Add to Home Screen**. Knowhold gets its own icon, opens without the address bar and plays without the
internet. The game itself shows these steps on its Home screen.

## 2. The home screen profile (one file for every phone of the family)

`npm run ios` writes `dist/installers/Knowhold-<version>-iphone.mobileconfig`. Send it to the iPhone (AirDrop,
Mail, the Files app) and open it; then in **Settings**, tap **Profile Downloaded** and **Install**. It puts the
same Knowhold icon on the home screen as Add to Home Screen does, and changes nothing else. iOS notes that the
profile is not signed (signing needs an Apple Developer certificate).

The icon opens the published game. By default that is GitHub Pages; for another website, give its https address:
`KNOWHOLD_URL=https://example.org/knowhold/ npm run ios`. `Knowhold-<version>-web.zip`, made at the same time, is
the game ready to be put on such a website.

## 3. The app (needs a Mac with Xcode)

Apple only lets an app be put on an iPhone from a Mac with Xcode, and on the App Store with a paid developer
account (99 USD a year). Everything for it is here:

```
Knowhold.xcodeproj             the Xcode project
Knowhold/KnowholdApp.swift     the app
Knowhold/GameView.swift        a web view given the game's files from inside the app
Knowhold/Assets.xcassets       the app icon
Knowhold/web/                  the game itself, put there by npm run ios (not kept in git)
```

The game's files are served at an address of their own (`knowhold://localhost/`), so saved games stay between
openings. Links to other websites open in Safari, and files the game makes (the Hall of Fame as a PDF, a saved
game) go to the usual iOS share sheet. The app never uses the network.

Steps on the Mac:

1. `npm install` and `npm run ios` in this repository (or unzip `Knowhold-<version>-web.zip` and rename its
   `knowhold` folder to `mobile/ios/Knowhold/web`).
2. Open `mobile/ios/Knowhold.xcodeproj` in Xcode 15 or newer.
3. Click the project, then the **Knowhold** target, **Signing & Capabilities**: choose your **Team** (your
   Apple ID; add it in Xcode > Settings > Accounts). If Xcode says the bundle identifier is taken, change it to
   something of your own, like `com.yourname.knowhold`.
4. Connect the iPhone or iPad, choose it at the top, and press **Run** (▶). The first time, the iPhone asks to
   trust the developer: Settings > General > VPN & Device Management.

With a free Apple ID the app works for seven days on your own devices; with a paid account it lasts, and
Product > Archive sends it to TestFlight or the App Store.
