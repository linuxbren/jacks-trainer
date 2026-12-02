import { defineConfig } from "vite";

// Project Pages site: https://linuxbren.github.io/jacks-trainer/
// Local `vite` / `vite preview` stays at the site root. CI sets GITHUB_ACTIONS.
const base = process.env.GITHUB_ACTIONS ? "/jacks-trainer/" : "/";

export default defineConfig({
  base,
  build: {
    target: "es2022",
    sourcemap: true,
  },
});
