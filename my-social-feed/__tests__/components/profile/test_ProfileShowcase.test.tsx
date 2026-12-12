/** The themed top of a profile: banner, picture, name, bio, Top Friends, reports. */
import React from "react";
import { render, screen } from "@testing-library/react";
import ProfileShowcase from "@/components/profile/ProfileShowcase";
import { DEFAULT_THEME } from "@/lib/profileTheme";

jest.mock("next/link", () => {
  const Link = ({ children, href }: { children: React.ReactNode; href: string }) =>
    React.createElement("a", { href }, children);
  return Link;
});
jest.mock("@/components/ReportButton", () => ({
  __esModule: true,
  default: ({ endpoint, subject }: { endpoint: string; subject: string }) => (
    <button type="button" data-endpoint={endpoint}>Report {subject}</button>
  ),
}));

const PROFILE = {
  username: "alice",
  bio: "Hello\nthere",
  profile_picture_url: "https://img.example/alice.jpg",
  banner_url: "https://img.example/banner.jpg",
  theme: { background: "#1b1030", card: "#fff8ee", text: "#2a1d12", accent: "#a3341c", font: "serif" as const },
  top_friends: [{ username: "bob", profile_picture_url: null }],
};

test("shows everything with report buttons for the picture and the banner", () => {
  render(<ProfileShowcase profile={PROFILE} />);
  expect(screen.getByRole("heading", { name: "alice" })).toBeInTheDocument();
  expect(screen.getByAltText("alice's banner")).toHaveAttribute("src", PROFILE.banner_url);
  expect(screen.getByText(/Hello/)).toBeInTheDocument();
  const endpoints = screen.getAllByRole("button").map((b) => b.getAttribute("data-endpoint"));
  expect(endpoints).toEqual(["/profile/alice/report-picture", "/profile/alice/report-banner"]);
});

test("applies the theme as CSS variables", () => {
  render(<ProfileShowcase profile={PROFILE} />);
  const showcase = screen.getByTestId("profile-showcase");
  expect(showcase.style.getPropertyValue("--profile-card")).toBe("#fff8ee");
  expect(showcase.style.getPropertyValue("--profile-accent")).toBe("#a3341c");
});

test("a profile without a theme or images uses the default look", () => {
  render(<ProfileShowcase profile={{ username: "bob", bio: "", theme: null }} />);
  expect(screen.getByTestId("profile-showcase").style.getPropertyValue("--profile-bg")).toBe(DEFAULT_THEME.background);
  expect(screen.getByText("No bio yet.")).toBeInTheDocument();
  expect(screen.queryAllByRole("img")).toHaveLength(0);
  expect(screen.queryAllByRole("button")).toHaveLength(0);
});

test("the editor's preview has no report buttons and no friend links", () => {
  render(<ProfileShowcase profile={PROFILE} preview />);
  expect(screen.queryAllByRole("button")).toHaveLength(0);
  expect(screen.queryAllByRole("link")).toHaveLength(0);
});

test("usernames are escaped in report paths", () => {
  render(<ProfileShowcase profile={{ ...PROFILE, username: "a/b" }} />);
  expect(screen.getAllByRole("button")[0].getAttribute("data-endpoint")).toBe("/profile/a%2Fb/report-picture");
});

test("the owner's own page goes under the card, but not in the editor's preview", () => {
  const { rerender } = render(<ProfileShowcase profile={{ ...PROFILE, has_canvas: true }} />);
  expect(screen.getByTitle("alice's page")).toBeInTheDocument();
  rerender(<ProfileShowcase profile={{ ...PROFILE, has_canvas: true }} preview />);
  expect(screen.queryByTitle("alice's page")).toBeNull();
  rerender(<ProfileShowcase profile={{ ...PROFILE, has_canvas: false }} />);
  expect(screen.queryByTitle("alice's page")).toBeNull();
});
