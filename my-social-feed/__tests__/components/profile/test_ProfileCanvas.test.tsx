/** Someone's own page, in a locked frame under their profile card. */
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import ProfileCanvas, { CANVAS_SANDBOX } from "@/components/profile/ProfileCanvas";
import { fullText } from "../../../test-utils/fullText";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { post: jest.fn() } }));

test("loads the page from the API in a sandbox without the site's origin", () => {
  render(<ProfileCanvas username="a b" />);
  const frame = screen.getByTitle("a b's page");
  expect(frame.getAttribute("src")).toMatch(/\/profile\/a%20b\/canvas$/);
  expect(frame).toHaveAttribute("sandbox", CANVAS_SANDBOX);
  expect(CANVAS_SANDBOX).not.toMatch(/allow-same-origin|allow-top-navigation|allow-forms/);
});

test("the label and controls sit outside the frame", () => {
  localStorage.setItem("token", "t"); // the report button is for signed-in readers
  render(<ProfileCanvas username="ann" />);
  expect(screen.getByText(fullText("Made by @ann"))).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Report/ })).toBeInTheDocument();
  expect(screen.getByTitle("ann's page").contains(screen.getByText(fullText("Made by @ann")))).toBe(false);
  localStorage.removeItem("token");
});

test("a visitor can switch to the plain profile and back", () => {
  render(<ProfileCanvas username="ann" />);
  fireEvent.click(screen.getByRole("button", { name: "Plain profile" }));
  expect(screen.queryByTitle("ann's page")).toBeNull();
  expect(screen.getByRole("button", { name: "Show their page" })).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(screen.getByRole("button", { name: "Show their page" }));
  expect(screen.getByTitle("ann's page")).toBeInTheDocument();
});

test("the switch is drawn in the profile's own colours, so it's always readable", () => {
  render(<ProfileCanvas username="ann" />);
  const button = screen.getByRole("button", { name: "Plain profile" });
  expect(button.style.color).toBe("var(--profile-text)");
  expect(button.style.background).toBe("var(--profile-card)");
});
