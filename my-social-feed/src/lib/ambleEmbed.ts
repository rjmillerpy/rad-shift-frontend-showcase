/**
 * A feed mode opened inside Amble (product roadmap Phase 5): Amble shows the
 * mode's own page in a same-origin frame over the town, so the mode is the
 * same one its tab shows, and the game's keyboard capture never sees what
 * the reader types into it. The page asks Amble to close it with a message.
 */
export const AMBLE_PATH = "/amble";
export const CLOSE_MODE_MESSAGE = "amble:closeMode";

/** True when this page is framed by Amble on the same site. */
export function isInsideAmble(win: Window): boolean {
  if (win.parent === win) return false;
  try {
    return win.parent.location.pathname.startsWith(AMBLE_PATH);
  } catch {
    return false; // framed by another site: not Amble
  }
}

/** Ask the Amble page around this one to close it. */
export function requestClose(win: Window): void {
  win.parent.postMessage({ type: CLOSE_MODE_MESSAGE }, win.location.origin);
}

/** Whether a message is this site's own close request, from the frame it names. */
export function isCloseRequest(event: MessageEvent, origin: string, frame: Window | null): boolean {
  return (
    event.origin === origin &&
    frame !== null &&
    event.source === frame &&
    (event.data as { type?: unknown } | null)?.type === CLOSE_MODE_MESSAGE
  );
}

/** Escape closes the mode, unless the reader is typing or the page used the key itself. */
export function shouldCloseOnKey(event: KeyboardEvent): boolean {
  if (event.key !== "Escape" || event.defaultPrevented) return false;
  const target = event.target;
  if (!(target instanceof HTMLElement)) return true;
  return !(target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
}
