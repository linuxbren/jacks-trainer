// App-only setup for the Capacitor shell. Everything here is behind isNativeApp(), so the web
// build on GitHub Pages behaves exactly as before.

import { isNativeApp } from "./haptics";

export type RevealSchedule = {
  readyState: string;
  requestAnimationFrame: (cb: () => void) => void;
  addLoadListener: (cb: () => void) => void;
};

/** After html.native is set, wait for load and one animation frame before fading the cabinet in. */
export function scheduleNativeReveal(html: { classList: { add: (name: string) => void } }, schedule: RevealSchedule): void {
  const reveal = (): void => {
    schedule.requestAnimationFrame(() => {
      html.classList.add("native-ready");
    });
  };
  if (schedule.readyState === "complete") reveal();
  else schedule.addLoadListener(reveal);
}

export function setupNativeApp(): void {
  if (!isNativeApp()) return;
  // CSS hook: no bounce, no callouts or selection, no double-tap zoom (see styles.css `.native`).
  // .cabinet stays at opacity 0 until native-ready, so the first layout with a 0 safe-area inset is never shown.
  document.documentElement.classList.add("native");
  scheduleNativeReveal(document.documentElement, {
    readyState: document.readyState,
    requestAnimationFrame: (cb) => {
      requestAnimationFrame(cb);
    },
    addLoadListener: (cb) => {
      window.addEventListener("load", cb, { once: true });
    },
  });
  // Light status-bar text over the dark cabinet.
  void import("@capacitor/status-bar")
    .then(({ StatusBar, Style }) => StatusBar.setStyle({ style: Style.Dark }))
    .catch(() => {
      // The status bar style also comes from Info.plist; ignore plugin errors.
    });
}
