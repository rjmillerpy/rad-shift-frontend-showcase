/** The dunk scene: the post, who dunked on whom, and ways to close it. */
import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import DunkOverlay, { DUNK_SHOW_MS } from "@/components/dunk/DunkOverlay";
import type { Dunk } from "@/types/dunk";

const GOT: Dunk = { key: "r:1", kind: "ratioed", post_id: 1, post_text: "my hot take", post_author: "ann", reply_text: null };
const WON: Dunk = { key: "w:9", kind: "you_ratioed", post_id: 2, post_text: "their take", post_author: "bob", reply_text: "a better take" };

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test("being ratioed shows your post", () => {
  render(<DunkOverlay dunk={GOT} onDone={jest.fn()} />);
  expect(screen.getByRole("dialog", { name: "You got ratioed!" })).toBeInTheDocument();
  expect(screen.getByText("my hot take")).toBeInTheDocument();
  expect(screen.queryByText(/Your reply/)).toBeNull();
});

test("ratioing someone shows their post and your winning reply", () => {
  render(<DunkOverlay dunk={WON} onDone={jest.fn()} />);
  expect(screen.getByRole("dialog", { name: "You ratioed @bob!" })).toBeInTheDocument();
  expect(screen.getByText("their take")).toBeInTheDocument();
  expect(screen.getByText("a better take")).toBeInTheDocument();
});

test("the button has focus and closes it; so do Esc and time", () => {
  const onDone = jest.fn();
  render(<DunkOverlay dunk={GOT} onDone={onDone} />);
  expect(screen.getByRole("button", { name: "Nice" })).toHaveFocus();
  fireEvent.click(screen.getByRole("button", { name: "Nice" }));
  fireEvent.keyDown(window, { key: "Escape" });
  act(() => { jest.advanceTimersByTime(DUNK_SHOW_MS); });
  expect(onDone).toHaveBeenCalledTimes(3);
});

test("long posts are cut short", () => {
  render(<DunkOverlay dunk={{ ...GOT, post_text: "x".repeat(500) }} onDone={jest.fn()} />);
  expect(screen.getByText(/^x+…$/).textContent).toHaveLength(181);
});

test("stands still for people who turn off motion", () => {
  render(<DunkOverlay dunk={GOT} onDone={jest.fn()} />);
  expect(document.querySelector("style")?.textContent).toMatch(/prefers-reduced-motion: reduce\) \{ \.dunk-ball, \.dunk-card, \.dunk-word \{ animation: none/);
});
