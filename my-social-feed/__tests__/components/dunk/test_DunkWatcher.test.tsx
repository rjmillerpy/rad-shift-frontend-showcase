/** Fetching ratio moments, playing each once, and saying so. */
import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import DunkWatcher, { DUNK_CHECK_MS } from "@/components/dunk/DunkWatcher";
import api from "@/lib/api";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }));
const mockApi = api as unknown as { get: jest.Mock; post: jest.Mock };

const dunk = (key: string, text: string) => ({ key, kind: "ratioed", post_id: 1, post_text: text, post_author: "ann", reply_text: null });

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  localStorage.setItem("token", "t");
  mockApi.post.mockResolvedValue({ data: { dunks: [] } });
});
afterEach(() => { jest.useRealTimers(); localStorage.clear(); });

test("plays each dunk in turn and marks it seen", async () => {
  mockApi.get.mockResolvedValue({ data: { dunks: [dunk("r:1", "first"), dunk("r:2", "second")] } });
  await act(async () => { render(<DunkWatcher />); });
  expect(mockApi.get).toHaveBeenCalledWith("/posts/dunks");
  expect(screen.getByText("first")).toBeInTheDocument();
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Nice" })); });
  expect(mockApi.post).toHaveBeenCalledWith("/posts/dunks/seen", { keys: ["r:1"] });
  expect(screen.getByText("second")).toBeInTheDocument();
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Nice" })); });
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("checks again later without queueing the same dunk twice", async () => {
  mockApi.get.mockResolvedValue({ data: { dunks: [dunk("r:1", "first")] } });
  await act(async () => { render(<DunkWatcher />); });
  await act(async () => { jest.advanceTimersByTime(DUNK_CHECK_MS); });
  expect(mockApi.get).toHaveBeenCalledTimes(2);
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Nice" })); });
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("signed out or offline: nothing shown", async () => {
  localStorage.removeItem("token");
  await act(async () => { render(<DunkWatcher />); });
  expect(mockApi.get).not.toHaveBeenCalled();
  localStorage.setItem("token", "t");
  mockApi.get.mockRejectedValue(new Error("offline"));
  await act(async () => { jest.advanceTimersByTime(DUNK_CHECK_MS); });
  expect(screen.queryByRole("dialog")).toBeNull();
});
