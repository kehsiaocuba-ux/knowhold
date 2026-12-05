KNOWHOLD - THE GRAND PRIX OF KNOWLEDGE
How to install the game on your computer
========================================

Choose the file for your computer:

WINDOWS 10 or 11
  Knowhold-Setup-<version>.exe
    Double-click it and follow the steps. No password is needed.
    Then open Knowhold from the Start menu or the icon on the desktop.
  Knowhold-<version>-windows-portable.exe
    The same game without installing: double-click it to play (good for a USB stick).

  The first time, Windows may say "Windows protected your PC". This is because the game is new and not yet
  signed with a company certificate. Click "More info", then "Run anyway".

  While the game is open, the Knowhold icon shows next to the clock. Right-click it to open the game again,
  open the player's guide, or quit.

MAC (macOS 11 or newer, Apple Silicon or Intel)
  Knowhold-<version>-macos.zip
    Double-click the zip (Safari may already have unpacked it), then drag Knowhold.app into your
    Applications folder, and open it.
    The first time, macOS says it cannot check the app for malware: this is because the game is new and not
    signed with an Apple Developer ID. Click "Done" (not "Move to Trash"), then open
    System Settings > Privacy & Security, scroll down, click "Open Anyway" next to Knowhold, and confirm.
    (On macOS 14 or older, right-clicking Knowhold.app and choosing "Open" also works.)
    From then on it opens like any other app.

LINUX (Ubuntu, Debian, Linux Mint...)
  knowhold_<version>_amd64.deb   (most computers)
  knowhold_<version>_arm64.deb   (ARM computers, like some Chromebooks and the Raspberry Pi)
    Double-click it to install it with your software center, or type:  sudo apt install ./knowhold_<version>_amd64.deb
  knowhold-<version>-linux-x64.tar.gz / -arm64.tar.gz
    For any other Linux: unpack it and run ./install.sh (no password needed).

IPHONE OR IPAD
  Apple does not let an app be installed from a file, so Knowhold goes on the home screen as a web app: its own
  icon, the whole screen, and it plays without the internet. Two ways:
  - In Safari, open https://kehsiaocuba-ux.github.io/knowhold/ , tap the Share button (a square with an arrow
    going up), then "Add to Home Screen". Knowhold also shows these steps on its Home screen.
  - Knowhold-<version>-iphone.mobileconfig: send this file to the iPhone (AirDrop, Mail, or the Files app) and
    open it. Then open Settings: at the top it says "Profile Downloaded"; tap it, then Install (iOS asks for
    the phone's passcode and notes the profile is not signed). The Knowhold icon appears on the home screen.
    To remove it later: Settings > General > VPN & Device Management > Knowhold > Remove Profile.
  Both open the game from its website, so that website must be online the first time (see docs/MOBILE.md).
  Knowhold-<version>-web.zip is the game as web files, to put on any website with an https address.

ANDROID PHONE OR TABLET
  Knowhold-<version>-android.apk
    Copy this file to the phone and open it with the Files app. Android asks to allow installing apps from
    this place the first time, and warns that the file does not come from Google Play: that is because it is
    new and not sold in a shop. The app asks for no permissions and needs no internet.
    The easier way, if the phone has internet: open https://kehsiaocuba-ux.github.io/knowhold/ in Chrome and
    choose "Install app" in the menu.

CHROMEBOOK
  The easiest way (no files, nothing to turn on): open https://kehsiaocuba-ux.github.io/knowhold/ in Chrome,
  then click "Install the app" on the game's Home screen (or the install icon at the right of the address
  bar). Knowhold then opens from its own icon in the launcher, and plays without the internet.

  With Linux (for a Chromebook that is not always online, or a school that prefers installed apps):
    1. Turn on Linux once: Settings > About ChromeOS > Developers > Linux development environment > Turn on.
    2. Which file? Most Chromebooks have an Intel or AMD processor: knowhold_<version>_amd64.deb.
       Chromebooks with a MediaTek or Qualcomm processor are ARM: knowhold_<version>_arm64.deb.
       Not sure? Open the Terminal app, click "penguin", type  dpkg --print-architecture  and press Enter:
       it answers amd64 or arm64.
    3. Open the Files app, double-click the .deb file and choose Install. It takes a minute.
    4. Knowhold is now in the launcher, in the "Linux apps" folder. It opens in the Chromebook's own Chrome.
    If the game's page says it cannot be reached: Settings > About ChromeOS > Developers > Linux
    development environment > Port forwarding > Add, port 41713, TCP, and turn it on.

HOW IT WORKS
  The game opens in its own window (Microsoft Edge or Google Chrome, without the address bar; if neither is
  there, in your usual web browser). Nothing is sent to the internet: the game runs on your computer.
  Saved games, the Hall of Fame and the options are kept by that browser on this computer. To move a game
  to another computer, use "Saved games" > "File" in the game.

SHA256SUMS.txt lists a fingerprint of each file, to check that a download is complete and unchanged.

Knowhold is free and open source (MIT License): https://github.com/kehsiaocuba-ux/knowhold
