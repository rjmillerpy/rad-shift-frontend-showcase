/** Make this jsdom window look framed by Amble: its parent is an /amble page. */
export function frameInsideAmble(pathname = "/amble"): { postMessage: jest.Mock } {
  const parent = { location: { pathname }, postMessage: jest.fn() };
  jest.spyOn(window, "parent", "get").mockReturnValue(parent as unknown as Window);
  return parent;
}
