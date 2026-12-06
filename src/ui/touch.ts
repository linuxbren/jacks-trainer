/**
 * Touch devices have no number keys, so the hold prompt and the keyboard shortcut line change.
 * Pure text helpers plus one tiny browser probe, so the wording is covered by the fast tests.
 */

export const HOLD_PROMPT_KEYS = "Hold cards with 1–5, then DRAW";
export const HOLD_PROMPT_TOUCH = "Tap cards to hold, then DRAW";

export function holdPrompt(touch: boolean): string {
  return touch ? HOLD_PROMPT_TOUCH : HOLD_PROMPT_KEYS;
}

/** The app wrapper (`html.native`) is always a touch device; otherwise ask for a coarse pointer. */
export function isTouchDevice(
  root: { classList: { contains(name: string): boolean } } = document.documentElement,
  media: ((query: string) => { matches: boolean }) | undefined = typeof matchMedia === "function" ? matchMedia : undefined,
): boolean {
  if (root.classList.contains("native")) return true;
  return media ? media("(pointer: coarse)").matches : false;
}
