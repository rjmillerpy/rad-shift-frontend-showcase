/** Top Friends on a profile: pictures or initials, linked to each profile. */
import React from "react";
import { render, screen } from "@testing-library/react";
import TopFriendsGrid from "@/components/profile/TopFriendsGrid";

jest.mock("next/link", () => {
  const Link = ({ children, href, ...rest }: { children: React.ReactNode; href: string }) =>
    React.createElement("a", { href, ...rest }, children);
  return Link;
});

const FRIENDS = [
  { username: "bob", profile_picture_url: "https://img.example/bob.jpg" },
  { username: "carol smith", profile_picture_url: null },
];

test("lists friends in order, linked to their profiles", () => {
  render(<TopFriendsGrid friends={FRIENDS} />);
  const links = screen.getAllByRole("link");
  expect(links.map((link) => link.getAttribute("href"))).toEqual(["/profile/bob", "/profile/carol%20smith"]);
  expect(screen.getByRole("heading", { name: "Top Friends" })).toBeInTheDocument();
});

test("a friend without a picture shows their initial", () => {
  render(<TopFriendsGrid friends={FRIENDS} />);
  const initial = screen.getByText("C");
  expect(initial.style.background).toBe("var(--profile-accent)");
  expect(initial.style.color).toBe("var(--profile-card)");
  expect(document.querySelector('img[src="https://img.example/bob.jpg"]')).not.toBeNull();
});

test("the editor's preview doesn't link anywhere", () => {
  render(<TopFriendsGrid friends={FRIENDS} linked={false} />);
  expect(screen.queryAllByRole("link")).toHaveLength(0);
  expect(screen.getByText("bob")).toBeInTheDocument();
});

test("nothing at all when there are none", () => {
  const { container } = render(<TopFriendsGrid friends={[]} />);
  expect(container).toBeEmptyDOMElement();
});
