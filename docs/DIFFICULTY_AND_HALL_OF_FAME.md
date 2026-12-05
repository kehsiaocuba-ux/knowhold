# Grades, difficulty and the Hall of Fame (design, draft)

Knowhold is made for kids to play with their friends, and to make school learning more fun and more of a challenge.
So the questions follow the school grade, and the Hall of Fame (HOF) recognises how hard the game was.
This page is a draft: items marked **TBD** are still to be decided.

## Grades

Questions are written for a school grade: **1st to 5th grade** (elementary), **6th to 8th** (middle school),
**9th to 12th** (high school), and **college** as the highest level. In code: `Grade` in
[`src/engine/levels.ts`](../src/engine/levels.ts).

The kind of knowledge should match the age, not only the difficulty. How each subject changes from grade to grade
will be written down in detail later (**TBD**).

## Difficulty

Four levels, from easiest to hardest: **easy, normal, hard, genius**. "Genius" is the top of the line (it was called "hardest" in the first drafts).

Proposed meaning (**TBD**, to be refined for each grade):

| Level | Meaning |
|---|---|
| easy | Review of earlier material and simpler questions |
| normal | What the grade is expected to know |
| hard | Beyond the grade, needs real understanding |
| genius | The top of the line: a real challenge for the grade |

### Quick Math and the Quick geography games (proposal, built)

Quick Math is made by code. Each grade has its own kinds of problem, for example adding and taking away within 20 in 1st grade, adding within 100 in 2nd grade,
negative numbers and one-step equations in 7th, logarithms and factorials in 12th, derivatives in college.
The difficulty moves the level: **easy** uses the grade before, **normal** the grade, **hard** one grade beyond,
**genius** two grades beyond. The last 3 of the 10 questions come from one level higher, so every Quick game gets
harder as it goes. Quick Countries and Capitals use better-known countries for younger grades
(tier 1 up to 4th grade level, tiers 1 and 2 up to 8th grade level, then all); the harder the difficulty, the more
questions come from the hardest tier allowed (1, 3, 5 or 7 of 10), and the easier countries come first.

### How the 7th grade questions were written

- **normal**: what a 7th grader is expected to know (for example the parts of a cell, the Renaissance, one-step equations).
- **hard**: beyond the grade, needing real understanding or wider knowledge (about high-school level).
- **genius**: a real challenge: advanced or specific knowledge, still with one clearly right answer and nothing that changes over time.

### Quick game time by difficulty (decided by the author; the numbers are a proposal)

The Quick clock starts at 30 seconds for 10 questions at normal, adds 5 seconds for each right answer and takes 5
away for each wrong one. The starting time changes with the difficulty: easy 40, normal 30, hard 25, genius 20 seconds.

## What is chosen before a game

Before the game, the players choose, like the turn limit:

- the **grade** (one for the whole game to start with),
- the **difficulty**,
- the **turn limit** (40, 80, 120 or a custom number).

All three are stored in the game state so the Hall of Fame can record them.

**TBD:** friends in different grades. The engine could pick questions by the grade of the player whose turn it is
(one grade per player instead of one per game).

## Hall of Fame

The aim: someone who wins on **genius** should be recognised for it ("they did it on genius"),
and easy games should not compete with hard ones, because points are easier to get on easy.

- **One board for each combination of number of players, turn limit and difficulty.**
- The **grade** is saved with every entry and can be used to filter a board.
- Difficulty does **not** change the points. A harder level gets its own board, so there is no multiplier to argue about.
- An entry holds: nickname, grade, difficulty, number of players, turn limit, final points, turns played,
  how the game ended (bankruptcy or turn limit), and the date.
- Ranking inside a board: final points first, then fewer turns (**TBD**, current proposal).
- Built (kept in the browser, on each computer): each board keeps its best 10 entries; the winner of each finished game is
  recorded (a tie records nothing); team games get their own boards ("3 teams, 40 turns, normal"), and so do boards of another size than 40 squares ("2 players, 40 turns, normal, 120 squares"). All three are proposals.
- **Practice Hall of Fame** (decided by the author, built): the fastest **perfect** practice rounds. One list for each
  subject (or all subjects), grade, difficulty and number of questions (10, 20, 50 or another number). An entry holds:
  nickname, subject, grade, difficulty, number of questions, time and date. Fastest first; each list keeps its best 10.
- The timed tests (for example 50 Art questions, not built yet) get the same treatment: one board per difficulty,
  with the speed and accuracy categories described in RULES.md section 11.

## Writing the questions

There are 10 subjects, 13 grade levels and 4 difficulties, which is up to **520 groups of questions** (fewer in
practice, because younger grades have fewer subjects: see RULES.md section 3, "Subjects by grade"). A question can
cover several grades (`maxGrade`, see QUESTIONS.md), so one file can serve 1st and 2nd grade, or 9th to 12th.
At 20 questions each that would be over 7,500 questions, so this has to grow step by step:

1. Start with one grade and a few subjects, at normal difficulty, and make the format and the game work.
2. Add difficulties and grades gradually.
3. Quick Math can be generated by code for each grade, so it does not need written questions.

Rules for the content:

- Questions are original, or come from openly licensed sources that allow it. The source and its license are recorded.
  Nothing is copied from commercial games or quiz sites.
- Every question is checked by a person for accuracy and for being suitable for children.
- Questions follow school standards as a reference for what each grade learns.

## Children's privacy

The game is for children, so it keeps the minimum of data:

- The Hall of Fame stores **nicknames only**: no real names, emails, accounts or locations.
- The first version keeps everything on the device, with no online accounts.
- If an online version is ever built, children's privacy laws must be checked first.

## Open questions

1. One grade per game, or one per player?
2. What does each difficulty mean at each grade?
3. Is "college" one level, or several?
4. How many questions to write before the first playable version?
5. Which grade and subjects to start with?
