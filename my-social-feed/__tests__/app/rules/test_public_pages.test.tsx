/** The public pages: the rules, and how moderation is used. */
import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import api from "@/lib/api";
import RulesPage from "@/app/rules/page";
import TransparencyPage from "@/app/transparency/page";
import { SITE_RULES } from "../../components/groups/_fixtures";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() } }));
const mockApi = api as unknown as { get: jest.Mock; post: jest.Mock; put: jest.Mock; delete: jest.Mock };

jest.mock("@/components/FloatingButtons", () => () => null);
beforeEach(() => jest.resetAllMocks());

test("the rules, with opinions protected", async () => {
  mockApi.get.mockResolvedValue({ data: SITE_RULES });
  await act(async () => { render(<RulesPage />); });
  expect(screen.getByText("Spam")).toBeInTheDocument();
  expect(screen.getByText(/Opinions are never a reason/)).toBeInTheDocument();
});

test("the numbers add up", async () => {
  mockApi.get.mockResolvedValue({ data: { days: 90, actions: 4, by_rule: [{ label: "Spam", count: 4 }], by_action: [{ label: "Your post was removed", count: 4 }], appeals: 5, appeals_waiting: 1, appeals_overturned: 1, appeals_by_same_moderator: 2 } });
  await act(async () => { render(<TransparencyPage />); });
  expect(screen.getByRole("row", { name: "Decision kept 3" })).toBeInTheDocument();
  expect(screen.getByRole("row", { name: "Spam 4" })).toBeInTheDocument();
});

test("when the API is down, both say so", async () => {
  mockApi.get.mockRejectedValue(new Error("down"));
  await act(async () => { render(<><RulesPage /><TransparencyPage /></>); });
  expect(screen.getAllByRole("alert")).toHaveLength(2);
});
