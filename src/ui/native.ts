// App-only setup for the Capacitor shell. Everything here is behind isNativeApp(), so the web
// build on GitHub Pages behaves exactly as before.

import { isNativeApp } from "./haptics";

export function setupNativeApp(): void {
  if (!isNativeApp()) return;
  // CSS hook: no bounce, no callouts or selection, no double-tap zoom (see styles.css `.native`).
  document.documentElement.classList.add("native");
  // Light status-bar text over the dark cabinet.
  void import("@capacitor/status-bar")
    .then(({ StatusBar, Style }) => StatusBar.setStyle({ style: Style.Dark }))
    .catch(() => {
      // The status bar style also comes from Info.plist; ignore plugin errors.
    });
}
