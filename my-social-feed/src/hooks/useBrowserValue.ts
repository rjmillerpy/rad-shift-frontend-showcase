import { useSyncExternalStore } from "react";

const neverChanges = () => () => {};

/**
 * A value only the browser can work out, such as today's date in the reader's
 * own timezone and language.
 *
 * The server and the browser's first (hydrating) render both get null, so
 * they agree and React does not throw a hydration error (#418); the browser
 * then renders again with the real value. Outside hydration the value is
 * there from the first render. `read` must return the same value when
 * nothing has changed (a string or number, not a new object each call).
 */
export function useBrowserValue<T>(read: () => T): T | null {
  return useSyncExternalStore<T | null>(neverChanges, read, () => null);
}
