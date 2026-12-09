/**
 * Backdrop tap for modal <dialog>s. A click whose target is the dialog element can be a tap on
 * the backdrop *or* a tap on the dialog's own padding (the padding belongs to the dialog, not to
 * a child). Only the backdrop should close it, so decide by where the tap landed.
 */
export type Rect = { left: number; right: number; top: number; bottom: number };

/** True when (x, y) lies outside the rectangle. Points on the edge count as inside. */
export function isOutsideRect(rect: Rect, x: number, y: number): boolean {
  return x < rect.left || x > rect.right || y < rect.top || y > rect.bottom;
}

/** Close the dialog only if the click landed outside its border box (i.e. on the backdrop). */
export function closeDialogOnBackdropTap(
  dialog: { getBoundingClientRect: () => Rect; close: () => void },
  event: { clientX: number; clientY: number },
): boolean {
  if (!isOutsideRect(dialog.getBoundingClientRect(), event.clientX, event.clientY)) return false;
  dialog.close();
  return true;
}
