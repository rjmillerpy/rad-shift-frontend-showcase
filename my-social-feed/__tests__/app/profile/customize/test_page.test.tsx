/** The profile page editor: load, preview live, save or reset the theme. */
import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import CustomizeProfilePage from "@/app/profile/customize/page";
import api from "@/lib/api";
import { DEFAULT_THEME } from "@/lib/profileTheme";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn(), put: jest.fn(), post: jest.fn(), delete: jest.fn() } }));
jest.mock("next/link", () => {
  const Link = ({ children, href }: { children: React.ReactNode; href: string }) =>
    React.createElement("a", { href }, children);
  return Link;
});
const mockApi = api as unknown as { get: jest.Mock; put: jest.Mock };

const SAVED = { background: "#1b1030", card: "#fff8ee", text: "#2a1d12", accent: "#a3341c", font: "serif" };
const ME = { username: "alice", bio: "hi", profile_picture_url: null, banner_url: null, theme: SAVED, top_friends: [], posts: [] };

beforeEach(() => {
  jest.clearAllMocks();
  mockApi.get.mockImplementation((url: string) =>
    Promise.resolve({ data: url === "/profile/me" ? ME : { users: [], has_more: false } }));
});

async function renderPage() {
  await act(async () => { render(<CustomizeProfilePage />); });
}

const preview = () => screen.getByTestId("profile-showcase");

test("loads the saved theme into the form and the preview", async () => {
  await renderPage();
  expect(screen.getByLabelText("Card colour")).toHaveValue("#fff8ee");
  expect(preview().style.getPropertyValue("--profile-bg")).toBe("#1b1030");
  expect(screen.getByRole("link", { name: "like this" })).toHaveAttribute("href", "/profile/alice");
});

test("the preview follows the form before anything is saved", async () => {
  await renderPage();
  fireEvent.change(screen.getByLabelText("Page colour"), { target: { value: "#003300" } });
  expect(preview().style.getPropertyValue("--profile-bg")).toBe("#003300");
  expect(mockApi.put).not.toHaveBeenCalled();
});

test("saves the theme", async () => {
  mockApi.put.mockResolvedValue({ data: { theme: SAVED } });
  await renderPage();
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Save theme" })); });
  expect(mockApi.put).toHaveBeenCalledWith("/profile/me/theme", { theme: SAVED });
  expect(screen.getByText("Theme saved.")).toBeInTheDocument();
});

test("an unreadable theme can't be saved", async () => {
  await renderPage();
  fireEvent.change(screen.getByLabelText("Text colour"), { target: { value: "#fff8ee" } });
  expect(screen.getByRole("button", { name: "Save theme" })).toBeDisabled();
});

test("goes back to the default look", async () => {
  mockApi.put.mockResolvedValue({ data: { theme: null } });
  await renderPage();
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Use the default look" })); });
  expect(mockApi.put).toHaveBeenCalledWith("/profile/me/theme", { theme: null });
  expect(screen.getByLabelText("Card colour")).toHaveValue(DEFAULT_THEME.card);
  expect(screen.getByText("Back to the default look.")).toBeInTheDocument();
});

test("shows the server's reason when a save is refused", async () => {
  mockApi.put.mockRejectedValue({ response: { data: { detail: [{ msg: "Value error, The accent colour needs more contrast" }] } } });
  await renderPage();
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Save theme" })); });
  expect(screen.getByText("The accent colour needs more contrast")).toBeInTheDocument();
});

test("asks you to log in when the profile can't load", async () => {
  mockApi.get.mockRejectedValue({ response: { status: 401, data: { detail: "Missing Authorization Header" } } });
  await renderPage();
  expect(screen.getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/login");
});
