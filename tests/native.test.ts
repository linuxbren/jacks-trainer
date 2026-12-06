import { describe, expect, it } from "vitest";
import { scheduleNativeReveal } from "../src/ui/native";

describe("native first-paint reveal", () => {
  it("waits for one animation frame after load when the document is already complete", () => {
    const classes: string[] = [];
    const html = { classList: { add: (name: string) => classes.push(name) } };
    let frame: (() => void) | null = null;
    scheduleNativeReveal(html, {
      readyState: "complete",
      requestAnimationFrame: (cb) => {
        frame = cb;
      },
      addLoadListener: () => {
        throw new Error("load already fired");
      },
    });
    expect(classes).toEqual([]);
    expect(frame).not.toBeNull();
    frame!();
    expect(classes).toEqual(["native-ready"]);
  });

  it("waits for load, then one animation frame, when the document is still loading", () => {
    const classes: string[] = [];
    const html = { classList: { add: (name: string) => classes.push(name) } };
    let onLoad: (() => void) | null = null;
    let frame: (() => void) | null = null;
    scheduleNativeReveal(html, {
      readyState: "interactive",
      requestAnimationFrame: (cb) => {
        frame = cb;
      },
      addLoadListener: (cb) => {
        onLoad = cb;
      },
    });
    expect(onLoad).not.toBeNull();
    expect(frame).toBeNull();
    expect(classes).toEqual([]);
    onLoad!();
    expect(frame).not.toBeNull();
    expect(classes).toEqual([]);
    frame!();
    expect(classes).toEqual(["native-ready"]);
  });
});
