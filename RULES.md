# Knowhold: Rules (draft v0.1)

> Working title: **Knowhold** (earlier working title: "Sage").
> Source: handwritten design notes dated 1/8/26, pages 1 to 8 in [`docs/design-notes/`](docs/design-notes/).
> Items marked **TBD** are not settled yet. Items marked **Proposal** are suggestions, not decisions.
> Notes marked **Prototype** say what the current version of the game does until a TBD is settled; they are not decisions.
> This file is the single source of truth for the rules engine. When a rule changes, change it here first.

## 1. Overview

Knowhold is a trivia board game with property-style ownership. Players (or teams) roll a dice, move around a track, and land on subject squares. They answer questions to earn points and to **own** squares. When someone lands on a square owned by another player, they pay a cost, but every correct answer reduces it. Knowledge, not luck, decides how much you pay.

## 2. Setup

- 2 or more players, or 2 or more teams with at least two members each (see section 9).
- Every player or team starts with **500 points**.
- Every lap around the board earns **+50 points**, once per lap. A lap is completed by landing on or passing Start. Moving backward never removes a bonus and never pays the same lap twice.
- Before the game the players choose the **grade** (1st to 12th), the **difficulty**, the **board size** (section 3)
  and the number of turns.
  The grade decides which subjects are on the board (section 3, "Subjects by grade").

## 3. Board (page 1)

The board is a closed track. Squares:

| Square | Type |
|---|---|
| Start | Start / lap marker |
| Art, History, Sports, Math, Geography, Biology, Physics, Chemistry, Ethics, Religions | Subject squares (can be owned) |
| Any | Any subject square: the player chooses the subject (see below). Cannot be owned. |
| Quick | Quick game square, cannot be owned. Each Quick square has its own game (section 7). |
| Forward / Back | Special squares (section 8) |
| + Points / − Points / Share | Special squares (section 8) |

The board has **40 squares** to start, stored as data in [`data/board.json`](data/board.json) so the size and order are easy to change. The first 11 squares follow the sketch on page 1; the rest are a first arrangement. Composition: 1 Start, 24 subject squares, 3 Any, 3 Quick, 2 Forward, 2 Back, 2 Add points, 2 Subtract points, 1 Distribute points. Near the end of the board, Any subject comes before Go Forward, so that Go Forward drives round past Start to the first Any subject square instead of moving just one square (decided by the author).

**Board size (decided by the author):** before the game the players choose a board of **40** (the normal board),
**80** or **120** squares, or another size.

- **Proposal (used by the game):** a bigger board repeats the 40 squares in the same order, so it has the same mix
  of squares: 80 squares have 48 subject squares, 6 Any, 6 Quick and so on. There is still only one Start (the
  repeated Start becomes a subject square). "Other" allows 20 to 160 squares; a smaller board uses the first squares
  of the normal board.
- The normal board is drawn as the race circuit. Bigger boards are drawn as a winding track that goes back and forth
  across the page.
- A bigger board means a longer way round: fewer lap bonuses, more squares to claim, and fewer players going out
  (see docs/BALANCE.md).
- Each board size has its own lists in the Hall of Fame (section 11).

### Any subject square

**Decided (author):** the player **chooses any subject** and answers 5 questions in it. The square cannot be owned.
The points are high, and so is the risk:

| Correct | Points |
|---|---|
| 0 | −400 |
| 1 | −200 |
| 2 | 0 |
| 3 | +100 |
| 4 | +200 |
| 5 | +400 |

Points taken away work like a cost: a player who cannot pay them is out (section 10).
The player chooses among the subjects that are on the board in this game.

### Subjects by grade

**Decided (author):** younger grades play with fewer subjects, older grades with more, and two new subjects are added:
**Ethics** (manners and doing the right thing: saying thank you and you're welcome, helping older people, giving your
seat to a pregnant woman, being honest and fair; the Six Pillars of Character: trustworthiness, respect,
responsibility, fairness, caring and citizenship) and **Religions** (respectful, positive knowledge about the world's
religions: holidays, holy books, founders, places of worship and shared teachings like the Golden Rule).

**Proposal (used by the game for now):** which subjects each grade has.

| Grades | Subjects |
|---|---|
| 1st and 2nd | Art, Sports, Math, Geography, Biology, Ethics, Religions (7) |
| 3rd to 5th | the same, plus History and Physics (9) |
| 6th to 12th | all ten: Art, History, Sports, Math, Geography, Biology, Physics, Chemistry, Ethics, Religions |

- **Options** "Allow ethics" and "Allow religions" turn those subjects on or off. Both are **on by default** (decided by the author).
- The board keeps its special squares in place. Its 24 subject squares are filled with the game's subjects in turn,
  so with 10 subjects each one has 2 or 3 squares, and with 7 subjects each has 3 or 4.
- A subject is only used when it has enough questions for the grade and difficulty (5 at least), and a game needs at
  least 4 subjects. So a grade can be played as soon as a few of its subjects have questions.

## 4. A turn (page 2)

1. Roll a dice (1 to 6).
2. Move forward that many squares.
3. Resolve the square you land on.

## 5. Subject squares

### 5.1 Landing on an unowned square

Answer **5 questions** of that subject. Points earned depend on correct answers. These are the balanced default numbers; the original notes used 0, 10, 20, 30, 60 and 100 (kept as `ORIGINAL_RULES` in the engine). See [docs/BALANCE.md](docs/BALANCE.md).

| Correct | Points | Ownership |
|---|---|---|
| 0 | 0 | none |
| 1 | 5 | none |
| 2 | 10 | none |
| 3 | 15 | none |
| 4 | 30 | claim the square (level 1) |
| 5 | 50 | claim the square (level 1) |

**Decided (author):** 4 or 5 correct claim the square for the first time, at level 1. Every level above that needs **all 5 correct** (section 5.2).

### 5.2 Landing on your own square (levels)

You may take the test again.

- Levels run from **1 to 20** (decided by the author; the notes started with 3).
- **All 5 correct:** you **choose** one of two (decided by the author):
  - **upgrade**: the square goes up one level, and you get **no points**; or
  - **points for the level**: you keep the level and get **level × 50 points** (level × 100 with the original numbers).
    **Proposal:** "points based on the level" is read as level × the points for 5 correct. To be balanced.
  - At level 20 there is nothing to upgrade, so you get the points.
- **Fewer than 5 correct:** you get the points from the table in 5.1 ("he was lucky"), and the level stays (decided by the author).

### 5.3 Landing on another player's square (cost)

**Decided (author):** what the visitor pays is called the **cost** (earlier drafts called it "rent").

Answer 5 questions of that subject. Let **D(c)** be the cost reduction for `c` correct answers (0, 10, 20, 30, 60, 100), and `L` the level of the square. The reduction is not the same table as the points earned: the points were lowered in the balanced default, the cost reductions were not.

```
cost = L × (100 − D(c))
```

| Correct | Level 1 | Level 2 | Level 3 |
|---|---|---|---|
| 0 | 100 | 200 | 300 |
| 1 | 90 | 180 | 270 |
| 2 | 80 | 160 | 240 |
| 3 | 70 | 140 | 210 |
| 4 | 40 | 80 | 120 |
| 5 | 0 | 0 | 0 |

- If the visitor answers all **5 correctly**, they pay 0 and the square **loses one level**. A level 1 square loses its owner and becomes free; any other level L drops to L − 1.
- The table shows levels 1 to 3; the same formula continues up to level 20 (for example level 10 with 0 correct: 1,000).
- The cost is paid to the owner (decided by the author).
- On someone else's square the visitor earns **no test points**: the correct answers only reduce the cost. Only 5 out
  of 5 pays nothing, and then the square loses a level (decided by the author).

### 5.4 Owning several squares of the same subject (pages 6 and 7)

When a visitor lands on a square whose owner holds more squares of the same subject, the cost is multiplied:

```
cost = L × (100 − D(c)) × min(N, 3)
```

where `N` is the number of squares of that subject the owner holds, and `L` is the **lowest level** among those squares (not the level of the square landed on).

Examples from the notes (owner has three squares, lowest level 2, so base 200 and multiplier 3):

| Correct | Calculation | Cost |
|---|---|---|
| 0 | 200 × 3 | 600 |
| 1 | (200 − 20) × 3 | 540 |
| 2 | (200 − 40) × 3 | 480 |
| 3 | (200 − 60) × 3 | 420 |
| 4 | (200 − 120) × 3 | 240 |
| 5 | 0 | 0 and the square loses one level |

Owner with lowest level 3 and three squares: 900, 810, 720, 630, 360, 0.

Pages 6 and 7 agree on the base: page 6 says "adjusted to the lowest level (if 2 are at level 3 and 1 at level 1 it will be tripled with base 100)", and page 7 says "if 2 at level 3 and 1 at level 2 the base will be 200".
On 5 correct, **the square landed on** loses one level: page 7 lands on the level 2 square ("remove one level to level 1") and, in the second example, on a level 3 square ("remove one level to level 2"). The other squares keep their levels.

## 6. Negotiation (page 6)

Players can negotiate for owned squares, but deals must be balanced, and **the levels decide** (decided by the author).
There are two kinds of deal, and both players must agree.

- **Swap squares for squares.** The total level given must equal the total level received. Example: a level 3 square
  for a level 2 square and a level 1 square of the other player. After the exchange the squares **keep their levels**
  and belong to the other player.
- **Buy a square for points.** The price is **three times the maximum value of the square**: level × 100 × 3, so a
  level 1 square costs 300 points, level 2 costs 600, level 5 costs 1,500. The buyer pays the owner. This lets a smart
  player sell a square for points that raise their score.

**Proposal (used by the game for now):**
- A deal is proposed by the player whose turn it is, **before rolling**, and the other player accepts or refuses.
- The buyer must have enough points (a purchase cannot take you below zero).
- The maximum value is the cost for one square with 0 correct answers (level × 100); the same-subject multiplier
  (section 5.4) does not change the price.

## 7. Quick squares (pages 4 and 5)

Quick squares **cannot be owned**. All Quick games use the same format and the same points table.

**Quick Math** is a speed game (decided by the author): 10 questions. If the time runs out, the player scores 0
points and the game stops.

**Time (decided by the author, to be balanced after testing):** the clock starts at **30 seconds for all 10 questions**.
Every **right** answer **adds 5 seconds** and every **wrong** answer **takes 5 seconds away**. The questions are
**multiple choice with 4 options**, because picking is quicker than typing.

The starting time depends on the **difficulty** chosen for the match (decided by the author; the values are a
**proposal**): easy 40 s, normal 30 s, hard 25 s, genius 20 s. The other Quick games scale the same way from their
own times (for example Quick History: 160, 120, 100 and 80 seconds).

| Solved | Points |
|---|---|
| 10 | 200 |
| 9 | 150 |
| 8 | 100 |
| 7 | 80 |
| 6 | 60 |
| 5 | 50 |
| 4 | 40 |
| 3 | 30 |
| 2 | 20 |
| 1 | 10 |
| 0 | 0 |

Other Quick games (same format):

| Game | What the player does | Time |
|---|---|---|
| Quick Countries | Shown a country name, picks the correct continent | same as Quick Math |
| Quick Capitals | Shown a capital, picks the country it belongs to | same as Quick Math |
| Quick History | Picks the correct year of a historical event | 2 minutes |
| Quick Sports Records | Shown a record, picks who set it (example: most home runs in a season, 73, Barry Bonds) | 2 minutes |
| Dictionary term identification (page 8) | Shown a definition, picks the word from 5 choices (verbs or objects will be defined) | 3 minutes, 10 questions |

All Quick games use the same clock rule: a starting time, +5 seconds for each right answer, −5 seconds for each wrong one.

**Harder with the difficulty, and as the game goes on (decided by the author; how is a proposal):**
- Quick Math: the difficulty chooses the level of the problems: easy uses the grade before, normal the grade, hard
  one grade beyond and genius two grades beyond (for example 3rd grade easy adds and subtracts, 3rd grade genius
  multiplies and divides). The last 3 of the 10 questions come from one level higher still.
- Quick Countries and Quick Capitals: a share of the questions comes from the hardest group of countries allowed for
  the grade: 1 of 10 on easy, 3 on normal, 5 on hard and 7 on genius. The easier countries come first.
- The starting time is shorter for harder difficulties (see above).

**Each Quick square has its own game (decided by the author).** The board shows the game on the square
("Q. Math", "Q. Countries", "Q. Capitals"). **Proposal (used by the game):** the Quick squares take the games that
exist so far in turn, in board order: on the normal board the first Quick square is Quick Math, the second Quick
Countries and the third Quick Capitals. On a bigger board the order starts again. New Quick games join the turn when
they are made.
Quick Math questions are made by code for the grade, with 4 choices; Quick Countries offers all six continents, and Quick Capitals offers 4 countries.

## 8. Special squares (page 6)

- **Go Forward**: the car drives to the **next Any subject square** ahead, and the player takes its test (decided by the author).
  Passing Start on the way earns the lap bonus.
- **Go Back**: the car drives back to the **previous Any subject square**, and the player takes its test (decided by the author).
- **Add points**: the die roll × **20** points are added (decided by the author; the notes said × 30).
- **Subtract points**: the die roll × **20** points are taken away. Going below zero works like any other payment (section 10).
- On both, the roll that counts is **the roll that brought the player to the square** (decided by the author). There
  is no second roll: the player takes or pays the points with one button.
- **Distribute points** (Share): the player **gives the roll × 10 points to each other player** still in the game
  (decided by the author: our proposal was accepted). For example a 4 with three other players: 40 each, 120 in all.
  Like Add and Subtract points, the roll that brought the player there counts (our reading, to match).
  Going below zero works like any other payment (section 10).

Two ideas on page 6 ("you learn trigonometry" and "you finished a certification") are marked "No" in the notes and are **not** part of the rules.

**Prototype:** every move of a car has an engine sound while it drives and brakes when it stops (decided by the
author). The Go Forward and Go Back drives are slower than a normal move (section 13).

## 9. Teams (page 8)

The game can be played in teams (decided by the author): **any number of teams (at least 2)**, and **every team has
at least 2 members**. **Prototype:** the game allows up to 8 teams, like up to 8 players.

- Players take turns alternating between the teams. Example: Team 1 is Alex, Cora, John and Team 2 is Ed, Sean, Joan, so the turn order is Alex, Ed, Cora, Sean, John, Joan.
  With three teams the turns go team 1, team 2, team 3, team 1, and so on, and inside each team the members take turns.
- Any member of the team may suggest the answer, but the **input is made by the player whose turn it is**.
- A team has one shared point total, and is eliminated as a whole.
- **Prototype:** the turn limit counts turns per team.

## 10. Elimination and winning

- **Going below zero (decided by the author):** a player whose points drop below zero and who owns squares **sells
  squares to the other players**, like a deal (section 6) but at a **fixed price: half the invested points, 150 points
  per level** (level 1: 150, level 2: 300, level 3: 450). The buyer must agree and must have the points. The square
  keeps its level and now belongs to the buyer. The player sells one square at a time until they are back at zero
  or above. The payment that caused it is paid in full.
  - The player chooses the square and the player to offer it to. A player who says no is not asked again for that
    square.
  - **If nobody buys** (nobody wants to, or nobody has the points), the player **is out**: their other squares become
    free (decided by the author).
  - "Invested points" is the deal price of the square (level × 100 × 3), so half of it is 150 per level (our reading,
    accepted by the author).
  - **Proposal:** "back to a positive value" is read as **zero or more**, as elsewhere in the rules only below zero is out.
- If selling all their squares could not bring them back to zero, the player is out at once, without selling.
  They **lose all their squares**: all ownership and all levels are removed and the squares become **free**. They pay
  what they had; the rest is **forgiven**.
- **Who is last:** players who are out come after the players still in the game. Among them, **the first one out takes
  last place** (decided by the author).
- Play continues until only one player or team remains. That player or team **wins**.
- **Turn limit:** before the game the players choose how many turns each will get (presets 40, 80 or 120, or any number). The game ends when every player still in it has used their turns, or earlier if only one player is left. At the turn limit the player with the most points wins; a tie is broken by the total level of owned squares; if still tied, the game is a draw. A lap limit is not used, because a fast player and a slow player would finish at very different times.


## 11. Training, tests and the Hall of Fame (summary of sheets not yet transcribed)

The author has additional sheets (not yet available) covering training sections, tests and a Hall of Fame (HOF).

- **Training:** practice questions by subject with no points at stake.
- **Practice (decided by the author):** the player types a **nickname** and chooses **10, 20 or 50 questions, or
  another number** (1 to 100 in the prototype). While practicing, the screen shows the player's name, the question
  number ("Question 3 of 10"), how many questions are left, and a **clock**. Practice has its own **Hall of Fame for
  speed**: only a **perfect round** (every answer right) can get on it, and the fastest time wins. One list for each
  subject (or all subjects mixed), grade, difficulty and number of questions.
  **Proposal:** the clock stops while the right answer is shown (and while Learn more is open), so it measures the time
  spent answering, not reading. A round cannot be longer than the questions the subject has (50 at the moment). Quick
  games keep their own clock and are not on the Practice Hall of Fame. Each list keeps its best 10; an equal time keeps
  the earlier date first.
- **Tests:** fixed-length tests, for example **50 consecutive Art questions at normal level**.
- **Test HOF** (for the timed tests, not built yet): two categories, **speed to answer** and **accuracy**. The score combines both, with **accuracy weighted more**.
  **Proposal:** `score = 0.7 × accuracy + 0.3 × speed`, where accuracy is correct ÷ total and speed is the average time per correct answer compared with a par time for the difficulty, limited to 0 to 1. The weights go in a config file.
- **Grades and difficulty:** questions are written for a school grade (1st to 12th, then college) and one of four difficulties: easy, normal, hard, genius ("genius" was called "hardest" in the first drafts). Grade and difficulty are chosen before the game, like the turn limit. See [docs/DIFFICULTY_AND_HALL_OF_FAME.md](docs/DIFFICULTY_AND_HALL_OF_FAME.md).
- **Game HOF:** one board for each combination of **number of players** (or teams), **turn limit** and **difficulty**, so a win on genius is recognised separately from a win on easy. A board of another size than 40 squares gets its own lists too. The grade is stored with every entry. **TBD:** ranking order (final points first, then fewer turns, is the current proposal).
- **Hall of Fame as a PDF** (decided by the author): the Hall of Fame screen has a "Download as PDF" button. The PDF
  has the game lists and the practice lists, in the language of the screen, with the date it was made.
- The HOF stores only nicknames, scores, modes and dates. No emails or real names.
- **Prototype:** training mode (Practice in the web game), the Practice HOF and the game HOF (kept in the browser on each computer) are built. The winner of each finished game is recorded; a tie records nothing. Each board keeps its best 10, and team games have their own boards.

## 12. Open questions (collected)

1. ~~Exact board size and square order.~~ Decided: 40 squares to start, in data/board.json.
2. ~~Does the "Any" square let the player choose the subject?~~ Decided: yes, with points from −400 to +400 (section 3).
3. ~~Which Quick game is played on the Quick square?~~ Decided: each Quick square has its own game (section 7).
4. ~~Points for scoring below 5 on your own square.~~ Decided: the points from the claim table (section 5.2).
5. ~~Does the owner receive the cost? Does the visitor also earn the test points?~~ Decided: the owner receives it; the visitor earns no test points (section 5.3).
6. ~~Quick Math timer: total or per question?~~ Decided: 30 seconds in total, +5 per right answer, −5 per wrong answer, depending on difficulty (section 7).
7. ~~Special square details.~~ Decided: Forward and Back go to the next or previous Any subject square; Add and Subtract points are the roll that brought the player there × 20; Distribute points gives that roll × 10 to each other player (section 8).
8. ~~Negotiation rules.~~ Decided: swaps balanced by levels, or buying a square for three times its maximum value (section 6). When deals are allowed is a proposal.
9. ~~Tie-break when two players are eliminated.~~ Decided: the first one out takes last place (section 10).
10. Game HOF ranking order.
11. ~~Stalemate between equally skilled players.~~ Decided: a turn limit chosen before the game (section 10). The final numbers (lap bonus, points earned) are still being balanced, see docs/BALANCE.md.
12. Grades and difficulty: one grade per game or one per player? What does each difficulty mean at each grade? Does difficulty change the points? How many questions to write first? See docs/DIFFICULTY_AND_HALL_OF_FAME.md.
13. Subjects for each grade (section 3): the lists are a proposal. ~~Should Ethics and Religions be on by default?~~ Decided: yes.
14. ~~Selling squares below zero (section 10).~~ Decided: sold to the other players at a fixed price of 150 points a level; if nobody buys, the player is out. Still open: does "positive" mean zero or more (we use zero or more)?
15. ~~Board size.~~ Decided: 40, 80 or 120 squares, or another size (section 3). How a bigger board is filled is a proposal.
16. ~~Teams.~~ Decided: any number of teams, at least 2 members each (section 9).

## 13. Home, Learn more, sound, options, saved games, languages and help

These are not rules of the game, but the author asked for them (decided by the author):

- **Home:** the first button of the top menu, to the left of Game. The Home screen has **New game, New practice,
  Options, Hall of Fame, Help and Quit** (and Saved games, and About). Anyone can go there during a game and come back with
  "Continue the game": the game is not stopped. **Proposal:** Knowhold opens on Home. Quit says goodbye and keeps the
  game in the browser, so it can be continued next time (a web page cannot always close its own tab).
- **Individuals or teams:** the New game screen offers "👤 Individuals" (everyone plays for themselves) or "👥 Teams".

- **Learn more:** after answering a question, right or wrong, a "Learn more" button (key L) opens a window with a few
  sentences about the answer: who, when, where and why, with dates and details. It works in games and in practice.
  While the window is open, the game waits.

- **Sound** is on by default. The speaker button at the top of the page (like the one next to a computer's clock)
  turns it off and on; the Options screen has the same switch.
- Sounds: the dice rolling, a race car engine and brakes **every time a car moves**, **applause and confetti for 5 out
  of 5**, and a disappointed crowd ("ohhh") for **0 out of 5**. Also coins for Add points and a falling "wah-wah" for
  Subtract and Share points (**Proposal**), and applause for 10 out of 10 in a Quick game or the winner of the game (**Proposal**).
- **Options** (called Settings before): the language, sound, the moving pictures on the board (**Proposal**: on by
  default; they can be turned off on a slow computer or to save battery), "Allow ethics", "Allow religions".
- **The grade and difficulty on screen** (decided by the author): during a game, the grade and the difficulty are
  always shown, at the top of the side panel and on every question card.
- **The look of the board** (decided by the author): the Start and Any subject squares are bigger than the others,
  raised like blocks, with moving pictures: on Start the five start lights come on and go out and the checkered flag
  waves; on Any subject a star spins in 3D. Above the KNOWHOLD sign, F1 cars seen from above drive into the pit lane,
  the crew changes the tires, and the cars drive back to the race. **Proposal:** the pictures hold still while the
  dice roll, a car drives, or a question is open.
- **Saved games:** a game can be saved under a name and loaded later, and a saved game can be kept as a file (to move
  it to another computer) and opened again. **Proposal:** saving is allowed at the start of a turn, before the roll.
  The game in progress is also kept automatically, so closing the page loses nothing.

- **Languages** (decided by the author): English, Spanish and French. The language is chosen at the top of the page or
  in Options; the first time, the game uses the language of the browser. Every text on the screen changes at once.
  **Proposal:** the questions follow the language too. A grade and difficulty are offered in a language only when it
  has enough translated questions (today: every grade at normal in Spanish and French). A game or practice keeps the
  language of its questions until it ends, even if the menu is changed; the screen texts change right away.
- **Questions already asked** (**Proposal**): the browser remembers the questions it has asked, across games and
  practice, and new games ask the others first. When every question of a group has been asked, that group starts over.
- **Help:** the Help screen has numbered sections with a table of contents (what Knowhold is, starting a game, a turn,
  the squares, Learn more, Quick games, deals, below zero and the end, practice, the Hall of Fame, saving and options,
  keys, and a page for parents and teachers). **Proposal:** a player's guide with pictures of the game can be
  downloaded as a PDF, one for each language.
- **About** (decided by the author): the name of the game, the author, the MIT license and the address of the code,
  and a dedication: "To my beautiful daughter, with all my love" ("A mi hermosa hija, con todo mi amor", "À ma
  merveilleuse fille, avec tout mon amour").
