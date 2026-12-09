import { describe, expect, it } from "vitest";
import { closeDialogOnBackdropTap, isOutsideRect } from "../src/ui/dialogBackdrop";

// A 375-wide phone: dialog from x 12..363, y 92..575, with 18px padding inside its border.
const RECT = { left: 12, right: 363, top: 92, bottom: 575 };

function fakeDialog() {
  let closed = 0;
  return {
    getBoundingClientRect: () => RECT,
    close: () => {
      closed += 1;
    },
    get closed() {
      return closed;
    },
  };
}

describe("backdrop tap closes a dialog only outside its border box", () => {
  it("treats the bottom gap and top gap as outside", () => {
    expect(isOutsideRect(RECT, 187, 620)).toBe(true); // bottom gap
    expect(isOutsideRect(RECT, 187, 40)).toBe(true); // top gap
    expect(isOutsideRect(RECT, 4, 300)).toBe(true); // left of the dialog
    expect(isOutsideRect(RECT, 370, 300)).toBe(true); // right of the dialog
  });

  it("treats the dialog's padding and edge as inside", () => {
    expect(isOutsideRect(RECT, 12 + 9, 300)).toBe(false); // left padding
    expect(isOutsideRect(RECT, 363 - 9, 300)).toBe(false); // right padding
    expect(isOutsideRect(RECT, 187, 92 + 9)).toBe(false); // top padding
    expect(isOutsideRect(RECT, 187, 575 - 8)).toBe(false); // bottom padding
    expect(isOutsideRect(RECT, 12, 92)).toBe(false); // corner on the edge
  });

  it("a padding tap keeps the dialog open; an outside tap closes it", () => {
    const padding = fakeDialog();
    expect(closeDialogOnBackdropTap(padding, { clientX: 12 + 9, clientY: 300 })).toBe(false);
    expect(padding.closed).toBe(0);

    const outside = fakeDialog();
    expect(closeDialogOnBackdropTap(outside, { clientX: 187, clientY: 620 })).toBe(true);
    expect(outside.closed).toBe(1);
  });
});
