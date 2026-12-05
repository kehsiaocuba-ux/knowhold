# Dev log

One short entry per working day. Newest at the bottom.

## Day 1
- Created the repository with LICENSE, README, ROADMAP.
- Added RULES.md (draft v0.1) transcribed from the handwritten notes.
- Added the eight note pages in `docs/design-notes/`.

## Plan for the next days
- Day 2: settle the open questions in RULES.md, pick the language and layout.
- Day 3: board model and dice, with tests.
- Day 4: scoring, ownership and levels.
- Day 5: rent formula and the same-subject multiplier, with the tables from RULES.md as tests.
- Day 6: elimination and win detection.
- Day 7: question format and the first small English set.

## Day 2
- Chose TypeScript with Vitest and set up the project.
- Added dice with a seedable random source, plus tests.
- Added scoring, ownership, rent and level rules, with every table from RULES.md as tests (21 passing).
- Opened the first 8 GitHub issues from the roadmap.
- Settled the board size: 40 squares, stored as data. Added the board model with validation.

## Day 3
- Added movement along the board and the +100 lap bonus (landing on or passing Start), with tests (45 passing).

## Day 4
- Added game state, turn flow, rent resolution and elimination, with tests (76 passing).
- Ran simulated games: with equal skill the game can fail to end, so a stalemate rule is now an open question in RULES.md.

## Day 5
- Made the game numbers adjustable (Rules object) and ran balance simulations: see docs/BALANCE.md.
- Added the turn limit chosen before the game, with a tie-break (88 tests passing).

## Day 6
- Made the balanced setting (B) the default; the original numbers are kept as ORIGINAL_RULES.
- Added grades (2nd to 12th, college) and four difficulties; designed Hall of Fame boards per difficulty (100 tests passing).

## Day 7
- Added the question format, validator and loader (136 tests passing).
- Wrote a 40-question starter set for 7th grade (draft, not yet reviewed by a person).
- Chose the first grades to write: 7th, 8th, 9th and 10th.

## Day 8
- Fixed small things found in a review: the lap bonus kept in `movement.ts` was still 100, one error message said the opposite of what it meant, and some comments were out of date. Added `.gitattributes` so line endings stay LF on every computer.
- Pages 6 and 7 of the notes agree on the "lowest level" rent base, and page 7 shows that the square landed on is the one that loses a level. RULES.md 5.4 now says so.
- Added Quick games: the points table, the formats and times from pages 4, 5 and 8, Quick Math made by code for every grade (each answer is checked by the tests), and Quick Countries and Quick Capitals from a countries file.
- Put the balance simulations in the project (`npm run balance`). They reproduce the first study, and show that Quick squares make bankruptcy less common (see docs/BALANCE.md). The Quick points are not changed yet: that is for the author to decide.
- Added the command-line game (`npm run play`) for 2 to 8 players or two teams, practice mode (`npm run practice`) and the Hall of Fame on this computer (`npm run hof`).
- Grew the 7th grade set to 15 questions per subject (120, drafts) and added `npm run questions` to check the files and write a review sheet.
- Added the first web version (`npm run web`): the board drawn as a square track with the turn panel in the middle (under the board on phones), questions with big buttons and keys A to D, Quick games with a clock that stops at 0, two teams, the game saved in the browser after every step, and the Hall of Fame in the browser. Checked in a real browser, and covered by tests.
- Wrote the 8th grade set (15 per subject, drafts), so the game now offers a choice of grade.
- 261 tests passing.

## Day 9
- Knowhold is played in the browser, so the command-line game was removed. Practice mode and the "only questions checked
  by a person" setting moved to the web game. The two author tools (`npm run questions`, `npm run balance`) stay.
- Graphics: a die that tumbles, pieces that hop square by square, new squares and pieces, confetti when a square is
  claimed or levelled up, points that float up on the scoreboard, and a countdown ring for Quick games.
  Setting the computer to reduce motion turns the animations off.
- Made drawing faster, measured on a computer without a graphics card: from 36 to 42 frames per second to 57 to 60
  while the pieces move. See docs/DEVELOPMENT.md.
- Added browser tests with Playwright (`npm run e2e`): the built game played in Chromium on a laptop and a phone screen,
  plus performance checks. `npm run check` runs everything.
- 246 unit tests and 24 browser tests passing.

## Day 10
- Put the author's answers into RULES.md: 4 or 5 right claim a square, every level above needs all 5 right; levels go
  up to 20; on your own square, all 5 right lets you choose points for the level or a level up; fewer than 5 right
  earns the claim points; deals are swaps balanced by levels or buying a square for 3 times its top rent; the Quick
  clock starts at 30 seconds for 10 questions, +5 for a right answer and -5 for a wrong one, with the starting time
  set by the difficulty; Quick Math is now multiple choice. "Hardest" is now called "genius".
- New board: a curvy Formula 1-style race track with big curved squares, an illustration for each subject (a golden
  open book, the Mona Lisa, a soccer ball, a chalkboard, a globe, DNA, an atom, a flask), race cars for the players,
  level badges, and the deals screen. Still 57 to 60 frames per second without a graphics card.
- Wrote 1,080 new 7th grade questions: 50 per subject at normal, hard and genius.
- Simulations: levels above 3 are rare even in long games, and the points-or-level-up choice barely changes who wins.
- 277 unit tests and 30 browser tests passing.

## Day 11
- The special squares, with the author's rules: **Any subject** (choose the subject; 0 right −400 up to 5 right +400),
  **Go Forward** and **Go Back** (the car drives slowly to the next or previous Any square, with an engine sound and
  brakes, and takes its test), **Add** and **Subtract points** (roll the dice: the roll × 20). Only Distribute points
  is still open.
- **Sound**, made in the browser: dice, engine, brakes, applause with confetti for 5 out of 5, a disappointed "ohhh" for
  0 out of 5, coins and a "wah-wah". A speaker button at the top turns it off and on.
- **Settings** screen: sound, allow Ethics, allow Religions.
- **Saved games**: save under a name, load, delete, download as a file and open the file again.
- **Grades 1 to 12**: younger grades play with fewer subjects (1st and 2nd grade: 7, 3rd to 5th: 9, then all 10), and
  two new subjects, **Ethics** and **Religions**, each with its own picture (hands holding a heart, a candle).
  The grade and difficulty are now two menus, and the subjects of the chosen grade are shown under them.
- Wrote 760 new draft questions (2,080 in all), with a question able to cover several grades (`maxGrade`).
- Quick Math has a 1st grade level (adding and taking away within 20).
- Simulations of the special squares: the Any square helps average players and is a real danger for weak ones
  (docs/BALANCE.md).
- 351 unit tests and 42 browser tests passing.

## Day 12
- Fixed a bug: on a + Points square the points could become "NaN" and the player then lost the game. It happened in
  games saved by the previous version, which did not have the new rule numbers. Loading a saved game now fills in
  any missing rule numbers, and the engine refuses points that are not numbers.
- **Learn more**: after answering a question, right or wrong, a "Learn more" button opens a window about the answer,
  with dates, places and details (for example who Leonardo da Vinci was, when he painted the Mona Lisa, and where it
  hangs). Wrote a Learn more text for all 2,080 questions. Key L opens it; Enter or Escape closes it.
- Quick games get harder with the difficulty and as the game goes on: the last 3 Quick Math questions are a level up,
  and Quick Countries and Capitals use more of the hardest countries on harder difficulties, easiest first.
- 362 unit tests and 44 browser tests passing.

## Day 13
- "Rent" is now called **Cost**, everywhere in the game and in the code.
- **Share points** (the Distribute points square): roll the dice and give the roll × 10 points to each other player
  (our proposal for the rule, to be confirmed).
- **Below zero**: a player who goes below zero sells squares back to the bank for half their price (150 points a
  level), choosing them on the side panel or on the board, or letting the game choose the cheapest first. Only if
  selling everything is not enough is the player out. Simulations: fewer players go out early.
- **Sound for every move**: the engine runs while a car drives and the brakes squeal when it stops.
- **Hard and genius questions for every grade**: 1,260 new questions (3,340 in all), each with a Learn more text.
  Every grade from 1st to 12th can be played at normal, hard and genius.
- 389 unit tests and 48 browser tests passing.


## Day 14
- Put the author's latest answers into RULES.md: the owner gets the cost, a visitor earns no test points, Quick Math
  is a speed game, Ethics and Religions are on by default, and the Share rule (the roll × 10 to each other player) is
  accepted.
- **+ Points, − Points and Share** use the roll that brought the car there. No second roll: one button takes, pays or
  gives the points ("💰 Take 80 points").
- **Each Quick square has its own game**, shown on the square: on the normal board Quick Math, Quick Countries and
  Quick Capitals.
- **Below zero** a player now sells squares **to the other players**, at a fixed price of 150 points a level. The
  buyer must agree. If nobody buys, the player is out. Players who are out come last, and the first one out is last.
- **Teams**: 2 to 8 teams, each with at least two members.
- **Board sizes**: 40, 80 or 120 squares, or any size from 20 to 160. Big boards are drawn as a winding track.
  Each size has its own Hall of Fame lists. Simulations: on a bigger board fewer players go out (docs/BALANCE.md).
- **50 questions for every subject of every grade**, at normal, hard and genius: 4,460 new questions, each with a
  Learn more text, for 7,800 in all. A new unit test checks that no grade, subject and difficulty has fewer than 50.
- The sound system now starts at the first click, so the first roll of the dice no longer stutters.
- 412 unit tests and 50 browser tests passing.

## Day 15
- **Home**: a new first button in the top menu, left of Game. The Home screen has New game, New practice, Saved games,
  Hall of Fame, Options, Help and Quit. A game waits while you are there: "Continue the game" goes back to it.
  Knowhold now opens on Home. Settings is now called Options. Starting a new game while one is being played asks first.
- **Quit** shows a goodbye screen. The game stays in the browser, to continue next time.
- The New game screen says **"👤 Individuals"** instead of "Everyone for themselves".
- **Practice**: a nickname, and rounds of 10, 20 or 50 questions, or another number (1 to 100). The screen shows the
  name, "Question 3 of 10", how many are left, and a clock. The clock stops while the answer is shown.
- **Practice Hall of Fame**: a round with every answer right goes on it if it is fast enough. One list for each
  subject, grade, difficulty and number of questions; fastest first. It is shown under the game Hall of Fame.
- A long practice round (more than 20 questions) shows a progress bar instead of dots.
- Fixed a browser test that failed about 1 run in 8 (the Quick game clock): it moved the page clock 10 minutes at once.
- 426 unit tests and 54 browser tests passing.

## Day 16
- **Three languages**: English, Spanish and French. A menu at the top of the page (and in Options) changes every text
  on the screen at once; the first time, the game uses the language of the browser. Every text goes through one
  function, `t()`, with the Spanish and French texts in `src/i18n/`. `npm run i18n` and a unit test check that no text
  is missing a translation.
- **Spanish and French questions**: 2,800 in each language, translated from the English drafts: every grade from 1st
  to 12th at normal (for 9th to 12th grade, all 100 per subject for art, history, sports and geography, and the
  first 50 for the other subjects). A game offers only the grades and difficulties that have enough questions in its
  language, and keeps its language until it ends. Hard and genius are not translated yet. A unit test checks each
  translation against its English question (same answer, same order).
- **Countries in three languages** for Quick Countries and Quick Capitals.
- **New questions**: 500 more for 9th to 12th grade at normal, so each subject has 100 there (8,300 English questions).
- **Questions already asked are remembered** between games and practice, so a new game asks new questions first.
- **Help** has numbered sections with a table of contents. A **player's guide** with pictures of the game can be
  downloaded as a PDF in each language (`npm run guide` makes them). A new **About** screen has the dedication.
- Fixed texts that stayed in English in Spanish and French: the Back button of three screens, the short names on the
  board tiles (Any, Forward, Share...) and the line "Grand Prix of Knowledge" on the board.
- 441 unit tests and 54 browser tests passing.

## Day 17
- **The grade and difficulty are always on screen** during a game: at the top of the side panel and on every
  question card (for example "🎓 7th grade" and "Normal", with a color for each difficulty).
- **Hall of Fame as a PDF**: a "📄 Download as PDF" button on the Hall of Fame screen saves the game and practice
  lists as a PDF file, in the language of the screen, ready to keep or print. The PDF is made in the browser by a
  small writer of our own (`src/web/pdf.ts`), with no new library.
- **Board**: near the end of the board, Any subject now comes before Go Forward. Before, that Go Forward moved the car
  only one square, to the Any subject square just after it; now it drives round past Start to the first one.
- **Bigger Start and Any subject squares**: one and a half times as long, a little wider than the track, and raised
  like blocks. Start has the five red start lights, which come on one by one and go out, over a waving checkered
  flag. Any subject has a star that spins in 3D inside a turning rainbow ring, with sparkles.
- **The pit lane**: above the KNOWHOLD sign, seen from above, two F1 cars drive into the pit lane, stop at their box,
  the crew changes the four tires, the light turns green and the cars drive back to the race.
- The moving pictures are small canvases over the board, drawn about 30 times a second by one loop. The loop stops
  while the dice roll, a car drives, or a question or Quick game is open (a first version with CSS animations made
  the browser tests twice as slow). Options has a new switch to turn them off; with reduced motion they hold still.
- **More Spanish and French questions**: 6,500 in each language now (before, 2,800). Every grade at normal (the
  last 300 for 9th to 12th grade) and at hard, and 1st to 5th grade at genius. Genius for 6th to 12th grade is still
  in English only. Six translations were reworded because the right answer showed in the question, and 138 because
  they had the same text as a translation in another grade (the full test run caught them). All are drafts
  that a person who speaks the language should review.
- New screenshots in the README, and new player's guides (PDF) in the three languages.
- 451 unit tests and 54 browser tests passing.


## Day 18
- **Installing without a command line.** A desktop version for families: a small program (the launcher, written in
  Go, `desktop/launcher`) holds the whole game, serves it to the computer itself and opens it in an app window of
  Edge or Chrome. On Windows it has an icon in the tray (open the game, the player's guide, quit), and it closes by
  itself a minute after the game window is closed. `npm run installers` makes the packages in `dist/installers/`:
  a Windows installer (English, Spanish or French, no administrator needed, Start menu and desktop icons, uninstall
  from Settings) and a portable program, a Mac app for Apple Silicon and Intel, and Linux `.deb` and `.tar.gz`
  packages (also for the Linux of a Chromebook). The Windows installer, the tray icon and its menu were tried in
  Wine. See docs/DESKTOP.md.
- **An app icon** (a race track round a K, with a gold star), in every size and format, made from two drawings.
- **The installable web app**: a manifest and a service worker, so Chrome, Edge and Chromebooks can install the game
  and it starts without the internet; Home shows an "Install the app" button when the browser offers it. GitHub
  workflows: checks on every push, the packages for every version tag (signed when certificates are added), and the
  web version on GitHub Pages. The web build now goes to `dist/web/`.
- **Every square moves now and then**: a short scene of its own picture (the painting swings, the pages turn, the
  ball bounces, the chalk writes the answers, the globe turns, the DNA twists, the electrons orbit, the stopper
  pops, the heart beats, the flame flickers, the stopwatch hand goes round, the arrows dash off, the coins spin).
  About four at a time, and a square also plays when the pointer comes over it.
- **The square magnifier**: with the mouse over a square (or a tap on a tablet), a card shows the square bigger: what
  it is, its owner and level, and what a visitor pays for 0 to 5 right answers.
- **Questions never come back too soon**: a saved game continued later, or two games and a practice in turn, now
  share one list of the questions asked, and when a subject has been asked all through, the new round starts with
  the questions asked longest ago. (Before, the last questions of a round could come straight back.)
- **The player's guide PDF**: the contents link to every part, with page numbers; every part ends with a link back
  to the contents; PDF readers show the parts as bookmarks.
- `scripts/check_questions.py`: a table of how many questions each language has for each grade and difficulty.
- **Every question in Spanish and French**: the last 1,800 genius questions (6th to 12th grade) are translated, so
  each language now has all 8,300 questions, the same as English. A few dozen translations were reworded because they
  had the same text as a translation in another grade. One English question had a wrong year (George Kennan's Long Telegram
  was sent in 1946, not 1947). All translations are drafts that a person who speaks the language should review.
- 479 unit tests and 63 browser tests (59, and 4 performance checks) passing.


## Day 19
- **Knowhold on phones and tablets.** The game already worked in a phone's browser; now it can live on the home
  screen like any other app.
  - **Android and Chromebooks**: Chrome's "Install app" (already there) — and, for a phone with no internet at
    all, an app file of its own: `npm run android` makes `dist/installers/Knowhold-<version>-android.apk`
    (about 20 MB). The app (`mobile/android`, about 400 lines of Java) is a window around the same web game,
    with the whole game inside it. It asks for **no permissions**: the game's files are served to the window
    from inside the app, at an address Google keeps for this, so nothing ever goes out to the internet, and
    Android keeps the saved games the way a browser does. The player's guide (PDF) opens with a reader of the
    phone, saved games can be sent on, and the screen is kept awake while the game is open.
  - **iPhone and iPad**: Safari has no install button, so Home now shows an "Install the app" item that tells
    the player the three steps (Share > Add to Home Screen). `mobile/ios` has a small app (Swift, about 150
    lines) for anyone with a Mac and Xcode, with the steps written out.
  - The page keeps clear of a phone's rounded corners, notch and home bar (`viewport-fit=cover` and the safe
    areas in the CSS), a tap acts at once, and there is no pull-to-refresh or blue flash on a tap.
  - A file the game makes (the Hall of Fame as a PDF, a saved game) is handed to the phone in the apps, and
    downloaded as before in a browser.
- `npm run android` builds with Android Studio's tools when they are there (Gradle), and also without Android
  Studio, with `aapt`, `d8`, `zipalign` and `apksigner`. The app is signed with a key kept in
  `dist/android-key/`; the workflow can use a key of your own for Google Play.
- docs/MOBILE.md tells families how to install it on each kind of phone, and the help and the player's guide
  have a new part, "On a phone or a tablet", in the three languages.
- `tests/mobile.test.ts` checks the app's files agree with each other and that the page is made for a phone;
  `e2e/mobile.spec.ts` plays the game in a browser from the very files that go into the app, asked for by the
  same rules the app uses. A real phone is still the only way to try the window, the back key and the sharing.
- 488 unit tests and 64 browser tests (60, and 4 performance checks) passing.


## Day 20
- **The Mac app is signed "ad hoc"**, the way `codesign --sign -` does on a Mac, so an Apple Silicon Mac does
  not call it "damaged": it only asks once to allow it (System Settings > Privacy & Security > Open Anyway).
  `npm run installers` does this with rcodesign, which runs on Windows and Linux too; without it the app is
  zipped unsigned and the GitHub workflow signs it on a Mac. README.txt has the steps for macOS 15.
- **iPhone and iPad**, `npm run ios`:
  - `Knowhold-<version>-iphone.mobileconfig`, a home screen profile: one file to send to every iPhone of the
    family, which puts the Knowhold icon on the home screen (the same as Safari's Add to Home Screen).
    An iPhone app cannot be installed from a file; this is the nearest thing Apple allows.
  - `Knowhold-<version>-web.zip`, the game as web files for any https website (the profile can point to it with
    `KNOWHOLD_URL`).
  - A ready Xcode project, `mobile/ios/Knowhold.xcodeproj`, with the app icon: on a Mac, open it, choose an
    Apple ID as the team, and press Run.
- The GitHub workflow makes the profile and the web files with the Android app for every version.
- 492 unit tests and 64 browser tests (60, and 4 performance checks) passing.


## Day 21
- **Linux and Chromebooks.** The `.deb` and `.tar.gz` packages, for Intel/AMD (amd64) and ARM (arm64).
  - On a Chromebook, the launcher now sees that it runs in the Chromebook's Linux and always opens the game in
    the Chromebook's own Chrome (before, a Chromium installed in Linux would have been used first).
  - The packages only *suggest* a Chromium browser instead of recommending it, so installing Knowhold never
    pulls in a big browser download (on Ubuntu, Chromium is a snap; on a Chromebook it is not needed at all).
  - README.txt has the Chromebook steps: turn on Linux, pick amd64 or arm64, double-click the `.deb` in the
    Files app, and what to do if Chrome cannot reach the game (port forwarding for 41713).
  - Tried here: the launcher test in a browser, `install.sh` from the `.tar.gz`, and the ARM program started
    under an ARM emulator (QEMU) and serving the game. A real Chromebook is still to be tried.


## Day 22
- **The Knowhold Database Administrator** (`knowhold_db_manager.exe`), a program to look after the questions
  without opening JSON files. It is one file with nothing to install: a small Go program that opens its own
  window (an Edge or Chrome app window, like the desktop launcher) and reads and writes the game's files in `data/`.
  - The list of all 24,900 questions (8,300 in each language), with the count shown now and filters with their
    own counts: language, difficulty, subject, grade (a question for 3rd to 5th grade shows in 4th grade), checked
    by a person or not, and warnings. A search that does not mind accents, sorting and pages.
  - Add, change, copy and delete a question, with every field. While typing, it checks the question with the same
    rules as the game (the Go checks are a copy of `questions.ts` and `questionChecks.ts`), shows the warnings,
    makes the id in the game's pattern, and shows the question the way players see it. A copy of an English
    question put into Spanish or French becomes its translation.
  - Several questions at once: delete, or mark as checked.
  - **Import** a CSV file (Excel, LibreOffice or Google Sheets, with commas or semicolons, in any usual encoding)
    or a JSON file. Every row is checked on its own: the good ones are added, the others skipped, and the report
    says why for each row ("the answer is not one of the choices", "the same question is already in the
    database: ..."). It can also only check, or replace questions with the same id. **Export** as CSV or JSON,
    and a CSV template with examples.
  - **Grades**: add grades such as "College IT, 1st year", with a name in each language, a place in the list,
    its subjects and its Quick Math level.
  - Files are written in exactly the game's layout (a test reads and writes every game file and compares the
    bytes), never half written, and a copy of each file is kept before its first change in a session.
  - Light and dark looks. It also runs on Linux and macOS (`npm run admin` makes all three).
- **Added grades in the game.** The grades are no longer only 1 to 12 and college: `data/grades.json` (empty for
  now) adds more, and the game offers them everywhere a grade is chosen, in the three languages, once they have
  enough questions. The Python table and the checks read the file too.
- docs/DB_MANAGER.md tells how to use it, including the CSV columns; docs/QUESTIONS.md explains `data/grades.json`.
- Tried here: the Go tests (reading and writing every file, the rules, import, grades, the server), the Windows
  program under Wine (it opens the data and answers the window), and `e2e/admin.spec.ts`, which uses the Linux
  program in a browser on a copy of the data.
- 497 unit tests, 69 browser tests (65, and 4 performance checks) and 13 Go tests for the Database Administrator
  passing.
