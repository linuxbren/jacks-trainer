// App-only setup for the Capacitor shell. Everything here is behind isNativeApp(), so the web
// build on GitHub Pages behaves exactly as before.

import { isNativeApp } from "./haptics";
import launchSpade from "./assets/launch-spade.png";

/** How long the launch composition stays up, in milliseconds, from page start. */
export const LAUNCH_HOLD_MS = 2500;

export function delayBeforeReveal(elapsedMs: number, holdMs: number = LAUNCH_HOLD_MS): number {
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) return holdMs;
  return Math.max(0, holdMs - elapsedMs);
}

export type RevealSchedule = {
  readyState: string;
  requestAnimationFrame: (cb: () => void) => void;
  addLoadListener: (cb: () => void) => void;
  now: () => number;
  delay: (ms: number, cb: () => void) => void;
  holdMs?: number;
  onReveal?: () => void;
};

/**
 * After html.native is set, wait for load, one animation frame, and the 2.5s launch hold
 * before fading the cabinet in. Reduced motion skips the fade, not the hold.
 */
export function scheduleNativeReveal(html: { classList: { add: (name: string) => void } }, schedule: RevealSchedule): void {
  const reveal = (): void => {
    schedule.requestAnimationFrame(() => {
      const wait = delayBeforeReveal(schedule.now(), schedule.holdMs ?? LAUNCH_HOLD_MS);
      const finish = (): void => {
        html.classList.add("native-ready");
        schedule.onReveal?.();
      };
      if (wait > 0) schedule.delay(wait, finish);
      else finish();
    });
  };
  if (schedule.readyState === "complete") reveal();
  else schedule.addLoadListener(reveal);
}

/** Full-screen hold that matches LaunchScreen.storyboard (launch color + centered spade). */
export function mountLaunchHold(parent: ParentNode): HTMLElement {
  const hold = document.createElement("div");
  hold.id = "launch-hold";
  hold.setAttribute("aria-hidden", "true");
  const img = document.createElement("img");
  img.src = launchSpade;
  img.alt = "";
  img.width = 232;
  img.height = 274;
  hold.appendChild(img);
  parent.appendChild(hold);
  return hold;
}


/**
 * The launch hold is a full-screen overlay with pointer-events: none, and the cabinet sits
 * at opacity 0 until native-ready, so a UI test can still see DEAL as "hittable" while the
 * neon spade is on screen. Hide the cabinet from the accessibility tree until the hold ends.
 */
export function concealCabinetUntilReveal(
  cabinet: { setAttribute: (name: string, value: string) => void; removeAttribute: (name: string) => void } | null,
  html: { classList: { contains: (name: string) => boolean } },
): void {
  if (!cabinet) return;
  if (html.classList.contains("native-ready")) cabinet.removeAttribute("aria-hidden");
  else cabinet.setAttribute("aria-hidden", "true");
}

export function setupNativeApp(): void {
  if (!isNativeApp()) return;
  // CSS hook: no bounce, no callouts or selection, no double-tap zoom (see styles.css `.native`).
  // .cabinet stays at opacity 0 until native-ready, so the first layout with a 0 safe-area inset is never shown.
  document.documentElement.classList.add("native");
  if (document.body) mountLaunchHold(document.body);
  else document.addEventListener("DOMContentLoaded", () => mountLaunchHold(document.body), { once: true });
  scheduleNativeReveal(document.documentElement, {
    readyState: document.readyState,
    requestAnimationFrame: (cb) => {
      requestAnimationFrame(cb);
    },
    addLoadListener: (cb) => {
      window.addEventListener("load", cb, { once: true });
    },
    now: () => performance.now(),
    delay: (ms, cb) => {
      window.setTimeout(cb, ms);
    },
    onReveal: () => concealCabinetUntilReveal(document.querySelector(".cabinet"), document.documentElement),
  });
  // Light status-bar text over the dark cabinet (and the dark launch hold).
  void import("@capacitor/status-bar")
    .then(({ StatusBar, Style }) => StatusBar.setStyle({ style: Style.Dark }))
    .catch(() => {
      // The status bar style also comes from Info.plist; ignore plugin errors.
    });
}
