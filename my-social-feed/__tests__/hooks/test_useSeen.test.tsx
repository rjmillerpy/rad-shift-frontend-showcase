/** @jest-environment jsdom */

import { act, cleanup, render, screen } from "@testing-library/react";
import { useSeen } from "@/hooks/useSeen";
import { markSeen } from "@/lib/seenPosts";

jest.mock("@/lib/seenPosts", () => ({ markSeen: jest.fn() }));

const originalObserver = globalThis.IntersectionObserver;
const observe = jest.fn();
const unobserve = jest.fn();
const disconnect = jest.fn();
let notify: IntersectionObserverCallback;
const Observer = jest.fn((callback: IntersectionObserverCallback) => {
  notify = callback;
  return { observe, unobserve, disconnect };
});

function Post({ id }: { id: number }) {
  const ref = useSeen(id);
  return <article ref={ref} data-testid={`post-${id}`} />;
}

function intersect(target: Element, ratio: number, shownHeight = ratio * 100, screenHeight = 800) {
  const entry = {
    target,
    intersectionRatio: ratio,
    isIntersecting: ratio > 0,
    intersectionRect: { height: shownHeight },
    rootBounds: { height: screenHeight },
  } as unknown as IntersectionObserverEntry;
  act(() => notify([entry], {} as IntersectionObserver));
}

function advance(ms: number) {
  act(() => {
    jest.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  localStorage.setItem("token", "reader");
  globalThis.IntersectionObserver = Observer as unknown as typeof IntersectionObserver;
});

afterEach(() => {
  cleanup();
  globalThis.IntersectionObserver = originalObserver;
  localStorage.clear();
  jest.clearAllMocks();
  jest.useRealTimers();
});

it("shares one observer and reports only after a full second at half visibility", () => {
  render(<><Post id={1} /><Post id={2} /></>);
  expect(Observer).toHaveBeenCalledTimes(1);
  expect(Observer).toHaveBeenCalledWith(expect.any(Function), { threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.5] });
  expect(observe).toHaveBeenCalledTimes(2);
  const first = screen.getByTestId("post-1");
  intersect(first, 0.5);
  intersect(screen.getByTestId("post-2"), 0.49);
  advance(999);
  expect(markSeen).not.toHaveBeenCalled();
  advance(1);
  expect(markSeen).toHaveBeenCalledWith(1);
  expect(unobserve).toHaveBeenCalledWith(first);
  intersect(first, 1);
  advance(1000);
  expect(markSeen).toHaveBeenCalledTimes(1);
});

it("starts a fresh second after dropping below half visibility", () => {
  render(<Post id={3} />);
  const element = screen.getByTestId("post-3");
  intersect(element, 0.8);
  advance(900);
  intersect(element, 0.49);
  advance(1000);
  expect(markSeen).not.toHaveBeenCalled();
  intersect(element, 1);
  advance(999);
  expect(markSeen).not.toHaveBeenCalled();
  advance(1);
  expect(markSeen).toHaveBeenCalledWith(3);
});

it("cancels pending impressions when a post is replaced or unmounted", () => {
  const { rerender, unmount } = render(<Post id={4} />);
  intersect(screen.getByTestId("post-4"), 1);
  advance(500);
  rerender(<Post id={5} />);
  intersect(screen.getByTestId("post-5"), 1);
  advance(500);
  unmount();
  advance(1000);
  expect(markSeen).not.toHaveBeenCalled();
});

it("does not count time spent signed out", () => {
  localStorage.removeItem("token");
  render(<Post id={6} />);
  intersect(screen.getByTestId("post-6"), 1);
  advance(1000);
  expect(markSeen).not.toHaveBeenCalled();
});

it("does nothing without IntersectionObserver", () => {
  Reflect.deleteProperty(globalThis, "IntersectionObserver");
  render(<Post id={7} />);
  advance(1000);
  expect(markSeen).not.toHaveBeenCalled();
});

test("a post taller than two screens counts once it fills half the screen", () => {
  render(<Post id={77} />);
  const tall = screen.getByTestId("post-77");
  intersect(tall, 0.3, 500, 800);
  advance(1000);
  expect(markSeen).toHaveBeenCalledWith(77);
});
