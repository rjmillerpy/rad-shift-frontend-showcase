import React from "react";
import { render, screen, within } from "@testing-library/react";
import LearningNav from "@/components/feedMode/LearningNav";

const pages = [
  ["/saved", "saved"],
  ["/calls", "your calls"],
  ["/looking-back", "looking back"],
] as const;

describe("LearningNav", () => {
  it.each(pages)("marks only %s as current", (current, name) => {
    render(<LearningNav current={current} />);
    const nav = within(screen.getByRole("navigation", { name: "saved and activity" }));
    expect(nav.getAllByRole("link")).toHaveLength(pages.length);
    expect(nav.getByRole("link", { name })).toHaveAttribute("aria-current", "page");

    for (const [href, label] of pages) {
      const link = nav.getByRole("link", { name: label });
      expect(link).toHaveAttribute("href", href);
      if (href !== current) expect(link).not.toHaveAttribute("aria-current");
    }

    expect(nav.getAllByRole("link").filter(link =>
      link.getAttribute("aria-current") === "page",
    )).toHaveLength(1);
  });
});
