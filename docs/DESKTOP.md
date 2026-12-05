# The desktop version and the installers

Families should not need a command line to play. Knowhold comes in three ready-to-use forms:

| For | What | Made by |
|---|---|---|
| Windows 10 and 11 | `Knowhold-Setup-<version>.exe` (installer) and `Knowhold-<version>-windows-portable.exe` | `npm run installers` |
| macOS 11 and newer (Apple Silicon and Intel) | `Knowhold-<version>-macos.zip` (and `.dmg` from the GitHub workflow) | `npm run installers` |
| Linux, and the Linux of a Chromebook | `knowhold_<version>_amd64.deb`, `_arm64.deb`, and `knowhold-<version>-linux-x64.tar.gz`, `-arm64.tar.gz` | `npm run installers` |
| Chromebooks, tablets, any browser | the web version, installable as an app, playable offline | GitHub Pages (`.github/workflows/pages.yml`) |
| Phones and tablets | see [MOBILE.md](MOBILE.md): the web app on a home screen, or the Android app file | `npm run android` |

`dist/installers/README.txt` (from `desktop/README.txt`) tells families which file to take and what to click.

## How the desktop version works

The game is a web page, so the desktop version is a small program, the **launcher** (`desktop/launcher`, written in
Go), with the whole game built into it:

1. It serves the game to the computer itself, at `http://127.0.0.1:41713` (only this computer can reach it).
2. It opens the game in an **app window** of Microsoft Edge or Google Chrome (a window without tabs or address bar,
   with the game's icon). Edge comes with Windows 10 and 11, so on Windows there is always one. Without a Chromium
   browser (for example a Mac with only Safari) the game opens in the usual browser.
3. On Windows it shows an **icon in the tray** (next to the clock). A click opens the game; a right click shows a
   menu: Open Knowhold, Player's guide (PDF), Quit Knowhold. The first time, a small note says where the icon is.
4. The page tells the launcher that its window is open (a "ping" every 20 seconds) and when it closes ("bye").
   The launcher **closes by itself** 60 seconds after the last game window closed (a reload or a second window
   cancels that), or after 6 minutes without any ping. On macOS and Linux there is no tray icon: closing the game
   window is enough.
5. Starting Knowhold a second time only asks the running one to open another game window.

Decisions behind it (**Proposal**, to be confirmed by the author):

- **Why not Electron?** Electron puts a whole browser inside every copy (about 100 MB per download). Windows 10 and
  11 already have one (Edge), so the launcher is about 16 MB and the Windows installer 9 MB. The game looks and
  works the same, because it is the same Chromium engine.
- **The same address every time.** The browser keeps saved games, the Hall of Fame and the options for each
  address. That is why the port is fixed (41713; if another program uses it, the next nine are tried), and why
  the launcher remembers the browser it chose the first time (`settings.json`), even if another one is installed
  later.
- **The saved games live in the browser's own profile.** Uninstalling Knowhold does not delete them. Clearing the
  browser's data does, so the game's "Saved games > File" is the way to keep a game safe or move it.

The launcher keeps a log and its settings in `%LOCALAPPDATA%\Knowhold` (Windows),
`~/Library/Application Support/Knowhold` (macOS) or `~/.config/knowhold` (Linux).

### Safety

- It listens only on `127.0.0.1`, and answers only requests addressed to `127.0.0.1` or `localhost` (a web page
  that tricks the browser with another name is turned away).
- "Open another window" (`/__knowhold/show`) needs a header that only another launcher sends; a web page cannot
  send it without asking first, and the launcher never says yes.
- It sends nothing to the internet and needs no administrator rights.

## The files

| Path | What |
|---|---|
| `desktop/launcher/*.go` | The launcher: `main.go` (start, the address, quitting), `server.go` (the game's files and the addresses the page uses), `lifetime.go` (when to quit), `browser*.go` (opening the app window on each system), `tray_windows.go` (the tray icon, with the Windows API directly), `texts.go` (its texts in English, Spanish and French) |
| `desktop/launcher/web/` | The game, copied in from `dist/web` while the packages are built (only its README is in git). The text files are stored gzip-compressed and sent to the browser as they are. |
| `desktop/icons/*.svg` | The app icon, drawn once: `knowhold.svg`, and `knowhold-small.svg` for 16 to 32 pixels. `npm run icons` makes every size and format from them. |
| `desktop/windows/` | The installer script (`installer.nsi`, NSIS), and the program's icon, version and manifest (`knowhold.rc`, `knowhold.manifest`) |
| `desktop/macos/Info.plist` | The description of `Knowhold.app` |
| `desktop/linux/` | The menu entry, the software-center description, and `install.sh` for the portable package |
| `scripts/installers.ts`, `scripts/archive.ts`, `scripts/icons.ts` | `npm run installers` and its file writers (zip, tar.gz, the universal Mac program, .ico, .icns, .bmp) |
| `src/web/main.ts` | In the page: the ping to the launcher (only on its addresses), the service worker and the Install button (only on https) |

## Building the packages

Tools: [Go](https://go.dev/dl/) 1.22 or newer; for Windows, NSIS (`makensis`) and windres (MinGW binutils); for
the `.deb` files, `dpkg-deb`. On Ubuntu:

```
sudo apt install golang nsis binutils-mingw-w64-x86-64
npm run installers                 # everything, into dist/installers/
npm run installers -- windows      # only some systems: windows, mac, linux
```

It builds the web game, makes the icons, copies the game into the launcher, builds the launcher for each system
(Windows x64; macOS Apple Silicon and Intel joined into one universal program; Linux x64 and ARM64), and packs
them. A part whose tool is missing is skipped with a note. It takes about four minutes.

**The GitHub workflow** `.github/workflows/installers.yml` does all of this on every tag `v*` (or by hand from the
Actions tab), tries the Linux launcher in a browser, finishes the Mac app on a Mac (signs it and makes the `.dmg`),
and attaches everything to a GitHub release. To publish version 0.2.0: set `"version": "0.2.0"` in `package.json`,
commit, then `git tag v0.2.0 && git push --tags`.

## Signing (recommended before sharing widely)

Without a code signing certificate, Windows shows "Windows protected your PC" (More info > Run anyway) and macOS
asks to allow the app in System Settings > Privacy & Security. `README.txt` explains this to families. The
workflow signs automatically once these secrets are added (Settings > Secrets and variables > Actions):

- Windows: `WINDOWS_CERTIFICATE` (a code signing certificate, `.pfx`, as base64) and `WINDOWS_CERTIFICATE_PASSWORD`.
  An "OV" certificate costs about 200 to 400 USD a year; Microsoft's Trusted Signing service is cheaper.
- macOS: an Apple Developer account (99 USD a year): `MACOS_CERTIFICATE` (a "Developer ID Application" `.p12`,
  as base64), `MACOS_CERTIFICATE_PASSWORD`, `MACOS_SIGNING_IDENTITY`, and for notarization `APPLE_ID`,
  `APPLE_APP_PASSWORD` and `APPLE_TEAM_ID`. Signed and notarized, the Mac app opens with no warning.

Even without a certificate, a Mac app must be signed "ad hoc": an Apple Silicon Mac does not run a program
whose parts are not signed together, and calls such an app "damaged". On a Mac that is `codesign --sign -`
(the workflow does it). `npm run installers` does the same on any computer when
[rcodesign](https://github.com/indygreg/apple-platform-rs) is installed (`cargo install apple-codesign`, or
`RCODESIGN=/path/to/rcodesign`): the app in `Knowhold-<version>-macos.zip` is then signed ad hoc, and macOS only
asks once to allow it (System Settings > Privacy & Security > Open Anyway).

## The web version and Chromebooks

`.github/workflows/pages.yml` publishes `dist/web` on GitHub Pages on every push to `main` (turn it on once in
Settings > Pages > Source: GitHub Actions). On https the page registers a service worker (`src/web/sw-template.js`,
filled in by `vite.config.ts` with the list of files), which keeps a copy of the whole game, so the installed app
starts without the internet. Chrome and Edge then offer to install it, and the game's Home screen shows an
"Install the app" button. On a Chromebook this is the simplest way: no Linux needed.

On a Chromebook with Linux turned on, the `.deb` packages install too (double-click in the Files app): amd64 for
Intel and AMD Chromebooks, arm64 for ARM ones. The launcher sees that it runs in the Linux of a Chromebook
(`/opt/google/cros-containers`) and opens the game in the Chromebook's own Chrome with `xdg-open`, even if a
browser was also installed in Linux; ChromeOS forwards the game's address (`127.0.0.1:41713`) from Linux to
Chrome. Should a Chromebook not do that by itself, README.txt tells families how to add port 41713 in the
Linux settings. The packages only *suggest* a Chromium browser, so installing the game never pulls in a big
browser download (on Ubuntu, Chromium is a snap).

## Testing

- `cd desktop/launcher && go test ./...`: when to quit, the server's addresses and safety rules, the compressed
  files, the languages, and that a Chromebook opens the game in its own Chrome.
- `npx vitest run tests/archive.test.ts`: the zip, tar.gz, universal Mac program, .ico, .icns and .bmp writers.
- `e2e/launcher.spec.ts`: the real Linux launcher in Chromium: the game loads, the pings arrive, a second start
  hands over, and it quits after the window closes (run after `npm run installers`).
- `e2e/app.spec.ts`: the manifest and icons, and the game starting with no connection, in another language too.
- By hand, the Windows installer and launcher were tried in Wine: install and uninstall, the Start menu and
  desktop icons, the Apps entry, the tray icon and its menu, and Quit.
