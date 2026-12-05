# Balance notes

How the numbers in [RULES.md](../RULES.md) were tested, and what was found.
The rules engine takes its numbers from a `Rules` object ([`src/engine/rules.ts`](../src/engine/rules.ts)),
so different balances can be tried without changing the code.

## The question

The goal: a game should usually end because the player with less knowledge runs out of points,
or, when everyone is about equal, end at a turn limit chosen before the game, with the most points winning.

With the numbers from the original design notes, players of clearly different skill finish quickly
(the better player always wins), but players of equal skill almost never go bankrupt:
the +100 lap bonus and the test points outweigh the cost.

## Method

- Simulated whole games on the 40-square board with the real engine, using a seeded random generator.
- Each simulated player answers every question correctly with a fixed probability (their "skill").
  The number correct out of 5 is drawn from that probability.
- 100 to 200 games per setting. Every game stops when someone is eliminated, or when every
  player has used the turn limit.
- Measured, for each setting:
  - **B**: percent of games in which someone went bankrupt before the turn limit.
  - **W**: percent of those bankruptcies where the player who went out first was the weakest player.
  - **T**: percent of games in which the strongest player finished on top (winner, or most points at the limit).

Skill setups: 2 players at 60% each (equal); 2 players at 70% and 50%; 4 players at 90%, 70%, 50% and 30%;
4 players at 60% each (equal).

## Settings compared

| Name | Lap bonus | Points earned for 0 to 5 correct | Cost reduction for 0 to 5 correct |
|---|---|---|---|
| original | 100 | 0, 10, 20, 30, 60, 100 | 0, 10, 20, 30, 60, 100 |
| A | 100 | 0, 5, 10, 15, 30, 50 | unchanged |
| **B (suggested)** | **50** | **0, 5, 10, 15, 30, 50** | **unchanged** |
| C | 25 | 0, 5, 10, 15, 30, 50 | unchanged |
| D | 50 | 0, 3, 5, 8, 15, 25 | unchanged |

## Results (200 games each)

### 40 turns each

| Setting | 2 players equal: B | 2 players 70/50: B, W, T | 4 players mixed: B, W, T | 4 players equal: B |
|---|---|---|---|---|
| original | 0 | 5, 100, 96 | 94, 77, 100 | 5 |
| A | 1 | 9, 100, 96 | 98, 75, 99 | 15 |
| B | 1 | 17, 100, 96 | 99, 71, 99 | 23 |
| C | 2 | 21, 100, 96 | 100, 68, 100 | 29 |
| D | 2 | 22, 100, 96 | 100, 66, 100 | 34 |

### 80 turns each

| Setting | 2 players equal: B | 2 players 70/50: B, W, T | 4 players mixed: B, W, T | 4 players equal: B |
|---|---|---|---|---|
| original | 2 | 50, 100, 100 | 100, 77, 100 | 39 |
| A | 7 | 70, 100, 100 | 100, 76, 100 | 56 |
| B | 13 | 76, 100, 100 | 100, 72, 100 | 73 |
| C | 18 | 80, 100, 100 | 100, 69, 100 | 78 |
| D | 25 | 83, 100, 100 | 100, 67, 100 | 81 |

### 120 turns each

| Setting | 2 players equal: B | 2 players 70/50: B, W, T | 4 players mixed: B, W, T | 4 players equal: B |
|---|---|---|---|---|
| original | 7 | 83, 100, 100 | 100, 77, 100 | 53 |
| A | 15 | 91, 100, 100 | 100, 76, 100 | 72 |
| B | 22 | 97, 100, 100 | 100, 72, 100 | 87 |
| C | 33 | 98, 100, 100 | 100, 69, 100 | 93 |
| D | 42 | 98, 100, 100 | 100, 67, 100 | 93 |

## What the results say

1. **Knowledge decides the game under every setting.** The strongest player finishes on top in 96% to 100% of games.
2. **Lower rewards mean more bankruptcies,** especially between equal players and in longer games.
3. **Harsher settings cost fairness.** With four players of different skill, the weakest player goes out first
   in 77% of bankruptcies with the original numbers, and in 66% with the harshest setting (D), because the order
   of dice rolls and who lands on whose square matters more when points are scarce.
4. **Short games (40 turns) mostly end at the turn limit** in two-player games, whatever the setting. That is expected,
   and the winner is the player with the most points.

## Chosen setting: B

Lap bonus 50, points earned halved, cost reductions unchanged. At 80 turns it gives bankruptcies in 76% of games
between players of different skill and in 73% of four-player games between equals, while keeping the weakest-out-first
rate at 72%. The author accepted it as the default (`DEFAULT_RULES` in the engine). The original numbers from the design notes are kept as `ORIGINAL_RULES`. To be checked again as more of the game is built.

## Re-running the simulations

The simulation code is in [`src/sim/simulate.ts`](../src/sim/simulate.ts) and can be run by anyone:

```
npm run balance                  the study above (no Quick squares)
npm run balance -- --quick       the same study with Quick squares played
npm run balance -- --games 500   more games per cell (steadier numbers)
```

Re-running the study above with 500 games per cell gives numbers within a few points of the tables above
(for example setting B, 80 turns: 12; 81, 100, 100; 100, 75, 100; 68). The small differences come from the random seed.

## Quick squares (added later)

The board has 3 Quick squares, each worth up to 200 points (RULES.md section 7). In this run the simulated player
solves each of the 10 Quick questions with the same skill as the subject questions, and the clock **never** runs out,
so this is the most points Quick squares can add. 500 games per cell.

| Setting, turns | 2 players equal: B | 2 players 70/50: B, W, T | 4 players mixed: B, W, T | 4 players equal: B |
|---|---|---|---|---|
| B, 40, no Quick | 2 | 19, 100, 97 | 99, 76, 98 | 23 |
| B, 40, with Quick | 0 | 12, 100, 98 | 98, 77, 98 | 13 |
| B, 80, no Quick | 12 | 81, 100, 100 | 100, 75, 100 | 68 |
| B, 80, with Quick | 6 | 71, 100, 100 | 100, 78, 100 | 45 |
| B, 80, Quick points halved | 9 | 76, 100, 99 | 100, 75, 100 | 55 |
| B, 120, no Quick | 27 | 95, 100, 100 | 100, 77, 100 | 85 |
| B, 120, with Quick | 14 | 92, 100, 100 | 100, 77, 100 | 66 |
| B, 120, Quick points halved | 20 | 95, 100, 100 | 100, 72, 100 | 79 |

What it says:

1. Knowledge still decides the game: the strongest player finishes on top in 97% to 100% of games.
2. Quick squares make bankruptcy **less common**: between four equal players at 80 turns, from 68% to 45% of games.
   More games end at the turn limit, which is fine because the turn limit picks a winner.
3. Halving the Quick points (10 solved = 100) brings most of it back (55%).
4. In real play the 30-second clock will sometimes run out (0 points), so the real effect is smaller than shown here.

**To decide (author):** keep the Quick points from the notes, or halve them like the subject test points?
Nothing has been changed yet: the default rules still use the table from the notes.

## Levels up to 20, and the choice on your own square (added later)

The author raised the top level from 3 to 20, and decided that after 5 right answers on your own square the owner
chooses: a level up (no points), or points for the level (level × 50). Re-run with `npm run balance -- --levels`.
300 games per cell, Quick squares played, default rules. Each cell: B, W, T and the average highest level any square
reached in a game.

| Turns, choice | 2 players equal | 2 players 70/50 | 4 players mixed | 4 players equal |
|---|---|---|---|---|
| 40, always level up | 0, -, 57, L1.3 | 14, 100, 99, L1.6 | 98, 78, 97, L2.3 | 15, -, 30, L1.5 |
| 40, always take the points | 0, -, 57, L1 | 12, 100, 98, L1 | 98, 77, 98, L1 | 14, -, 33, L1 |
| 80, always level up | 6, -, 50, L1.8 | 70, 100, 100, L1.9 | 100, 77, 100, L3.1 | 44, -, 28, L1.9 |
| 80, always take the points | 5, -, 53, L1 | 74, 100, 100, L1 | 100, 80, 100, L1 | 43, -, 27, L1 |

What it says:

1. **High levels are rare.** Landing on your own square and answering all 5 right does not happen often, so even in
   80-turn games the highest level reached is 2 to 3 on average. Level 20 is a ceiling that long games or very strong
   players can climb, not something most games will see.
2. **The choice hardly changes who wins or how often someone goes bankrupt.** Levelling up is the riskier, longer-term
   bet (more cost later); the points are safe now. Both are reasonable, which is what a good choice should feel like.
3. Not modelled yet: deals (swaps and buying squares) and the Quick game clock (+5 / −5 seconds), because simulated
   players do not negotiate or run out of time.

## Special squares (added later)

The author decided the special squares (RULES.md sections 3 and 8): on an **Any subject** square the player picks the
subject and gets −400, −200, 0, +100, +200 or +400 points for 0 to 5 right; **Go Forward** and **Go Back** drive to
the next or previous Any square and take its test; **Add** and **Subtract points** are the die roll × 20.
Re-run with `npm run balance -- --specials`. 200 games per cell, Quick squares played, default rules.
The second row gives players 10% more right answers on Any squares, because they pick the subject they know best.

| Turns, setting | 2 players equal: B | 2 players 70/50: B, W, T | 4 players mixed: B, W, T | 4 players equal: B |
|---|---|---|---|---|
| 40, special squares do nothing (before) | 1 | 15, 100, 100 | 97, 80, 98 | 14 |
| 40, Any −400 to +400 (author) | 3 | 20, 100, 100 | 100, 90, 100 | 5 |
| 40, same, best subject (+10% right) | 0 | 6, 100, 98 | 99, 94, 99 | 1 |
| 40, Any −200/−100/0/+100/+200/+400 | 0 | 8, 100, 99 | 99, 93, 99 | 3 |
| 40, Any −100/−50/0/+50/+100/+200 | 0 | 10, 100, 99 | 99, 91, 100 | 4 |
| 80, special squares do nothing (before) | 5 | 73, 100, 100 | 100, 78, 100 | 45 |
| 80, Any −400 to +400 (author) | 1 | 59, 100, 100 | 100, 90, 100 | 14 |
| 80, same, best subject (+10% right) | 0 | 25, 100, 100 | 100, 93, 100 | 4 |
| 80, Any −200/−100/0/+100/+200/+400 | 0 | 39, 100, 100 | 100, 93, 100 | 9 |
| 80, Any −100/−50/0/+50/+100/+200 | 3 | 64, 100, 100 | 100, 86, 100 | 21 |

What it says:

1. **For an average player the Any square pays.** With 60% right answers, one Any test is worth about +100 points on
   average, so games between equal players have fewer bankruptcies than before (4 players, 80 turns: 14% instead of 45%).
2. **For a weak player it is a real danger.** With 30% right answers, one Any test costs about 120 points on average.
   In the mixed 4-player games the weakest player is now the first one out 90% of the time (80% before).
   That is the author's intent ("big points or a big loss"), but for young or mixed-age groups a softer table
   (−200, −100, 0, +100, +200, +400) keeps most of the reward and halves the risk. It is one line in the rules
   (`anyPointsTable`), so it is easy to change after playing.
3. **Add and Subtract points cancel out** over a game (2 of each, 70 points a roll on average), so they add luck, not
   points.
4. The stronger player still finishes on top almost every time.

## Selling squares below zero, and Share points (added later)

The author decided that a player below zero sells squares **to the other players** at a fixed price (150 points a
level), and is out if nobody buys. The Distribute points square gives the roll × 10 to each other player, and the
points squares use the roll that brought the player there. Same study as above (`npm run balance -- --specials`),
author's Any table:

| Turns | 2 players equal: B | 2 players 70/50: B, W, T | 4 players mixed: B, W, T | 4 players equal: B |
|---|---|---|---|---|
| 40, before (out at once below zero) | 3 | 20, 100, 100 | 100, 90, 100 | 5 |
| 40, selling squares to the bank (first version) | 0 | 9, 100, 99 | 99, 95, 100 | 2 |
| 40, selling squares to the other players | 0 | 8, 100, 99 | 99, 92, 100 | 5 |
| 80, before | 1 | 59, 100, 100 | 100, 90, 100 | 14 |
| 80, selling squares to the bank (first version) | 1 | 39, 100, 100 | 100, 92, 100 | 9 |
| 80, selling squares to the other players | 1 | 45, 100, 100 | 100, 94, 100 | 9 |

Selling squares saves many players who would have gone out, and when someone does go out it is still almost always
the weakest player. Selling to players helps a little less than selling to the bank, because a buyer must have the
points. (Simulated players offer their cheapest squares first, and the richest player who can pay always buys. Real
players may say no, and then the seller is out, so real games can end a little sooner.)

## Board sizes (added later)

The author decided on boards of 40, 80 or 120 squares. A bigger board repeats the normal one, so it has the same mix
of squares (`npm run balance -- --boards`, default rules, everything played):

| Turns, board | 2 players equal: B | 2 players 70/50: B, W, T | 4 players mixed: B, W, T | 4 players equal: B |
|---|---|---|---|---|
| 40 turns, 40 squares | 0 | 8, 100, 99 | 99, 92, 100 | 5 |
| 40 turns, 80 squares | 0 | 4, 100, 99 | 97, 89, 99 | 2 |
| 40 turns, 120 squares | 1 | 4, 100, 99 | 95, 92, 99 | 1 |
| 80 turns, 40 squares | 1 | 45, 100, 100 | 100, 94, 100 | 9 |
| 80 turns, 80 squares | 0 | 26, 100, 100 | 100, 92, 100 | 4 |
| 80 turns, 120 squares | 1 | 11, 100, 100 | 100, 94, 100 | 1 |
| 120 turns, 40 squares | 3 | 78, 100, 100 | 100, 91, 100 | 16 |
| 120 turns, 80 squares | 0 | 62, 100, 100 | 100, 92, 100 | 9 |
| 120 turns, 120 squares | 0 | 41, 99, 100 | 100, 97, 100 | 4 |

On a bigger board players meet each other's squares less often, so fewer players go out and games run to the turn
limit more often. The stronger player still wins almost every time. For a game that should end with one player
left, a small board and many turns work best; for a calm game that ends at the turn limit, a big board.

## Limits of these simulations

- Skill is a fixed probability. Real players vary by subject and get tired or lucky.
- Question difficulty is not modelled yet.
- Negotiation and teams are not simulated. The special squares, Quick games and selling below zero are (see above).
- A big skill gap (for example an adult against a child) ends the game quickly, with the stronger player winning.
  If the game is meant for mixed ages, per-player difficulty levels or a handicap may be needed.
