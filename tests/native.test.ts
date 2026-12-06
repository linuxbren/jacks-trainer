import { describe, expect, it } from "vitest";
import { concealCabinetUntilReveal, delayBeforeReveal, LAUNCH_HOLD_MS, scheduleNativeReveal } from "../src/ui/native";

describe("native first-paint reveal", () => {
  it("holds the launch screen for 2.5 seconds from page start", () => {
    expect(LAUNCH_HOLD_MS).toBe(2500);
    expect(delayBeforeReveal(0)).toBe(2500);
    expect(delayBeforeReveal(400)).toBe(2100);
    expect(delayBeforeReveal(2500)).toBe(0);
    expect(delayBeforeReveal(4000)).toBe(0);
  });

  it("waits for one animation frame, then the remaining hold, when the document is already complete", () => {
    const classes: string[] = [];
    const html = { classList: { add: (name: string) => classes.push(name) } };
    let frame: (() => void) | null = null;
    let delayed: { ms: number; cb: () => void } | null = null;
    scheduleNativeReveal(html, {
      readyState: "complete",
      requestAnimationFrame: (cb) => {
        frame = cb;
      },
      addLoadListener: () => {
        throw new Error("load already fired");
      },
      now: () => 400,
      delay: (ms, cb) => {
        delayed = { ms, cb };
      },
    });
    expect(classes).toEqual([]);
    expect(frame).not.toBeNull();
    frame!();
    expect(classes).toEqual([]);
    expect(delayed).toEqual({ ms: 2100, cb: expect.any(Function) });
    delayed!.cb();
    expect(classes).toEqual(["native-ready"]);
  });

  it("reveals on the animation frame when the 2.5s hold has already elapsed", () => {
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
      now: () => 2500,
      delay: () => {
        throw new Error("should not delay");
      },
    });
    frame!();
    expect(classes).toEqual(["native-ready"]);
  });

  it("waits for load, one animation frame, then the remaining hold, when the document is still loading", () => {
    const classes: string[] = [];
    const html = { classList: { add: (name: string) => classes.push(name) } };
    let onLoad: (() => void) | null = null;
    let frame: (() => void) | null = null;
    let delayed: { ms: number; cb: () => void } | null = null;
    scheduleNativeReveal(html, {
      readyState: "interactive",
      requestAnimationFrame: (cb) => {
        frame = cb;
      },
      addLoadListener: (cb) => {
        onLoad = cb;
      },
      now: () => 800,
      delay: (ms, cb) => {
        delayed = { ms, cb };
      },
    });
    expect(onLoad).not.toBeNull();
    expect(frame).toBeNull();
    onLoad!();
    expect(frame).not.toBeNull();
    expect(classes).toEqual([]);
    frame!();
    expect(delayed?.ms).toBe(1700);
    expect(classes).toEqual([]);
    delayed!.cb();
    expect(classes).toEqual(["native-ready"]);
  });
});

describe("concealCabinetUntilReveal", () => {
  const element = () => {
    const attrs: Record<string, string> = {};
    return {
      attrs,
      setAttribute: (name: string, value: string) => {
        attrs[name] = value;
      },
      removeAttribute: (name: string) => {
        delete attrs[name];
      },
    };
  };

  it("hides the cabinet from assistive tech during the launch hold, then shows it", () => {
    const cabinet = element();
    const html = { classList: { contains: (name: string) => name === "native-ready" && ready } };
    let ready = false;
    concealCabinetUntilReveal(cabinet, html);
    expect(cabinet.attrs["aria-hidden"]).toBe("true");
    ready = true;
    concealCabinetUntilReveal(cabinet, html);
    expect(cabinet.attrs["aria-hidden"]).toBeUndefined();
  });

  it("is a no-op when the cabinet is not in the document yet", () => {
    expect(() => concealCabinetUntilReveal(null, { classList: { contains: () => false } })).not.toThrow();
  });
});

