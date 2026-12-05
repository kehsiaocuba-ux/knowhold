# Knowhold

A trivia board game where knowledge, not luck, decides who owns the board.

Roll a dice, land on a subject square (Art, History, Sports, Math, Geography, Biology, Physics, Chemistry, Ethics, Religions), and answer questions to earn points and **own** the square. When someone lands on your square they pay a cost, but every correct answer they give reduces it, so players who know your subject can take your squares away. Players start with 500 points. A player who goes below zero must sell squares to the other players at a fixed price, and is out if nobody buys, and the game ends when only one player is left, or when the turn limit chosen before the game runs out (then the most points wins). It can also be played in teams, on a board of 40, 80 or 120 squares.

Questions are written for a school grade (1st to 12th grade, and later college, or a grade of your own such as "College IT, 1st year") and one of four difficulties (easy, normal, hard, genius), and the Hall of Fame keeps a separate board for each difficulty. Younger grades play with fewer subjects. On an Any subject square you pick the subject yourself, for big points or a big loss.

> Status: playable in the web browser, on one computer or tablet (hot-seat: players take turns), on an animated race-track board with sound, in **English, Spanish and French**. 497 unit tests and 69 browser tests, including performance checks. Built so far: the rules engine (board, dice, movement, scoring, cost, levels up to 20, deals between players, the special squares, elimination, the turn limit), Quick games (Quick Math, Countries, Capitals, all multiple choice against a clock), team games, boards of any size, a Home menu, practice mode (10, 20, 50 or any number of questions, with a clock and a Hall of Fame for the fastest perfect rounds), saved games, options, the Hall of Fame (which can be downloaded as a PDF), a Help screen with a player's guide to download (PDF) in each language, and 8,300 draft English questions for 1st to 12th grade, at least 50 for every subject at normal, hard and genius, each with a "Learn more" text about the answer (not yet checked by a person). Spanish and French have every screen text and all 8,300 questions, translated (drafts, not yet checked by a person who speaks the language). It can be installed on Windows, macOS, Linux and Chromebooks, on Android phones and tablets (an app file, or "Install app" in Chrome), and on iPhone and iPad ("Add to Home Screen" in Safari, or a home screen profile; an app with Xcode on a Mac). Still to come: easy questions, timed tests, and the remaining Quick games. The rules are in [RULES.md](RULES.md), written from handwritten design notes ([`docs/design-notes/`](docs/design-notes/)).

![The race-track board during a game](docs/screenshots/board.png)

| A question | Any subject: choose one | On a phone |
|---|---|---|
| ![A question card over the board](docs/screenshots/question.png) | ![Choosing the subject on an Any subject square](docs/screenshots/any.png) | ![The upright board on a phone](docs/screenshots/phone.png) |

![Learn more: a few sentences about the answer after every question](docs/screenshots/learn-more.png)

## Play it

No command line needed:

- **Windows, Mac or Linux**: download the installer for your computer from the
  [Releases page](https://github.com/kehsiaocuba-ux/knowhold/releases): `Knowhold-Setup-<version>.exe` for Windows,
  `Knowhold-<version>-macos.dmg` for a Mac, a `.deb` for Ubuntu and Debian. Its README.txt says which file to take
  and what to click. The game opens in its own window and runs on the computer; nothing is sent to the internet.
- **Chromebook, tablet or any web browser**: play at <https://kehsiaocuba-ux.github.io/knowhold/>, then click
  "Install the app" on the Home screen to keep it like an app that starts without the internet.

(Every version published with a tag puts its installers on the Releases page, and the web version is updated on GitHub Pages with every change to the main branch: see [docs/DESKTOP.md](docs/DESKTOP.md). The Android app is signed with a key made for each build, so install a new version after removing the old one.)

## What is done and what is planned

- Done: a rules engine (dice, scoring, cost, levels, elimination, turn limit) with automated tests
- Done: the web game for 2 to 8 players or 2 to 8 teams (at least two members each), on a board of 40, 80, 120 or any number of squares from 20 to 160 (a Formula 1-style race track, or a winding track for the big boards) with an illustration for every subject (a golden book for History, the Mona Lisa for Art, ...): race cars that drive square to square, questions with big buttons, Quick games with a countdown, deals between players, the Hall of Fame, a Home menu, and practice mode with a clock and its own Hall of Fame
- Done: the special squares: Any subject (choose the subject, from −400 to +400 points), Go Forward and Go Back (the car drives to the next or previous Any square), Add and Subtract points (the roll that brought you there × 20), Share points (that roll × 10 to each other player); every Quick square has its own game
- Done: below zero, sell squares to the other players at a fixed price (150 points a level), if they agree; if nobody buys, you are out
- Done: sound effects made in the browser (dice, an engine and brakes for every move of a car, applause with confetti for 5 out of 5, "ohhh" for 0 out of 5) with a speaker button; an Options screen (sound, allow Ethics, allow Religions); saved games with names, which can also be kept as files
- Done: Quick games: Quick Math made by code for every grade, Quick Countries and Quick Capitals
- Done: "Learn more" after every question, right or wrong: a few sentences about the answer, with dates and details (who painted the Mona Lisa, when, and where it is today)
- Done: a question format with a validator, a loader that never repeats questions, and a checking tool with a review sheet
- Done: 8,300 questions for 1st to 12th grade (drafts, to be reviewed): at least 50 for every subject of every grade at normal, hard and genius (100 at normal for 9th to 12th grade); Ethics and Religions for every grade
- Done: three languages, English, Spanish and French, chosen at the top of the page or in Options: every screen text, and all 8,300 questions in Spanish and in French (every grade at normal, hard and genius; translated drafts). A game keeps the language of its questions
- Done: questions are picked at random, and none comes back before every question of its subject (for that grade, difficulty and language) has been asked, across games, saved games and practice
- Done: Help in sections with a table of contents, a player's guide to download as a PDF in each language, and an About screen
- Done: the grade and difficulty of the game always on screen; the Hall of Fame as a PDF to download
- Done: moving pictures on the board: bigger Start and Any subject squares (start lights and a waving flag, a spinning star), F1 pit stops in the pit lane above the sign, and a little scene on every other square now and then (the ball bounces, the globe turns, the flask bubbles...); they can be turned off in Options
- Done: the square magnifier: with the mouse over a square (or a tap), a card shows it bigger, with its owner, level and what a visitor pays for 0 to 5 right answers
- Done: desktop installers for Windows (with a tray icon), macOS and Linux, and an installable web app for Chromebooks and tablets that also plays offline ([docs/DESKTOP.md](docs/DESKTOP.md))
- Done: phones and tablets: an Android app (`npm run android`, no permissions, plays with no internet), "Add to Home Screen" steps and a home screen profile for iPhone and iPad, a screen that keeps clear of the notch and the home bar, and an Xcode project for an iPhone app ([docs/MOBILE.md](docs/MOBILE.md))
- Done: balance studies with simulated games that anyone can re-run ([docs/BALANCE.md](docs/BALANCE.md))
- Planned: Spanish and French genius questions for 6th to 12th grade; easy questions; Quick History, Sports Records and Dictionary; loading each grade's questions only when needed
- Planned: timed tests

See [ROADMAP.md](ROADMAP.md) for the plan, the open issues on GitHub for the detailed tasks, and [docs/DEVLOG.md](docs/DEVLOG.md) for daily progress.

## Who it is for

Kids and their friends who want school subjects to be more fun and more of a challenge, and families and classrooms that like trivia with strategy and long-term ownership instead of simple question-and-answer rounds.

## Built with

TypeScript. The rules engine is a small library with no dependencies; the web game sits on top of it, drawn with
plain HTML and CSS (no game engine or framework) and bundled with Vite. Vitest runs the unit tests and Playwright plays
the game in a real browser. The animations only move and fade things (CSS transforms and opacity), so they stay smooth
on ordinary laptops and tablets without a strong graphics card.

## How to run it

You need [Node.js](https://nodejs.org/) 22.12 or newer and a current web browser (Chrome, Edge, Firefox or Safari).
In the project folder, run `npm install` once, then:

| Command | What it does |
|---|---|
| `npm run web` | Start the game: open the address it prints (http://localhost:5173) in a browser |
| `npm run build:web` | Make the game as plain files in `dist/web/`, which any web host can serve |
| `npm run preview` | Serve the built game from `dist/web/` (http://localhost:4173) |
| `npm test` | Unit tests (engine, turn flow, practice, and the page in a simulated browser) |
| `npm run e2e` | Browser tests: the built game played in Chromium on a laptop screen and a phone screen, then the performance checks |
| `npm run check` | Everything: types, unit tests and browser tests |
| `npm run questions` | Check every question file and show how many questions each grade has, and in each language (`-- --review sheet.md` writes a review sheet) |
| `python scripts/check_questions.py` | A table of how many questions each language has for each grade and difficulty (`--subjects` for each subject, `--missing` for what is not translated yet) |
| `npm run i18n` | Check that every screen text has a Spanish and a French translation |
| `npm run guide` | Make the player's guides (`public/guide/*.pdf`) from the built game: run `npm run build:web` first, and again after |
| `npm run balance` | Re-run the balance simulations (`-- --quick` to include Quick squares, `-- --specials` for the special squares, `-- --boards` for the board sizes) |
| `npm run installers` | Make the desktop packages for Windows, macOS and Linux in `dist/installers/` (needs Go and NSIS, see [docs/DESKTOP.md](docs/DESKTOP.md)) |
| `npm run ios` | For iPhone and iPad: the home screen profile and the game as web files in `dist/installers/`, and the game in the Xcode project `mobile/ios` (see [docs/MOBILE.md](docs/MOBILE.md)) |
| `npm run android` | Put the game in the Android app (`mobile/android`) and make the app file `dist/installers/Knowhold-<version>-android.apk` (see [docs/MOBILE.md](docs/MOBILE.md)) |

The first time you run the browser tests on a computer, download the test browser with `npx playwright install chromium`.
More detail, including the performance numbers, is in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

## Documents

- [RULES.md](RULES.md): the rules of the game
- [docs/QUESTIONS.md](docs/QUESTIONS.md): the question format and how to write questions
- [docs/DIFFICULTY_AND_HALL_OF_FAME.md](docs/DIFFICULTY_AND_HALL_OF_FAME.md): grades, difficulty and the Hall of Fame
- [docs/BALANCE.md](docs/BALANCE.md): how the numbers were tested
- [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md): setting up, testing, and how the game is drawn
- [docs/DESKTOP.md](docs/DESKTOP.md): the desktop version, the installers and the web app
- [docs/MOBILE.md](docs/MOBILE.md): phones and tablets

## Questions and licensing

- Code: MIT, see [LICENSE](LICENSE).
- Question content is original or from openly licensed sources. Each question records its source, and a question is only marked `reviewed` after a person has checked it.
- The Hall of Fame stores nicknames only, never real names or other personal data.

---

*Dedicated to my beautiful daughter, from papa.*
