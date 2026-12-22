import { render, screen } from "@testing-library/react";
import AutomatedBadge from "@/components/AutomatedBadge";

describe("AutomatedBadge", () => {
  it("labels an automated account and explains what that means", () => {
    render(<AutomatedBadge automated />);

    const description = "Automated account: posts are made by a program";

    expect(screen.getByText("Automated")).toBeVisible();
    expect(screen.getByRole("img", { name: description }))
      .toHaveAttribute("title", description);
    expect(screen.getByTitle(description)).toHaveClass("rs-ai");
  });

  it.each([false, undefined])("shows nothing for %s", (automated) => {
    const { container } = render(<AutomatedBadge automated={automated} />);
    expect(container).toBeEmptyDOMElement();
  });
});
