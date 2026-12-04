import { CLOSE_MODE_MESSAGE, isCloseRequest, isInsideAmble, requestClose, shouldCloseOnKey } from "@/lib/ambleEmbed";

const framed = (parent: object) => ({ parent, location: { origin: "https://app.test" } }) as unknown as Window;

describe("isInsideAmble", () => {
  it("is false for a page that isn't framed", () => {
    expect(isInsideAmble(window)).toBe(false);
  });

  it("is true framed by an Amble page, false by any other page", () => {
    expect(isInsideAmble(framed({ location: { pathname: "/amble" } }))).toBe(true);
    expect(isInsideAmble(framed({ location: { pathname: "/newspaper" } }))).toBe(false);
  });

  it("is false framed by another site, whose location can't be read", () => {
    const foreign = { get location(): never { throw new DOMException("cross-origin", "SecurityError"); } };
    expect(isInsideAmble(framed(foreign))).toBe(false);
  });
});

describe("requestClose", () => {
  it("posts the close message to the parent, to this site only", () => {
    const parent = { postMessage: jest.fn() };
    requestClose(framed(parent));
    expect(parent.postMessage).toHaveBeenCalledWith({ type: CLOSE_MODE_MESSAGE }, "https://app.test");
  });
});

describe("isCloseRequest", () => {
  const frame = {} as Window;
  const message = (over: Partial<MessageEvent> = {}) =>
    ({ origin: "https://app.test", source: frame, data: { type: CLOSE_MODE_MESSAGE }, ...over }) as MessageEvent;

  it("accepts the close message from this site's own frame", () => {
    expect(isCloseRequest(message(), "https://app.test", frame)).toBe(true);
  });

  it.each([
    ["another origin", { origin: "https://evil.test" }],
    ["another window", { source: {} as Window }],
    ["another message", { data: { type: "hello" } }],
    ["no data", { data: null }],
  ])("refuses %s", (_, over) => {
    expect(isCloseRequest(message(over as Partial<MessageEvent>), "https://app.test", frame)).toBe(false);
  });

  it("refuses everything when there is no frame", () => {
    expect(isCloseRequest(message(), "https://app.test", null)).toBe(false);
  });
});

describe("shouldCloseOnKey", () => {
  const key = (k: string, target: EventTarget | null = document.body, prevented = false) =>
    ({ key: k, target, defaultPrevented: prevented }) as unknown as KeyboardEvent;

  it("closes on Escape from the page", () => {
    expect(shouldCloseOnKey(key("Escape"))).toBe(true);
    expect(shouldCloseOnKey(key("Escape", null))).toBe(true);
  });

  it("leaves other keys, keys the page used, and typing alone", () => {
    expect(shouldCloseOnKey(key("Enter"))).toBe(false);
    expect(shouldCloseOnKey(key("Escape", document.body, true))).toBe(false);
    for (const tag of ["input", "textarea", "select"]) {
      expect(shouldCloseOnKey(key("Escape", document.createElement(tag)))).toBe(false);
    }
    const editable = document.createElement("div");
    Object.defineProperty(editable, "isContentEditable", { value: true });
    expect(shouldCloseOnKey(key("Escape", editable))).toBe(false);
  });
});
