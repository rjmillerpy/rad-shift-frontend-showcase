/** A widget frame that fits its content and that the viewer can resize. */
import React, { createRef } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import ResizableFrame, { MAX_FRAME_HEIGHT, MIN_FRAME_HEIGHT, clampHeight } from "@/components/ResizableFrame";

// jsdom has no PointerEvent; a MouseEvent carries the same clientY.
beforeAll(() => {
  if (!("PointerEvent" in window)) {
    class PointerEventStub extends MouseEvent {
      pointerId: number;
      constructor(type: string, init: PointerEventInit = {}) { super(type, init); this.pointerId = init.pointerId ?? 0; }
    }
    Object.assign(window, { PointerEvent: PointerEventStub });
  }
});

function setup(initialHeight = 300) {
  const ref = createRef<HTMLIFrameElement>();
  const view = render(<ResizableFrame frameRef={ref} src="https://api.test/w" sandbox="allow-scripts" title="Game" initialHeight={initialHeight} />);
  const frame = screen.getByTitle("Game") as HTMLIFrameElement;
  const report = (height: unknown, overrides: Partial<MessageEventInit> = {}) =>
    act(() => {
      window.dispatchEvent(new MessageEvent("message", {
        data: { type: "radshift:size", height }, origin: "null", source: frame.contentWindow, ...overrides,
      }));
    });
  return { frame, report, handle: screen.getByRole("separator", { name: "Resize Game" }), view, ref };
}

test("starts at the widget's size, sandboxed", () => {
  const { frame, ref } = setup();
  expect(frame).toHaveStyle({ height: "300px" });
  expect(frame).toHaveAttribute("sandbox", "allow-scripts");
  expect(ref.current).toBe(frame);
});

test("grows when the widget's content grows, and back again", () => {
  const { frame, report } = setup();
  report(520);
  expect(frame).toHaveStyle({ height: "520px" });
  report(250);
  expect(frame).toHaveStyle({ height: "300px" });
});

test("no taller than the cap, however tall the widget says it is", () => {
  const { frame, report } = setup();
  report(1e9);
  expect(frame).toHaveStyle({ height: `${MAX_FRAME_HEIGHT}px` });
});

test.each([
  ["another window", { source: window }],
  ["a real origin", { origin: "https://evil.example" }],
])("ignores sizes from %s", (_, overrides) => {
  const { frame, report } = setup();
  report(700, overrides);
  expect(frame).toHaveStyle({ height: "300px" });
});

test("ignores other messages and nonsense heights", () => {
  const { frame, report } = setup();
  report("tall");
  act(() => { window.dispatchEvent(new MessageEvent("message", { data: { type: "other", height: 900 }, origin: "null", source: frame.contentWindow })); });
  expect(frame).toHaveStyle({ height: "300px" });
});

test("arrow keys resize it, and then the content no longer does", () => {
  const { frame, report, handle } = setup();
  fireEvent.keyDown(handle, { key: "ArrowDown" });
  expect(frame).toHaveStyle({ height: "340px" });
  fireEvent.keyDown(handle, { key: "ArrowUp" });
  fireEvent.keyDown(handle, { key: "ArrowUp" });
  expect(frame).toHaveStyle({ height: "260px" });
  report(600);
  expect(frame).toHaveStyle({ height: "260px" });
  expect(handle).toHaveAttribute("aria-valuenow", "260");
});

test("double-click hands sizing back to the content", () => {
  const { frame, report, handle } = setup();
  fireEvent.keyDown(handle, { key: "ArrowDown" });
  fireEvent.doubleClick(handle);
  expect(frame).toHaveStyle({ height: "300px" });
  report(600);
  expect(frame).toHaveStyle({ height: "600px" });
});

test("dragging the bar resizes it", () => {
  const { frame, handle } = setup();
  fireEvent.pointerDown(handle, { clientY: 100, pointerId: 1 });
  fireEvent.pointerMove(handle, { clientY: 250, pointerId: 1 });
  fireEvent.pointerUp(handle, { pointerId: 1 });
  fireEvent.pointerMove(handle, { clientY: 900, pointerId: 1 });
  expect(frame).toHaveStyle({ height: "450px" });
});

test("a new widget size starts over", () => {
  const { frame, handle, view, ref } = setup();
  fireEvent.keyDown(handle, { key: "ArrowDown" });
  view.rerender(<ResizableFrame frameRef={ref} src="https://api.test/w" sandbox="allow-scripts" title="Game" initialHeight={600} />);
  expect(frame).toHaveStyle({ height: "600px" });
});

test("heights stay within the limits", () => {
  expect(clampHeight(5)).toBe(MIN_FRAME_HEIGHT);
  expect(clampHeight(400.6)).toBe(401);
});

test("can show a document it's given instead of a URL", () => {
  const ref = createRef<HTMLIFrameElement>();
  render(<ResizableFrame frameRef={ref} srcDoc="<p>x</p>" sandbox="allow-scripts" title="Doc" initialHeight={200} />);
  expect(screen.getByTitle("Doc")).toHaveAttribute("srcdoc", "<p>x</p>");
  expect(screen.getByTitle("Doc")).not.toHaveAttribute("src");
});
