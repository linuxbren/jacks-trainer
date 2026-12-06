import type { CapacitorConfig } from "@capacitor/cli";

// Hold Right: the iPhone wrapper around the same Vite build that ships to GitHub Pages.
// Local builds use base "/", so `npm run build && npx cap sync ios` works as is.
const config: CapacitorConfig = {
  appId: "io.github.linuxbren.holdright",
  appName: "Hold Right",
  webDir: "dist",
  backgroundColor: "#071833",
  ios: {
    contentInset: "never",
    scrollEnabled: false,
    backgroundColor: "#071833",
  },
};

export default config;
