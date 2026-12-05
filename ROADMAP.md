# Roadmap

Planned work, in order. Each item becomes one or more GitHub issues.

## Phase 0: Foundation
- [x] Repository, MIT license, README
- [x] RULES.md drafted from the handwritten notes
- [ ] Settle the open questions at the end of RULES.md (most are settled by the author; still open: the Hall of Fame ranking order and the grade and difficulty questions)
- [x] Choose the language and project layout for the engine (TypeScript, Vitest)
- [ ] Choose the final project name and check it is not taken

## Phase 1: Rules engine
- [x] Board model (squares, order, laps)
- [x] Dice and movement
- [x] Scoring table and ownership
- [x] Cost formula with levels and same-subject multiplier
- [x] Elimination and win detection
- [x] Unit tests covering every table in RULES.md (cost, levels, points and the Quick points table)
- [x] Balance simulations that anyone can re-run (`npm run balance`)

## Phase 2: Questions
- [x] Question file format (JSON) and validator
- [x] Starter English question set for each subject: 7th grade, 50 per subject at normal, hard and genius (drafts, waiting for review)
- [x] Questions for every grade from 1st to 12th at normal (grades grouped: 1-2, 3-5, 6, 7, 8, 9-12), and Ethics and Religions
- [x] Hard and genius questions for every grade
- [x] 50 questions per subject for every grade at normal, hard and genius (7,800 in all)
- [x] 100 normal questions per subject for 9th to 12th grade (8,300 in all)
- [ ] Easy questions for every grade, and college
- [ ] Load each grade's questions only when needed, to keep the page small
- [x] A "Learn more" text for every question
- [ ] A person reviews the draft questions and their Learn more texts (Religions and Ethics first)
- [x] Tool to check question files, show coverage and write a review sheet (`npm run questions`)
- [x] Loader that picks 5 non-repeating questions per square
- [x] Spanish and French questions at normal for every grade (3,100 each, translated drafts)
- [x] Spanish and French questions at hard for every grade (2,600 each, translated drafts)
- [x] Spanish and French questions at genius for 1st to 5th grade (800 each, translated drafts)
- [x] Spanish and French questions at genius for 6th to 12th grade (1,800 each, translated drafts): all 8,300 questions now in each language
- [ ] A person who speaks Spanish or French reviews the translations
- [ ] Document data sources and licenses
- [ ] Questions for the added grades (college courses)

## Phase 3: Quick games
- [x] Quick Math (made by code for every grade, 4 choices), Quick Countries, Quick Capitals
- [x] Quick game clock: starting time by difficulty, +5 seconds for a right answer, -5 for a wrong one
- [ ] Quick History, Sports Records, Dictionary (need written content)
- [x] Timers (a countdown ring; the game stops at 0 even in the middle of a question)

## Phase 4: Play
- [x] Command-line hot-seat prototype (replaced by the web game and removed)
- [x] Web UI (`npm run web`): board, tests, Quick games with a live clock, teams, saved games, Hall of Fame in the browser
- [x] Graphics: a race-track board with illustrated subjects and race cars, animated dice, effects, phone and tablet layouts, fast drawing without a graphics card
- [x] Browser tests and performance checks (`npm run e2e`)
- [x] Sounds (made in the browser, no sound files) with a speaker switch, and a Settings screen
- [x] Saved games with names, kept as files too
- [x] More languages: every screen text in Spanish and French, chosen at the top of the page or in Options
- [x] Questions already asked are remembered between games and practice
- [x] Help in sections, a player's guide to download (PDF) in each language, and an About screen
- [x] Team mode: 2 to 8 teams, at least two members each
- [x] Board sizes: 40, 80, 120 or another size (20 to 160 squares), with a winding track for big boards
- [x] Negotiation: swaps balanced by levels, and buying a square for 3 times its top cost
- [x] Special squares: Any subject, Go Forward / Go Back, Add / Subtract points (the roll that brought you there)
- [x] Distribute points (Share: that roll × 10 to each other player)
- [x] Each Quick square has its own game
- [x] The grade and difficulty always on screen during a game
- [x] Hall of Fame as a PDF to download
- [x] Bigger, moving Start and Any subject squares, and F1 pit stops in the pit lane above the sign
- [x] A little scene of its own picture on every other square, now and then
- [x] The square magnifier: a square's owner, level and costs when the pointer is over it (or it is tapped)
- [x] Questions never repeat before every question of their subject has been asked, across games, saved games and practice
- [x] Below zero: sell squares to the other players at 150 points a level; if nobody buys, you are out

## Phase 4b: Installing
- [x] Desktop launcher with the whole game inside (Go): app window in Edge or Chrome, tray icon on Windows, closes by itself
- [x] Windows installer (NSIS, no administrator needed) and portable program; macOS app (Apple Silicon and Intel); Linux .deb and tar.gz
- [x] App icon in every size; installable web app (manifest and service worker) that plays offline, for Chromebooks and tablets
- [x] Phones and tablets: the web app on a home screen (Android, iPhone and iPad), a screen that keeps clear of the notch, and an Android app file (npm run android)
- [x] GitHub workflows: checks on every push, the packages for every version tag (computers and Android), the web version on GitHub Pages
- [ ] Google Play and the App Store (both need an account and a yearly fee), or at least a signed app bundle
- [x] iPhone and iPad: a home screen profile (.mobileconfig), the game as web files, and a ready Xcode project (npm run ios)
- [x] The Mac app signed ad hoc on any computer (rcodesign), so Apple Silicon Macs open it
- [ ] The iPhone app built and tried on a real phone (it needs a Mac with Xcode)
- [ ] Code signing certificates for Windows and macOS (the workflow is ready for them), so no warning shows when installing
- [ ] Publish the first release (tag v0.1.0) and turn on GitHub Pages
- [ ] Updates: tell the player when a new version is out

## Phase 5: Training, tests and Hall of Fame
- [x] Training mode (no stakes): Practice in the web game, with 10, 20, 50 or any number of questions and a clock
- [x] Practice Hall of Fame: the fastest perfect rounds
- [x] Home menu: New game, New practice, Saved games, Hall of Fame, Options, Help, About, Quit
- [ ] Timed tests (for example 50 Art questions)
- [x] Hall of Fame (kept in the browser)
- [ ] Optional online Hall of Fame
- [ ] Server-side timing if an online board is added

## Ideas for later
- More subjects and languages
- Question packs contributed by others
