/**
 * The square magnifier: when the pointer is over a square of the board during a game (or a square is tapped on a
 * touch screen), a card shows that square bigger, with what it is, who owns it at which level, and what a visitor
 * pays there for 0 to 5 right answers. The card is built here; TrackBoard places it next to the square.
 */

import { type Square, isSubject } from "../engine/board";
import { type GameState, getPlayer, ownerTerms, stepsToAny, visitCosts } from "../engine/game";
import { positionOf } from "../engine/movement";
import { QUICK_GAME_SPECS, type QuickGame, quickSeconds } from "../engine/quick";
import { MAX_LEVEL, ownSquarePoints } from "../engine/scoring";
import { quickInstructions, quickTitle, squareName } from "../shared/content";
import { t } from "../shared/i18n";
import { SQUARE_COLORS, squareIcon } from "./art";
import { type Child, h } from "./dom";
import { anyLines } from "./flow";

/** A small table: points (or cost) for 0 to 5 correct answers. */
export function scoreTable(kind: "cost" | "points", values: readonly number[]): HTMLElement {
  const points = kind === "points";
  const show = (n: number) => (points && n > 0 ? `+${n}` : String(n));
  return h(
    "table",
    { class: "score-table" },
    h("tr", {}, h("th", {}, t("Correct")), values.map((_, c) => h("th", {}, String(c)))),
    h("tr", {}, h("th", {}, points ? t("Points") : t("Cost")), values.map((r) => h("td", { class: points && r < 0 ? "minus" : undefined }, show(r)))),
  );
}

export interface SquareInfoInput {
  state: GameState;
  position: number;
  /** The color of each player. */
  colors: Record<string, string>;
  /** The Quick game played on this square, for a Quick square. */
  quickGame?: QuickGame;
}

/** The lines and table that explain a square, in the current language. */
function details(input: SquareInfoInput, square: Square): Child[] {
  const { state, position } = input;
  const rules = state.rules;
  const me = state.ended === null ? state.players[state.current]?.id : undefined;
  if (isSubject(square)) {
    const name = squareName(square);
    const terms = ownerTerms(state, position);
    if (!terms) {
      return [
        h("p", { class: "si-status si-free" }, `🏳️ ${t("Free square")}`),
        h("p", {}, t("{subject} is free. Answer 5 {subject} questions: 4 or 5 correct claim the square.", { subject: name })),
        scoreTable("points", rules.pointsTable),
      ];
    }
    const owner = getPlayer(state, terms.owner);
    const costs = visitCosts(state, position) ?? [];
    return [
      h(
        "p",
        { class: "si-status si-owned" },
        h("span", { class: "si-owner", style: `--player:${input.colors[owner.id] ?? "#000"}` }, owner.name),
        h("span", { class: "si-level" }, t("Level {level} of {max}", { level: terms.level, max: MAX_LEVEL })),
      ),
      h("p", { class: "si-stars", "aria-hidden": "true" }, "★".repeat(Math.min(terms.level, 10)) + (terms.level > 10 ? ` +${terms.level - 10}` : "")),
      h("p", { class: "si-label" }, t("A visitor pays:")),
      scoreTable("cost", costs),
      terms.ownerSquares > 1
        ? h("p", {}, t("{owner} owns {count} {subject} squares, so the cost is multiplied.", { owner: owner.name, count: terms.ownerSquares, subject: name }))
        : null,
      h("p", { class: "si-small" }, t("Every correct answer lowers the cost. 5 correct: nothing to pay, and the square loses a level.")),
      owner.id === me
        ? h(
            "p",
            { class: "si-small" },
            terms.level < MAX_LEVEL
              ? t("This {subject} square is yours (level {level}). All 5 right: choose {points} points or level {next}.", {
                  subject: name,
                  level: terms.level,
                  points: ownSquarePoints(terms.level, rules),
                  next: terms.level + 1,
                })
              : t("This {subject} square is yours and already at the top level ({level}). All 5 right earns {points} points.", {
                  subject: name,
                  level: terms.level,
                  points: ownSquarePoints(terms.level, rules),
                }),
          )
        : null,
    ];
  }
  switch (square) {
    case "start":
      return [h("p", {}, t("Every time a car passes Start, its player earns {points} points.", { points: rules.lapBonus }))];
    case "any":
      return [...anyLines(state).map((line) => h("p", {}, line)), scoreTable("points", rules.anyPointsTable)];
    case "quick": {
      const game = input.quickGame ?? "math";
      const spec = QUICK_GAME_SPECS[game];
      return [
        h("p", {}, t("Quick square: {game}! {instructions}", { game: quickTitle(game), instructions: quickInstructions(game) })),
        h(
          "p",
          { class: "si-small" },
          t("{questions} questions, {seconds} seconds to start. Right answers add {bonus} seconds, wrong ones take {penalty} away. If the time runs out you score 0.", {
            questions: spec.questions,
            seconds: quickSeconds(game, state.difficulty),
            bonus: rules.quickBonusSeconds,
            penalty: rules.quickPenaltySeconds,
          }),
        ),
        h("p", {}, t("All {count} right: {points} points.", { count: spec.questions, points: rules.quickPointsTable[spec.questions] ?? 0 })),
      ];
    }
    case "forward":
    case "back": {
      const steps = stepsToAny(state.board, position, square === "forward" ? 1 : -1);
      if (steps === null) return [h("p", {}, t("There is no Any subject square to drive to, so nothing happens."))];
      return [
        h(
          "p",
          {},
          square === "forward"
            ? steps === 1
              ? t("Go Forward: drive 1 square ahead to the next Any subject square and take its test.")
              : t("Go Forward: drive {count} squares ahead to the next Any subject square and take its test.", { count: steps })
            : steps === -1
              ? t("Go Back: drive 1 square back to the previous Any subject square and take its test.")
              : t("Go Back: drive {count} squares back to the previous Any subject square and take its test.", { count: -steps }),
        ),
      ];
    }
    case "addPoints":
      return [h("p", {}, t("Win the roll of the dice × {each} points: from {min} to {max}.", { each: rules.pointsPerPip, min: rules.pointsPerPip, max: 6 * rules.pointsPerPip }))];
    case "subtractPoints":
      return [h("p", {}, t("Lose the roll of the dice × {each} points: from {min} to {max}.", { each: rules.pointsPerPip, min: rules.pointsPerPip, max: 6 * rules.pointsPerPip }))];
    case "distributePoints":
      return [h("p", {}, t("Give the roll of the dice × {each} points to each other player.", { each: rules.sharePerPip }))];
  }
}

/** The magnifier card for the square at `input.position`. */
export function squareInfoCard(input: SquareInfoInput): HTMLElement {
  const { state, position } = input;
  const square = state.board.squares[position] as Square;
  const size = state.board.squares.length;
  const here = state.players.filter((p) => !p.eliminated && positionOf(p.piece, size) === position);
  const title = square === "quick" && input.quickGame ? quickTitle(input.quickGame) : squareName(square);
  const icon = h("span", { class: "si-icon" });
  icon.innerHTML = squareIcon(square, 72);
  return h(
    "div",
    { class: `square-info sq-${square}`, role: "status", "data-position": String(position), style: `--tile:${SQUARE_COLORS[square].fill};--tile-dark:${SQUARE_COLORS[square].dark}` },
    h("div", { class: "si-head" }, icon, h("div", {}, h("div", { class: "si-name" }, title), h("div", { class: "si-pos" }, t("Square {position} of {count}", { position, count: size })))),
    h("div", { class: "si-body" }, details(input, square)),
    here.length > 0
      ? h(
          "p",
          { class: "si-here" },
          `🏎️ ${t("Here now:")} `,
          here.map((p, i) => [i > 0 ? ", " : "", h("span", { class: "si-owner", style: `--player:${input.colors[p.id] ?? "#000"}` }, p.name)]),
        )
      : null,
  );
}
