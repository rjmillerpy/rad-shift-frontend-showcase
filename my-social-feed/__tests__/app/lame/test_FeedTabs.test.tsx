import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import FeedTabs from "@/app/lame/FeedTabs";

describe("FeedTabs", () => {
  test.each([
    ["algo", "my algo"],
    ["following", "Following"],
    ["trending", "trending"],
    ["random", "Random"],
    ["branches", "Branches"],
  ])("labels the '%s' tab '%s'", (tab, labelText) => {
    render(<FeedTabs tabs={[tab]} activeTab="" onChange={jest.fn()} />);
    expect(screen.getByRole("button", { name: labelText })).toBeInTheDocument();
  });

  it("renders one button per tab in the given order", () => {
    render(<FeedTabs tabs={["following", "algo", "trending"]} activeTab="algo" onChange={jest.fn()} />);
    expect(screen.getAllByRole("button").map((button) => button.textContent))
      .toEqual(["Following", "my algo", "trending"]);
  });

  it("renders no buttons without tabs", () => {
    render(<FeedTabs tabs={[]} activeTab="algo" onChange={jest.fn()} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  test.each([
    ["my algo", "algo"],
    ["Following", "following"],
    ["trending", "trending"],
  ])("clicking '%s' reports the tab key '%s'", (labelText, tab) => {
    const onChange = jest.fn();
    render(<FeedTabs tabs={["algo", "following", "trending"]} activeTab="algo" onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: labelText }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(tab);
  });

  it("reports a click on the active tab too", () => {
    const onChange = jest.fn();
    render(<FeedTabs tabs={["algo", "following"]} activeTab="algo" onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "my algo" }));
    expect(onChange).toHaveBeenCalledWith("algo");
  });

  test.each([
    ["algo", "my algo", "Following"],
    ["following", "Following", "my algo"],
  ])("depresses only the active tab and keeps its icon raised", (activeTab, active, inactive) => {
    render(<FeedTabs tabs={["algo", "following"]} activeTab={activeTab} onChange={jest.fn()} />);
    const selected = screen.getByRole("button", { name: active });
    const other = screen.getByRole("button", { name: inactive });
    expect(selected).toHaveAttribute("aria-pressed", "true");
    expect(selected).toHaveClass("is-down");
    expect(selected.querySelector(".icon-cap")).not.toHaveClass("is-down");
    expect(selected.querySelector(".icon-cap svg")).toBeInTheDocument();
    expect(other).toHaveAttribute("aria-pressed", "false");
    expect(other).not.toHaveClass("is-down");
  });
});
