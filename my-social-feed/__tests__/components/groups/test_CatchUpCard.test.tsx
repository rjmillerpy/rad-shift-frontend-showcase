/** @jest-environment jsdom */
import { fireEvent, render, renderHook, screen, waitFor, act } from "@testing-library/react";
import api from "@/lib/api";
import type { CatchUp } from "@/types/group";
import CatchUpCard, { useCatchUp } from "@/components/groups/CatchUpCard";
import { serve } from "./_fixtures";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn() } }));

const value: CatchUp = {
  unread: 1240,
  digest: {
    pins: [{ message_id: 1, username: "ben", text: "west gate" }],
    polls: [{ message_id: 2, question: "which route?", closes_at: 1797000000, closed: true }],
    events: [{ message_id: 3, title: "the walk", starts_at: 1797000000 }],
    threads: [{ root_id: 4, text: "supplies", replies: 12 }],
  },
};

beforeEach(() => { jest.resetAllMocks(); });

test("nothing under 500 or when the server has no digest", () => {
  const props = { dismiss: jest.fn(), onJump: jest.fn() };
  const view = render(<CatchUpCard {...props} value={{ ...value, unread: 499 }} />);
  expect(screen.queryByText("catch me up")).toBeNull();
  view.rerender(<CatchUpCard {...props} value={{ ...value, digest: null }} />);
  expect(screen.queryByText("catch me up")).toBeNull();
  view.rerender(<CatchUpCard {...props} value={{ ...value, unread: 500 }} />);
  expect(screen.getByText("catch me up")).toBeTruthy();
});

test("a single collapsed card expands all four linked sections", () => {
  const jump = jest.fn();
  render(<CatchUpCard value={value} dismiss={jest.fn()} onJump={jump} />);
  expect(screen.getByText("1,240 messages since you were last here")).toBeTruthy();
  expect(screen.queryByRole("link")).toBeNull();
  fireEvent.click(screen.getByText("catch me up"));
  expect(screen.getByText("catch me up")).toHaveAttribute("aria-expanded", "true");
  for (const title of ["pins", "polls", "events", "busiest threads"]) {
    expect(screen.getByRole("heading", { name: title })).toBeTruthy();
  }
  const links = screen.getAllByRole("link");
  expect(links).toHaveLength(4);
  links.forEach((link, index) => {
    expect(link).toHaveAttribute("href", `#message-${index + 1}`);
    fireEvent.click(link);
    expect(jump).toHaveBeenLastCalledWith(index + 1);
  });
});

test("expanded digest hides empty sections and keeps populated links", () => {
  const mixed: CatchUp = {
    unread: 520,
    digest: { pins: [], polls: [], events: [], threads: [{ root_id: 4, text: "supplies", replies: 12 }] },
  };
  render(<CatchUpCard value={mixed} dismiss={jest.fn()} onJump={jest.fn()} />);
  fireEvent.click(screen.getByText("catch me up"));
  for (const title of ["pins", "polls", "events"]) {
    expect(screen.queryByRole("heading", { name: title })).toBeNull();
  }
  expect(screen.getByRole("heading", { name: "busiest threads" })).toBeTruthy();
  expect(screen.getByRole("link")).toHaveAttribute("href", "#message-4");
  expect(screen.queryByText("nothing here.")).toBeNull();
  expect(screen.queryByText(/just conversation\./)).toBeNull();
});

test("an entirely empty digest shows one message on expansion and keeps the buttons", () => {
  const empty: CatchUp = {
    unread: 520,
    digest: { pins: [], polls: [], events: [], threads: [] },
  };
  const message = "No pins, polls, events or busy threads, just conversation.";
  render(<CatchUpCard value={empty} dismiss={jest.fn()} onJump={jest.fn()} />);
  expect(screen.queryByText(message)).toBeNull();
  fireEvent.click(screen.getByText("catch me up"));
  expect(screen.getAllByText(message)).toHaveLength(1);
  expect(screen.getAllByRole("heading")).toHaveLength(1);
  expect(screen.queryByText("nothing here.")).toBeNull();
  expect(screen.getAllByRole("button")).toHaveLength(3);
});

test("dismiss and newest are independent actions", () => {
  const dismiss = jest.fn();
  const jump = jest.fn();
  render(<CatchUpCard value={value} dismiss={dismiss} onJump={jump} />);
  fireEvent.click(screen.getByText("dismiss"));
  expect(dismiss).toHaveBeenCalledTimes(1);
  expect(jump).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("just take me to the newest"));
  expect(jump).toHaveBeenCalledWith(null);
});

test("fetch once per room and keep a dismissed digest dismissed on refresh", async () => {
  serve(api.get as jest.Mock, { "/groups/7/catch-up": value, "/groups/8/catch-up": value });
  const hook = renderHook(({ id }) => useCatchUp(id), { initialProps: { id: 7 } });
  await waitFor(() => expect(hook.result.current.catchUp).toEqual(value));
  act(() => hook.result.current.dismiss());
  hook.rerender({ id: 7 });
  expect(hook.result.current.catchUp).toBeNull();
  expect(api.get).toHaveBeenCalledTimes(1);
  hook.rerender({ id: 8 });
  await waitFor(() => expect(hook.result.current.catchUp).toEqual(value));
  expect(api.get).toHaveBeenLastCalledWith("/groups/8/catch-up");
});
