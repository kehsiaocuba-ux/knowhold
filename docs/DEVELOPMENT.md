# Development

How to set up the project, test it, and how the game is drawn.

## Setting up

1. Install [Node.js](https://nodejs.org/) 22.12 or newer (the file `.nvmrc` says 22, for tools like nvm).
2. In the project folder: `npm install`.
3. Start the game: `npm run web`, then open http://localhost:5173 in a browser.
4. For the browser tests, once per computer: `npx playwright install chromium`.

`npm run check` runs everything (types, unit tests, browser tests). It takes about 4 minutes.

## Where things are

| Folder | What is in it |
|---|---|
| `src/engine/` | The rules: board, dice, movement, scoring, cost, special squares, teams, questions, subjects by grade (`curriculum.ts`), Quick games, the game Hall of Fame and the Practice Hall of Fame (`practiceHallOfFame.ts`). No screen code. |
| `src/web/` | The web game. `flow.ts` is a game turn as a state machine (including deals and the own-square choice), `practice.ts` the same for practice, `runs.ts` the question runs both use; `track.ts` is the shape of the race track, `board.ts` draws it, `scenes.ts` the moving pictures on it (the pit lane, Start and Any subject) and `squareMovies.ts` the little scenes of the other squares, `squareInfo.ts` the square magnifier, `art.ts` holds the pictures (one per subject, and the race cars); `pdf.ts` is a small PDF writer and `hofPdf.ts` the Hall of Fame PDF; `app.ts` draws the screens, `views.ts` the die and question cards, `effects.ts` confetti and floating points, `sound.ts` the sound effects, `storage.ts` the settings and saved games, `style.css` the look. |
| `src/shared/` | Helpers the web game, the tools and the tests share (square names, Quick question makers, and `i18n.ts`: the `t()` function that gives every screen text in the chosen language). |
| `src/i18n/` | The Spanish and French texts of the screens: `es.json` and `fr.json`, from the English text to the translation. |
| `src/tools/`, `scripts/` | Author tools: `npm run questions` (check and review questions, and show the translated questions per language), `python scripts/check_questions.py` (a table of how many questions each language has for each grade and difficulty), `npm run i18n` (every screen text has a translation), `npm run guide` (the player's guides), `npm run balance` (simulations), `npm run icons` and `npm run installers` (the app icons and the desktop packages, see [DESKTOP.md](DESKTOP.md)), `npm run android` and `npm run ios` (the phone apps and the iPhone home screen profile, see [MOBILE.md](MOBILE.md)). |
| `desktop/` | The desktop version: the launcher (Go), the app icon drawings, and the Windows, macOS and Linux package files. See [DESKTOP.md](DESKTOP.md). |
| `mobile/` | The phone apps, both a window around the same web game: `android/` (Java, built by `npm run android`) and `ios/` (Swift, an Xcode project built on a Mac). See [MOBILE.md](MOBILE.md). |
| `.github/workflows/` | Checks on every push, the packages for every version tag (computers and Android), and the web version on GitHub Pages. |
| `src/sim/` | The balance simulation. |
| `data/` | The board, the questions, the countries, and `grades.json` (the grades added to the school grades, such as a college course). The web game picks up any new question file automatically. |
| `tests/` | Unit tests (Vitest). The page itself is tested in a simulated browser (happy-dom). |
| `e2e/` | Browser tests (Playwright): the built game played in real Chromium. |

## Tests

- **Unit tests** (`npm test`, about 10 seconds): the engine, every table in RULES.md, the turn flow, practice, the question
  files, and the page in a simulated browser, including the dice and movement animation with a pretend clock.
- **Browser tests** (`npm run e2e`): the game is built and served the way players get it, then played in Chromium on a laptop
  screen (1366 × 900) and a phone screen (Pixel 7): whole games, claiming squares, three teams, a 120-square board, selling below zero, saving and continuing,
  setup mistakes, the keyboard, practice, Quick game clocks, reduced motion, the Any subject square, the Go Forward
  drive, Add points, saved games and files, the speaker button and options, a 1st grade game, Learn more, Home and
  Quit, practice rounds of 10, 20 or any number of questions with the clock and the Practice Hall of Fame, Help and
  About, and changing the language.
  A test fails if the page logs any error. Some tests fix the dice (they replace `Math.random` before the page starts).
  When a test fails, a screenshot and a trace are kept in `test-results/` (`npx playwright show-trace <file>` replays it).
- **Performance checks** (the last part of `npm run e2e`): run on their own, because other browsers running at the same
  time would slow them down. See below.

## Languages

Every text on the screen goes through `t()` (`src/shared/i18n.ts`): `t("Roll the dice")` gives the English text, or its
Spanish or French translation from `src/i18n/es.json` and `fr.json`. A text with a value inside uses a placeholder:
`t("{name}, roll the dice!", { name })`. To add a text, write it in English in the code, then add it to both files;
`npm run i18n` and the tests list any text that is missing a translation. The Help and About texts are longer, so they
are written out for each language in `src/web/help.ts`.

The English questions are part of the page; the Spanish and French ones are loaded only when that language is chosen
(`src/web/content.ts`). The settings keep the language; the first time, it is the language of the browser.

## The player's guide

`npm run guide` makes `public/guide/knowhold-guide-en.pdf`, `-es.pdf` and `-fr.pdf`. It serves the built game from
`dist/web/`, plays it in Chromium in each language to take pictures of the screens, and prints them with the Help
texts (cover, dedication, contents, the sections and About). The contents link to every section, with its page
number, and every section ends with a link back to the contents; PDF readers also show the sections as bookmarks.
To know the page numbers, the guide is printed twice: the first time only to read, from the PDF, on which page each
section starts. Run `npm run build:web` before it (it needs the built game) and again after it (so that `dist/web/`
has the new PDFs). It takes about two minutes.

## How the game is drawn

The game is plain HTML, CSS and SVG, with no game engine. A board game does not need one, and this keeps the
page light (about 1.1 MB compressed, almost all of it the 8,300 English questions and their Learn more texts, and
6 kB of styles; the Spanish or French questions load only when that language is chosen), sharp at every screen size,
usable with the keyboard, labelled for screen readers, and easy to change.

- **The board** is a Formula 1-style race track drawn as SVG: a smooth closed curve (a Catmull-Rom spline through a
  few control points) cut into 40 curved squares, with kerbs, a checkered start line, grass, trees, a lake,
  a grandstand, a pit lane and the "Knowhold Grand Prix of Knowledge" sign in the middle. Start and the Any subject
  squares are one and a half times as long as the others, a little wider than the track, and raised like blocks
  (`boardGeometry` in `board.ts`). Each subject has its own color and
  picture (a golden open book for History, the Mona Lisa for Art, a soccer ball, a chalkboard, a globe, DNA, an atom,
  a flask; a checkered flag for Start, a stopwatch for Quick). On phones the same circuit is turned upright.
  Bigger boards (more than 48 squares) are drawn as a winding track instead (`serpentineTrack` in `track.ts`): rows
  that go back and forth across the page, 2 to 8 rows depending on the size, with a lane back to Start and a strip of
  grass below for the die and the sign. Long names are squeezed to fit the smaller squares.
- **The players** are race cars in their colors. A car glides from square to square (a CSS transition), turning with
  the track. Owned squares get an outline in the owner's color and a badge with the level (1 to 20).
- **Questions, Quick games, the own-square choice and the end of the game** appear on a big card over the board
  (under the board on phones). The side panel shows whose turn it is, the square, deals, the points and what happened.
- **Animations**: the die tumbles and shows random faces, then the piece hops one square at a time; claiming or levelling up
  a square makes it pop and throws confetti; points that change float up next to the player; right and wrong answers
  pulse and shake; the Quick game clock is a ring that turns orange at 10 seconds and red at 5.
- **What keeps it fast**:
  - Animations only change `transform` and `opacity`, which the browser can do without repainting.
  - The race track is drawn once per game. After that only a thin layer (owners, levels, the square landed on,
    deal choices) and the cars change; the picture underneath is never rebuilt.
  - The pictures use plain fills (no gradients or filters on the board), which are cheap to draw.
  - The Quick game clock updates only the ring, not the page (so typing an answer is never interrupted).
  - Large areas use flat colors and hard-edged shadows; big gradients and blurred shadows are slow to paint
    on computers without a graphics card.
- **Go Forward and Go Back**: the car drives slower (a third of a second per square) and the die is hidden.
- **The moving pictures** (`scenes.ts`): F1 cars making pit stops in the pit lane above the sign, the start lights
  and a waving checkered flag on Start, and a star that spins in 3D in a rainbow ring on each Any subject square.
  Every other square plays a short scene of its own picture now and then (`squareMovies.ts`): the ball bounces, the
  globe turns, the DNA twists, the electrons orbit, the flask's stopper pops, the heart beats, the candle flickers,
  the arrows dash off, the coins spin. The squares take turns, about four at a time, and a square also plays its
  scene when the pointer comes over it. At rest each square shows exactly its usual picture.
  They are the only canvases in the game: each is a small canvas over the board, drawn by one loop about 30 times a
  second. The still parts of the pit lane are drawn once and copied; the still parts of the square pictures are
  turned into small images once (from their SVG in `art.ts`) and copied; a picture is drawn again only while it
  changes. The loop stops while the dice roll, a car drives or a question or Quick game is open, and away from
  the game, so it never slows those down. Options can turn them off.
- **The square magnifier** (`squareInfo.ts`): with the mouse over a square (or a tap on a touch screen), a card next
  to it shows the square bigger: what it is, its number, who owns it and at which level, and what a visitor pays
  for 0 to 5 right answers (or the points, for a free square or Any subject). The numbers come from the engine
  (`ownerTerms` and `visitCosts` in `game.ts`), the same ones the game uses when a car lands there.
- **Reduced motion**: when the computer is set to reduce motion, the die and pieces do not animate, there is no
  confetti, and the moving pictures are drawn once, still.

## Sounds

The sounds are made by the browser while the game runs (the Web Audio API), so there are no sound files to download
or license: the dice are short clicks of noise, the engine two buzzing tones that rise and fall, the brakes a squeal,
the applause hundreds of tiny claps, and the "ohhh" six voices sliding down together. They are in `src/web/sound.ts`;
each one is a short function, so it is easy to change how they sound. Browsers only allow sound after the player has
clicked or pressed a key, which is always true when a sound plays. The unit tests pass in a pretend sound player and
check which sounds were asked for.

## Saved games

Everything is kept in the browser (`localStorage`): the game in progress (saved after every step, key
`knowhold.savedGame`), the named saved games (`knowhold.savedGames`, the newest 30), the settings
(`knowhold.settings`), the Hall of Fame (`knowhold.hallOfFame`), the Practice Hall of Fame
(`knowhold.practiceHallOfFame`) and the last practice nickname and round length (`knowhold.practice`). A saved game can be downloaded as a `.json` file
and opened again on the Saved games screen, also on another computer.

### Performance measured

Headless Chromium 141, on a computer with 4 CPU cores and **no graphics card** (everything drawn in software, which is
slower than a normal laptop), 4 players, 3 rolls each:

| Screen | Frames per second while the die rolls and the piece moves | Longest pause between frames | Time to handle a click and redraw |
|---|---|---|---|
| Laptop, 1366 × 900 | 57 to 59 | 33 to 67 ms | 2 to 14 ms |
| Phone, Pixel 7 | 59 to 60 | 17 to 33 ms | 2 to 10 ms |

The checks fail below 30 frames per second, above 200 ms between frames, or above 100 ms for a click.
These are for the race-track board. (The first, grid board managed 36 to 42 frames per second on the laptop screen
before its drawing was made faster.)

## Browsers

The game needs a browser from 2023 or later: Chrome or Edge 111+, Firefox 113+, Safari 16.2+
(it uses CSS container units and `color-mix`). The browser tests use Chromium only.

## Notes for Windows

- `package-lock.json` lists the Windows builds of the native tools (TypeScript 7, Vite's bundler rolldown, lightningcss,
  esbuild). If you ever regenerate the lock file on another system, check that they are still listed
  (search for `win32`); npm sometimes drops them, and then `npm install` on Windows gives a "Cannot find native binding" error.
  This is why `vite` is pinned to an exact version in `package.json`.
- `.gitattributes` keeps line endings as LF in the repository, whatever the editor does.
