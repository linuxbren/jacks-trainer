import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/** sRGB relative luminance (WCAG 2.x / CSS Color 4). */
function luminance(hex: string): number {
  const h = hex.replace("#", "");
  const channels = [0, 2, 4].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(fg: string, bg: string): number {
  const a = luminance(fg);
  const b = luminance(bg);
  const hi = Math.max(a, b);
  const lo = Math.min(a, b);
  return (hi + 0.05) / (lo + 0.05);
}

function cssVars(source: string, names: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const name of names) {
    const m = source.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`));
    if (!m) throw new Error(`Missing ${name} in styles.css`);
    out[name] = m[1].toLowerCase();
  }
  return out;
}

const css = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), "../src/styles.css"), "utf8");
const vars = cssVars(css, ["--coach-bg", "--hold-cards"]);

describe("coach hold-card contrast", () => {
  it("uses white glyphs on the coach box blue", () => {
    expect(vars["--coach-bg"]).toBe("#0a1430");
    expect(vars["--hold-cards"]).toBe("#ffffff");
  });

  it("meets WCAG AA (4.5:1) for hold-card text", () => {
    const ratio = contrast(vars["--hold-cards"], vars["--coach-bg"]);
    console.log(`hold-card contrast vs ${vars["--coach-bg"]}: white ${ratio.toFixed(2)}:1`);
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  });
});
