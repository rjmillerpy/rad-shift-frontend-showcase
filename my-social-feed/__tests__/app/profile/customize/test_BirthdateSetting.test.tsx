/** Setting a birthdate once, confirmed, shown back as a range. */
import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import BirthdateSetting from "@/app/profile/customize/BirthdateSetting";
import api from "@/lib/api";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn(), put: jest.fn() } }));
const mockApi = api as unknown as { get: jest.Mock; put: jest.Mock };

beforeEach(() => jest.resetAllMocks());

test("asks to confirm, then shows only the range", async () => {
  mockApi.get.mockResolvedValue({ data: { is_set: false, age_range: null, is_adult: false } });
  mockApi.put.mockResolvedValue({ data: { is_set: true, age_range: "25–30", is_adult: true } });
  await act(async () => { render(<BirthdateSetting />); });
  fireEvent.change(screen.getByLabelText("Birthdate"), { target: { value: "1999-06-01" } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(mockApi.put).not.toHaveBeenCalled();
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Yes, save" })); });
  expect(mockApi.put).toHaveBeenCalledWith("/profile/me/birthdate", { birthdate: "1999-06-01" });
  expect(screen.getByText(/age range 25–30/)).toBeInTheDocument();
});

test("already set: nothing to edit", async () => {
  mockApi.get.mockResolvedValue({ data: { is_set: true, age_range: "18–24", is_adult: true } });
  await act(async () => { render(<BirthdateSetting />); });
  expect(screen.queryByLabelText("Birthdate")).not.toBeInTheDocument();
});
