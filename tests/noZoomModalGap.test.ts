import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("zoom off (Brenden, Dec 9)", () => {
  it("locks the viewport scale but keeps viewport-fit=cover", () => {
    const html = read("../index.html");
    const meta = html.match(/<meta name="viewport" content="([^"]+)" \/>/);
    expect(meta).not.toBeNull();
    const parts = meta![1].split(",").map((s) => s.trim());
    expect(parts).toContain("width=device-width");
    expect(parts).toContain("initial-scale=1");
    expect(parts).toContain("maximum-scale=1");
    expect(parts).toContain("user-scalable=no");
    expect(parts).toContain("viewport-fit=cover");
  });

  it("sets touch-action: manipulation on html/body and on buttons and cards", () => {
    const css = read("../src/styles.css");
    const block = (selector: string) => {
      const i = css.indexOf(selector + " {");
      expect(i, selector).toBeGreaterThanOrEqual(0);
      return css.slice(i, css.indexOf("}", i));
    };
    expect(block("html, body")).toContain("touch-action: manipulation");
    const interactive = css.match(/^[^\n]*\.card-slot[^\n]*\{[^}]*\}/m);
    expect(interactive?.[0]).toContain("touch-action: manipulation");
    expect(interactive?.[0]).toMatch(/^button,/);
  });
});

describe("bottom gap on tall windows (Brenden, Dec 9)", () => {
  it("caps dialog height so a centered dialog leaves ~92px + safe-area below it", () => {
    const css = read("../src/styles.css");
    expect(css).toContain("--dialog-bottom-gap: calc(92px + env(safe-area-inset-bottom));");
    expect(css).toContain("inset: var(--dialog-top-gap) 0 var(--dialog-bottom-gap) 0;");
    expect(css).toContain("calc(100dvh - var(--dialog-top-gap) - var(--dialog-bottom-gap))");
  });

  it("routes every dialog's click through the shared backdrop helper, SEE PAYS included", () => {
    const app = read("../src/ui/app.ts");
    expect(app).toContain('import { closeDialogOnBackdropTap } from "./dialogBackdrop";');
    for (const d of ["paysDialog", "settings", "statsDialog", "strategyDialog"]) {
      expect(app).toContain(`${d}.addEventListener("click", (event) => {`);
      expect(app).toMatch(new RegExp(`closeDialogOnBackdropTap\\(${d}, event\\)`));
    }
    // No dialog closes just because the click target is the dialog itself (that includes its padding).
    expect(app).not.toMatch(/target === (paysDialog|settings|statsDialog|strategyDialog)\) \{?\s*\1\.close/);
  });
});
