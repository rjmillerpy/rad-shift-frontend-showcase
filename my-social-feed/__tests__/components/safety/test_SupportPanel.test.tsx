import React from "react";
import { render, screen, within } from "@testing-library/react";
import SupportPanel, { type SupportPanelData } from "@/components/safety/SupportPanel";

const support: SupportPanelData = {
  headline: "You don't have to go through this alone",
  body: "There are people who can listen and help.",
  country: "GB",
  results_withheld: false,
  withheld_note: null,
  lines: [
    { name: "Samaritans", how: "call", contact: "116 123", url: "" },
    { name: "Text Service", how: "text", contact: "988", url: "" },
    {
      name: "Find A Helpline",
      how: "web",
      contact: "findahelpline.com",
      url: "https://findahelpline.com/",
    },
    {
      name: "Chat Service",
      how: "chat",
      contact: "chat.example.org",
      url: "https://chat.example.org/start",
    },
  ],
};

const note = "We don't show results for this search.";

describe("SupportPanel", () => {
  it("labels the section with its h2 and renders the body and service names", () => {
    render(<SupportPanel support={support} />);

    const panel = screen.getByRole("region", { name: support.headline });
    const heading = within(panel).getByRole("heading", {
      level: 2,
      name: support.headline,
    });
    expect(panel).toHaveAttribute("aria-labelledby", heading.id);
    expect(within(panel).getByText(support.body)).toBeInTheDocument();
    expect(within(panel).getAllByRole("listitem")).toHaveLength(support.lines.length);
    for (const line of support.lines) {
      expect(within(panel).getByText(line.name)).toBeInTheDocument();
    }
  });

  it("keeps the displayed phone number readable and strips spaces from tel links", () => {
    render(<SupportPanel support={support} />);

    expect(screen.getByRole("link", { name: "call 116 123" })).toHaveAttribute(
      "href",
      "tel:116123",
    );
  });

  it("uses an sms link for text support", () => {
    render(<SupportPanel support={support} />);

    expect(screen.getByRole("link", { name: "text 988" })).toHaveAttribute("href", "sms:988");
  });

  it.each([
    ["findahelpline.com", "https://findahelpline.com/"],
    ["chat.example.org", "https://chat.example.org/start"],
  ])("opens %s in a new tab with a safe rel", (contact, url) => {
    render(<SupportPanel support={support} />);

    const link = screen.getByRole("link", { name: `visit ${contact}` });
    expect(link).toHaveAttribute("href", url);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("shows the withheld note only when results are withheld", () => {
    const { rerender } = render(
      <SupportPanel support={{ ...support, withheld_note: note }} />,
    );
    expect(screen.queryByText(note)).not.toBeInTheDocument();

    rerender(
      <SupportPanel support={{ ...support, results_withheld: true, withheld_note: note }} />,
    );
    expect(screen.getByText(note)).toBeInTheDocument();
  });
});
