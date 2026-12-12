/** Watching stories: order, timing, pausing, keys, widgets, and the owner's tools. */
import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import StoryViewer, { STORY_SHOW_MS } from "@/components/stories/StoryViewer";
import api from "@/lib/api";
import type { Story } from "@/types/story";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), delete: jest.fn() } }));
const mockApi = api as unknown as { get: jest.Mock; post: jest.Mock; delete: jest.Mock };

const now = Math.floor(Date.now() / 1000);
const story = (id: number, extra: Partial<Story> = {}): Story => ({
  id, username: "ann", text: `story ${id}`, background: "ocean", background_color: "#0b4f7c", image_url: null,
  widget: null, created_at: now - 120, expires_at: now + 3600, seen: false, is_mine: false, ...extra,
});

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  localStorage.setItem("token", "t");
  mockApi.post.mockResolvedValue({ data: {} });
});
afterEach(() => { jest.useRealTimers(); localStorage.clear(); });

async function open(stories: Story[], onClose = jest.fn()) {
  mockApi.get.mockResolvedValue({ data: { stories } });
  await act(async () => { render(<StoryViewer username="ann" onClose={onClose} />); });
  return onClose;
}

test("starts at the first unseen story, marks it seen, then moves on by itself", async () => {
  const onClose = await open([story(1, { seen: true }), story(2), story(3)]);
  expect(screen.getByText("story 2")).toBeInTheDocument();
  expect(mockApi.post).toHaveBeenCalledWith("/stories/2/view");
  await act(async () => { jest.advanceTimersByTime(STORY_SHOW_MS); });
  expect(screen.getByText("story 3")).toBeInTheDocument();
  await act(async () => { jest.advanceTimersByTime(STORY_SHOW_MS); });
  expect(onClose).toHaveBeenCalled();
  expect(onClose.mock.calls[0][0].every((s: Story) => s.seen)).toBe(true);
});

test("pause holds it; keys move and close", async () => {
  const onClose = await open([story(1), story(2)]);
  fireEvent.click(screen.getByRole("button", { name: "Pause" }));
  await act(async () => { jest.advanceTimersByTime(STORY_SHOW_MS * 2); });
  expect(screen.getByText("story 1")).toBeInTheDocument();
  fireEvent.keyDown(window, { key: "ArrowRight" });
  expect(screen.getByText("story 2")).toBeInTheDocument();
  fireEvent.keyDown(window, { key: "ArrowLeft" });
  expect(screen.getByText("story 1")).toBeInTheDocument();
  fireEvent.keyDown(window, { key: "Escape" });
  expect(onClose).toHaveBeenCalled();
});

test("a widget story waits for you and offers the widget to play", async () => {
  await open([story(1, { widget: { id: 9, title: "Tidepool", icon_emoji: "🐚", width: 480, height: 360 } }), story(2)]);
  expect(screen.getByTestId("widget-embed-9")).toBeInTheDocument();
  await act(async () => { jest.advanceTimersByTime(STORY_SHOW_MS * 3); });
  expect(screen.getByText("story 1")).toBeInTheDocument();
});

test("pictures have alt text", async () => {
  await open([story(1, { image_url: "https://b.s3/stories/a.jpg", text: null })]);
  expect(screen.getByAltText("ann's story picture")).toHaveAttribute("src", "https://b.s3/stories/a.jpg");
});

test("others can report; they can't see viewers", async () => {
  await open([story(1)]);
  expect(screen.getByRole("button", { name: /report/i })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Who saw it" })).toBeNull();
});

test("the owner sees who saw it and can delete, after confirming", async () => {
  const onClose = await open([story(1, { is_mine: true })]);
  expect(mockApi.post).not.toHaveBeenCalled(); // your own view isn't counted
  mockApi.get.mockResolvedValue({ data: { viewers: [{ username: "ben", viewed_at: now - 60 }], count: 1 } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Who saw it" })); });
  expect(screen.getByText(/@ben/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Delete" }));
  mockApi.delete.mockResolvedValue({ data: { status: "deleted" } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Yes, delete it" })); });
  expect(mockApi.delete).toHaveBeenCalledWith("/stories/1");
  expect(onClose).toHaveBeenCalledWith([]);
});

test("no stories", async () => {
  await open([]);
  expect(screen.getByText("No stories right now.")).toBeInTheDocument();
});

test("the header keeps the time and position on one line, and Report reads on the dark backdrop", async () => {
  await open([story(1), story(2)]);
  expect(screen.getByText("2m ago · 1 of 2")).toHaveStyle({ whiteSpace: "nowrap" });
  expect(screen.getByRole("button", { name: "Report story" })).toHaveStyle({ color: "#ffb3a7" });
});
