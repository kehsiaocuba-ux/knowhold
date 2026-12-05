/**
 * Visual effects that live outside the normal drawing: confetti and floating point changes.
 * They only use transform and opacity animations, which browsers can draw cheaply even without a graphics card.
 */

import { t } from "../shared/i18n";

const CONFETTI_COLORS = ["#f43f5e", "#f59e0b", "#10b981", "#3b82f6", "#8b5cf6", "#ec4899", "#facc15"];

/** Throw confetti over an element (the board, or the practice card). Removed automatically. */
export function confetti(over: HTMLElement, pieces = 70, random: () => number = Math.random): void {
  const doc = over.ownerDocument;
  const layer = doc.createElement("div");
  layer.className = "confetti";
  layer.setAttribute("aria-hidden", "true");
  for (let i = 0; i < pieces; i++) {
    const piece = doc.createElement("span");
    const x = Math.round(random() * 100);
    const drift = Math.round((random() - 0.5) * 240);
    const spin = Math.round(360 + random() * 720);
    const delay = Math.round(random() * 250);
    const duration = Math.round(1300 + random() * 900);
    piece.style.cssText =
      `left:${x}%;background:${CONFETTI_COLORS[i % CONFETTI_COLORS.length]};` +
      `--drift:${drift}px;--spin:${spin}deg;animation-delay:${delay}ms;animation-duration:${duration}ms`;
    layer.append(piece);
  }
  over.append(layer);
  setTimeout(() => layer.remove(), 2600);
}

/** Show "+50" or "-100" rising from an element, for example a player's row on the scoreboard. */
export function floatPoints(near: HTMLElement, delta: number): void {
  if (delta === 0) return;
  const badge = near.ownerDocument.createElement("span");
  badge.className = delta > 0 ? "float-points up" : "float-points down";
  badge.textContent = delta > 0 ? `+${delta}` : `${delta}`;
  badge.setAttribute("aria-hidden", "true");
  near.append(badge);
  setTimeout(() => badge.remove(), 1600);
}

/** Which pips of a 3 x 3 grid are shown for each face of a die. */
export const PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

/** Draw a face on a die element made by dieElement(). */
export function setDieFace(die: HTMLElement, value: number): void {
  const shown = PIPS[value] ?? [];
  die.querySelectorAll<HTMLElement>(".pip").forEach((pip, i) => {
    pip.classList.toggle("on", shown.includes(i));
  });
  die.setAttribute("aria-label", t("The dice shows {value}", { value }));
  die.dataset.value = String(value);
}
