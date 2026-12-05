/**
 * Pieces of the page that both the game and practice draw: the board, the die, question cards and Quick games.
 * They only build elements; what happens on a click is passed in.
 */

import type { Square } from "../engine/board";
import type { GameState } from "../engine/game";
import type { Question } from "../engine/questions";
import { quickInstructions, quickTitle } from "../shared/content";
import { t } from "../shared/i18n";
import { squareIcon } from "./art";
import { type Child, h } from "./dom";
import { PIPS } from "./effects";
import { type QuickRun, type TestRun, currentQuestion, quickSecondsLeft } from "./runs";

export const LETTERS = "ABCDEFGH";
export const PLAYER_COLORS = ["#e11d48", "#2563eb", "#16a34a", "#d97706", "#7c3aed", "#0891b2", "#db2777", "#475569"];

/** An illustration of a kind of square, as a page element (see art.ts). */
export function squareIconElement(square: Square, size = 48): HTMLElement {
  const span = document.createElement("span");
  span.className = "square-icon";
  span.innerHTML = squareIcon(square, size);
  return span;
}

export function colorOf(state: GameState, id: string): string {
  const index = state.players.findIndex((p) => p.id === id);
  return PLAYER_COLORS[index % PLAYER_COLORS.length] as string;
}

// ---------- the die ----------

export function dieElement(value: number, rolling: boolean): HTMLElement {
  const shown = PIPS[value] ?? [];
  return h(
    "div",
    { class: rolling ? "die rolling" : "die", id: "die", role: "img", "aria-label": t("The dice shows {value}", { value }), "data-value": String(value) },
    Array.from({ length: 9 }, (_, i) => h("span", { class: shown.includes(i) ? "pip on" : "pip" })),
  );
}

// ---------- a question with choices ----------

export interface QuestionCardView {
  title: string;
  run: TestRun;
  onPick: (choice: number) => void;
  onNext: () => void;
  /** Open the "Learn more" window about the answer (only offered when the question has a text for it). */
  onLearnMore?: () => void;
}

export function questionCard(view: QuestionCardView): Child {
  const { run } = view;
  const q = currentQuestion(run);
  const last = run.index + 1 >= run.questions.length;
  return [
    h(
      "div",
      { class: "progress" },
      h("span", {}, t("{title}: question {number} of {total}", { title: view.title, number: run.index + 1, total: run.questions.length })),
      // A dot for each question; a long practice round (more than 20) gets a bar instead, so it fits.
      run.questions.length <= 20
        ? h("span", { class: "dots", "aria-hidden": "true" }, run.questions.map((_, i) => h("span", { class: i < run.index ? "dot done" : i === run.index ? "dot now" : "dot" })))
        : h("span", { class: "bar", "aria-hidden": "true" }, h("span", { style: `width:${(100 * run.index) / run.questions.length}%` })),
      h("span", { class: "score" }, t("{count} correct", { count: run.correct })),
    ),
    h("p", { class: "question" }, q.text),
    h(
      "div",
      { class: "choices" },
      q.choices.map((c, i) => {
        let cls = "choice";
        if (run.picked !== null) {
          if (i === q.answer) cls += " right";
          else if (i === run.picked) cls += " wrong";
          else cls += " faded";
        }
        return h(
          "button",
          { class: cls, disabled: run.picked !== null, onclick: () => view.onPick(i) },
          h("span", { class: "letter" }, LETTERS[i]),
          h("span", { class: "text" }, c),
        );
      }),
    ),
    run.picked !== null
      ? [
          h(
            "p",
            { class: run.picked === q.answer ? "feedback good" : "feedback bad", role: "status" },
            run.picked === q.answer ? t("Correct!") : t("Not quite. The answer is {letter}) {answer}.", { letter: LETTERS[q.answer] as string, answer: q.choices[q.answer] as string }),
          ),
          h(
            "div",
            { class: "next-row" },
            h("button", { class: "big", onclick: view.onNext, autofocus: true }, last ? t("See the result") : t("Next question")),
            q.learnMore && view.onLearnMore
              ? h("button", { class: "secondary learn-button", onclick: view.onLearnMore, title: t("Key: L") }, `📖 ${t("Learn more")}`)
              : null,
          ),
        ]
      : null,
  ];
}

// ---------- a Quick game ----------

const RING = 2 * Math.PI * 44;

function svg(tag: string, attrs: Record<string, string>, ...children: Element[]): SVGElement {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.append(...children);
  return el;
}

/** The countdown ring. updateTimerRing() changes it in place, so the rest of the page is not redrawn every tick. */
export function timerRing(left: number, total: number): Element {
  const ring = svg(
    "svg",
    { class: "timer-ring", viewBox: "0 0 100 100", id: "timer-ring", role: "timer", "aria-label": t("{seconds} seconds left", { seconds: Math.ceil(left) }) },
    svg("circle", { class: "track", cx: "50", cy: "50", r: "44" }),
    svg("circle", {
      class: "arc",
      cx: "50",
      cy: "50",
      r: "44",
      id: "timer-arc",
      "stroke-dasharray": String(RING),
      "stroke-dashoffset": String(RING * (1 - left / total)),
      transform: "rotate(-90 50 50)",
    }),
    svg("text", { x: "50", y: "50", "dominant-baseline": "central", "text-anchor": "middle", id: "timer-text" }),
  );
  updateTimerRing(ring, left, total);
  return ring;
}

export function updateTimerRing(ring: Element, left: number, total: number): void {
  const arc = ring.querySelector("#timer-arc");
  const text = ring.querySelector("#timer-text");
  arc?.setAttribute("stroke-dashoffset", String(RING * (1 - left / total)));
  if (text) text.textContent = String(Math.ceil(left));
  ring.classList.toggle("hurry", left <= 10);
  ring.classList.toggle("panic", left <= 5);
  ring.setAttribute("aria-label", t("{seconds} seconds left", { seconds: Math.ceil(left) }));
}

/** The full scale of the countdown ring: the starting time, or more when right answers have added time. */
export function ringTotal(run: QuickRun, now: number): number {
  return Math.max(run.seconds, quickSecondsLeft(run, now));
}

export interface QuickCardView {
  run: QuickRun;
  now: number;
  onStart: () => void;
  onAnswer: (input: string) => void;
}

export function quickCard(view: QuickCardView): Child {
  const { run } = view;
  if (run.startedAt === null) {
    return [
      h("div", { class: "quick-title" }, h("span", { class: "bolt", "aria-hidden": "true" }, "⚡"), quickTitle(run.game)),
      h("p", {}, quickInstructions(run.game)),
      h(
        "p",
        {},
        t("{questions} questions, {seconds} seconds to start. Each right answer adds {bonus} seconds, each wrong answer takes {penalty} away. If the time runs out you score 0!", {
          questions: run.questions.length,
          seconds: run.seconds,
          bonus: run.bonus,
          penalty: run.penalty,
        }),
      ),
      h("p", { class: "hint" }, t("The questions get harder as you go.")),
      h("button", { class: "big", onclick: view.onStart, autofocus: true }, t("Start the clock")),
    ];
  }
  const q = run.questions[run.index];
  if (!q) return [];
  return [
    h(
      "div",
      { class: "quick-head" },
      timerRing(quickSecondsLeft(run, view.now), ringTotal(run, view.now)),
      h("div", { class: "quick-info" }, h("strong", {}, quickTitle(run.game)), h("span", {}, t("Question {number} of {total}", { number: run.index + 1, total: run.questions.length })), h("span", { class: "score" }, t("{count} right", { count: run.solved }))),
    ),
    run.last
      ? h(
          "p",
          { class: run.last.right ? "feedback good small-text" : "feedback bad small-text" },
          run.last.right ? t("Previous question: right! +{seconds} s", { seconds: run.bonus }) : t("Previous question: wrong, it was {answer}. −{seconds} s", { answer: run.last.answer, seconds: run.penalty }),
        )
      : h("p", { class: "feedback small-text" }, " "),
    h("p", { class: "question quick-q", "data-index": String(run.index) }, q.text),
    q.choices
      ? h(
          "div",
          { class: q.choices.length > 4 ? "choices quick-choices compact" : "choices quick-choices" },
          q.choices.map((c, i) =>
            h("button", { class: "choice", onclick: () => view.onAnswer(LETTERS[i] as string) }, h("span", { class: "letter" }, LETTERS[i]), h("span", { class: "text" }, c)),
          ),
        )
      : h(
          "form",
          {
            class: "quick-answer",
            onsubmit: (e: Event) => {
              e.preventDefault();
              const input = (e.target as HTMLFormElement).querySelector("input");
              if (input) view.onAnswer(input.value);
            },
          },
          h("input", { type: "text", inputmode: "numeric", autocomplete: "off", "aria-label": t("Your answer"), id: "quick-input" }),
          h("button", { type: "submit", class: "big" }, "OK"),
        ),
  ];
}

// ---------- the "Learn more" window ----------

export interface LearnMoreView {
  question: Question;
  onClose: () => void;
}

/** A window over the page with a few sentences about the answer of a question. */
export function learnMoreWindow(view: LearnMoreView): HTMLElement {
  const q = view.question;
  const paragraphs = (q.learnMore ?? "").split(/\n\s*\n/).map((p) => p.trim()).filter((p) => p !== "");
  return h(
    "div",
    {
      class: "learn-backdrop",
      id: "learn-more",
      onclick: (e: Event) => {
        // A click outside the window closes it.
        if (e.target === e.currentTarget) view.onClose();
      },
    },
    h(
      "div",
      { class: "learn-window", role: "dialog", "aria-modal": "true", "aria-labelledby": "learn-title" },
      h("h2", { id: "learn-title" }, `📖 ${t("Learn more")}`),
      h("p", { class: "learn-question" }, q.text),
      h("p", { class: "learn-answer" }, `${t("Answer:")} `, h("strong", {}, q.choices[q.answer] ?? "")),
      h("div", { class: "learn-text" }, paragraphs.map((p) => h("p", {}, p))),
      h("button", { class: "big", onclick: view.onClose, autofocus: true }, t("Close")),
    ),
  );
}
