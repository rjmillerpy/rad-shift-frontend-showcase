/** Opting in to Dunk mode. */
import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import DunkModeToggle from "@/app/profile/customize/DunkModeToggle";
import api from "@/lib/api";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn(), put: jest.fn() } }));
const mockApi = api as unknown as { get: jest.Mock; put: jest.Mock };

beforeEach(() => jest.clearAllMocks());

test("loads the setting and turns it on", async () => {
  mockApi.get.mockResolvedValue({ data: { enabled: false } });
  mockApi.put.mockResolvedValue({ data: { enabled: true } });
  await act(async () => { render(<DunkModeToggle />); });
  const box = screen.getByRole("checkbox");
  expect(box).not.toBeChecked();
  await act(async () => { fireEvent.click(box); });
  expect(mockApi.put).toHaveBeenCalledWith("/posts/dunk-mode", { enabled: true });
  expect(box).toBeChecked();
  expect(screen.getByRole("status")).toHaveTextContent("Dunk mode on.");
});

test("says when it can't load or change", async () => {
  mockApi.get.mockRejectedValue(new Error("offline"));
  await act(async () => { render(<DunkModeToggle />); });
  expect(screen.getByRole("checkbox")).toBeDisabled();
  expect(screen.getByRole("status")).toHaveTextContent("Couldn't load Dunk mode.");
});

test("a failed change leaves it as it was", async () => {
  mockApi.get.mockResolvedValue({ data: { enabled: true } });
  mockApi.put.mockRejectedValue(new Error("offline"));
  await act(async () => { render(<DunkModeToggle />); });
  await act(async () => { fireEvent.click(screen.getByRole("checkbox")); });
  expect(screen.getByRole("checkbox")).toBeChecked();
  expect(screen.getByRole("status")).toHaveTextContent("Couldn't change Dunk mode.");
});
