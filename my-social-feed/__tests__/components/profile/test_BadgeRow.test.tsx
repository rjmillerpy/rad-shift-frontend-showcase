/** Badges and the posting streak on a profile card. */
import React from "react";
import { render, screen, within } from "@testing-library/react";
import BadgeRow from "@/components/profile/BadgeRow";

const BADGES = [
  { id: "first_post", emoji: "🌱", name: "First post", description: "Posted for the first time." },
  { id: "page_artist", emoji: "🎨", name: "Page artist", description: "Made their own profile page." },
];

test("nothing to show, nothing drawn", () => {
  const { container } = render(<BadgeRow badges={[]} postingStreak={{ days: 0, at_risk: false }} />);
  expect(container).toBeEmptyDOMElement();
});

test("each badge says what it was for", () => {
  render(<BadgeRow badges={BADGES} />);
  const items = within(screen.getByRole("list", { name: "Badges" })).getAllByRole("listitem");
  expect(items.map((li) => li.getAttribute("aria-label"))).toEqual([
    "First post: Posted for the first time.",
    "Page artist: Made their own profile page.",
  ]);
  expect(items[0]).toHaveAttribute("title", "Posted for the first time.");
});

test("the posting streak, with an hourglass before today's post", () => {
  const { rerender } = render(<BadgeRow badges={[]} postingStreak={{ days: 12, at_risk: false }} />);
  expect(screen.getByText("🔥 12-day posting streak")).toBeInTheDocument();
  rerender(<BadgeRow badges={[]} postingStreak={{ days: 12, at_risk: true }} />);
  expect(screen.getByText("🔥 12-day posting streak ⏳")).toHaveAttribute("title", "Hasn't posted yet today (UTC)");
});
