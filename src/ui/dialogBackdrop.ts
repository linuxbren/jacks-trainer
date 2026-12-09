/**
 * Backdrop tap for modal <dialog>s. A click whose target is the dialog element can be a tap on
 * the backdrop *or* a tap on the dialog's own padding (the padding belongs to the dialog, not to
 * a child). Only the backdrop should close it, so decide by where the tap landed.
 *
 * Keyboard and assistive "clicks" (Enter/Space on a button) also bubble to the dialog, but they
 * fire at (0, 0), which is outside the dialog's rect. Their target is the button, not the dialog,
 * so requiring event.target === dialog keeps the window open for them.
 */
export type Rect = { left: number; right: number; top: number; bottom: number };

/** True when (x, y) lies outside the rectangle. Points on the edge count as inside. */
export function isOutsideRect(rect: Rect, x: number, y: number): boolean {
  return x < rect.left || x > rect.right || y < rect.top || y > rect.bottom;
}

/**
 * Close the dialog only if the click's target is the dialog itself and it landed outside the
 * dialog's border box (i.e. on the backdrop).
 */
export function closeDialogOnBackdropTap(
  dialog: { getBoundingClientRect: () => Rect; close: () => void },
  event: { target: unknown; clientX: number; clientY: number },
): boolean {
  if (event.target !== dialog) return false;
  if (!isOutsideRect(dialog.getBoundingClientRect(), event.clientX, event.clientY)) return false;
  dialog.close();
  return true;
}
