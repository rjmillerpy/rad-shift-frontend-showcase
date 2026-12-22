import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import BranchChips from "@/app/lame/BranchChips";
import { fullText } from "../../../test-utils/fullText";

describe("BranchChips", () => {
  it("shows each branch, what it grew from, and follows it", () => {
    const onFollow = jest.fn();
    render(<BranchChips branches={[{ topic: "go", via: "chess", posts: 3 }]} onFollow={onFollow} />);
    expect(screen.getByText("#go")).toBeInTheDocument();
    expect(screen.getByText(fullText(/via #chess · 3 posts/))).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Follow #go" }));
    expect(onFollow).toHaveBeenCalledWith("go");
  });

  it("explains how to get branches when there are none", () => {
    render(<BranchChips branches={[]} onFollow={jest.fn()} />);
    expect(screen.getByTestId("branches-empty")).toHaveTextContent("Follow a few topics in Bubbles");
  });
});
