import "@testing-library/jest-dom";
import { render, screen } from "@testing-library/react";
import BlackpillRulesPage from "./page";

jest.mock("@/components/FloatingButtons", () => ({
  __esModule: true,
  default: () => null,
}));

describe("BlackpillRulesPage", () => {
  it("explains the definition, exceptions, marking process and safety rule", () => {
    render(<BlackpillRulesPage />);

    expect(screen.getByRole("heading", {
      level: 1,
      name: 'What "blackpill" means here',
    })).toBeInTheDocument();

    for (const name of [
      "What isn't blackpill",
      "What happens to a marked post",
      "Who marks a post",
      "Not the same as the safety rule",
    ]) {
      expect(screen.getByRole("heading", { level: 2, name })).toBeInTheDocument();
    }

    expect(screen.getByText("Saying you feel low")).toBeInTheDocument();
    expect(screen.getByText("Asking for help")).toBeInTheDocument();
    expect(screen.getByText("Sharing your recovery")).toBeInTheDocument();
    expect(screen.getByText("Criticising the blackpill ideology")).toBeInTheDocument();
  });

  it("links to decisions, the site rules and confidential support", () => {
    render(<BlackpillRulesPage />);

    expect(screen.getByRole("link", { name: "Decisions about you" }))
      .toHaveAttribute("href", "/standing");
    expect(screen.getByRole("link", { name: "site rules" }))
      .toHaveAttribute("href", "/rules");

    const support = screen.getByRole("link", { name: "Find A Helpline" });
    expect(support).toHaveAttribute("href", "https://findahelpline.com");
    expect(support).toHaveAttribute("target", "_blank");
    expect(support).toHaveAttribute("rel", "noopener noreferrer");
  });
});
