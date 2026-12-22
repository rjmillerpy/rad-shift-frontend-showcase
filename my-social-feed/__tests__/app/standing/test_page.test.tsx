/** Decisions about you: what, why, and one appeal each. */
import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import api from "@/lib/api";
import StandingPage from "@/app/standing/page";
import { refusal } from "../../components/groups/_fixtures";
import { fullText } from "../../../test-utils/fullText";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() } }));
const mockApi = api as unknown as { get: jest.Mock; post: jest.Mock; put: jest.Mock; delete: jest.Mock };

const decision = { id: 3, what: "Your post was removed", about: "buy coins", until: null, rule: "Spam", reason: "ads", decided_at: 1_797_000_000, can_appeal: true, appeal: null };
const open = async (extra: object) => {
  mockApi.get.mockResolvedValue({ data: { banned: false, suspended_until: null, decisions: [], ...extra } });
  await act(async () => { render(<StandingPage />); });
};
beforeEach(() => jest.resetAllMocks());

test("appealing once", async () => {
  await open({ decisions: [decision] });
  expect(screen.getByText("buy coins")).toBeInTheDocument();
  fireEvent.click(screen.getByText("Appeal"));
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "It was a joke" } });
  mockApi.post.mockRejectedValueOnce(refusal("You\x27ve already appealed this decision", 409));
  await act(async () => { fireEvent.click(screen.getByText("Send appeal")); });
  expect(screen.getByRole("alert")).toHaveTextContent("already appealed");
  mockApi.post.mockResolvedValue({});
  mockApi.get.mockResolvedValue({ data: { banned: false, suspended_until: null, decisions: [{ ...decision, can_appeal: false, appeal: { status: "pending", text: "x", note: null } }] } });
  await act(async () => { fireEvent.click(screen.getByText("Send appeal")); });
  expect(mockApi.post).toHaveBeenCalledWith("/moderation/decisions/3/appeal", { text: "It was a joke" });
  expect(screen.getByText(/waiting for a moderator/)).toBeInTheDocument();
  expect(screen.queryByText("Appeal")).not.toBeInTheDocument();
});

test("a suspended account sees until when, and can only log out", async () => {
  await open({ suspended_until: 4_000_000_000, decisions: [{ ...decision, until: 4_000_000_000, appeal: { status: "upheld", text: "x", note: "It was an ad" } }] });
  expect(screen.getByRole("alert")).toHaveTextContent(/suspended until/);
  expect(screen.getByText(fullText(/They wrote: It was an ad/))).toBeInTheDocument();
  expect(screen.getByText("Log out")).toBeInTheDocument();
  expect(screen.queryByText("Back to RadShift")).not.toBeInTheDocument();
});

test("banned, clean, and unreachable", async () => {
  await open({ banned: true });
  expect(screen.getByRole("alert")).toHaveTextContent("banned");
});
test("nothing decided", async () => {
  await open({});
  expect(screen.getByText("No moderator has made a decision about you.")).toBeInTheDocument();
  expect(screen.getByText("Back to RadShift")).toBeInTheDocument();
});
test("unreachable", async () => {
  mockApi.get.mockRejectedValue(new Error("down"));
  await act(async () => { render(<StandingPage />); });
  expect(screen.getByRole("alert")).toHaveTextContent("Couldn\x27t load this page");
});
