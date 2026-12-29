import { render, screen } from "@testing-library/react";
import BlackpillBadge from "@/components/BlackpillBadge";

describe("BlackpillBadge", () => {
  it("explains the mark and where to hide these posts", () => {
    render(<BlackpillBadge blackpill />);
    const badge = screen.getByText("marked blackpill").closest("p");
    expect(badge).toHaveClass("rs-ai");
    expect(badge).toHaveTextContent("a hopeless take on looks, dating or life.");
    expect(badge).toHaveTextContent("you can hide these again in settings → algorithm.");
  });

  it("links to the definition, unless it sits inside another link", () => {
    const { rerender } = render(<BlackpillBadge blackpill />);
    expect(screen.getByRole("link", { name: "What this means" })).toHaveAttribute("href", "/rules/blackpill");
    rerender(<BlackpillBadge blackpill linked={false} />);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it.each([false, undefined])("shows nothing for %s", (blackpill) => {
    const { container } = render(<BlackpillBadge blackpill={blackpill} />);
    expect(container).toBeEmptyDOMElement();
  });
});
