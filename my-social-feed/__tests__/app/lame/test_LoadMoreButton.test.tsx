import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import LoadMoreButton from "@/app/lame/LoadMoreButton";

describe("LoadMoreButton", () => {
  it("is an enabled, labelled material key when idle", () => {
    render(<LoadMoreButton loading={false} onLoadMore={jest.fn()} />);
    const button = screen.getByRole("button", { name: "Load more" });
    expect(button).toBeEnabled();
    expect(button).toHaveAttribute("title", "Load more");
    expect(button).toHaveTextContent("Load more");
    expect(button.querySelector(".icon-cap svg")).toBeInTheDocument();
  });

  it("asks for the next page on each click", () => {
    const onLoadMore = jest.fn();
    render(<LoadMoreButton loading={false} onLoadMore={onLoadMore} />);
    const button = screen.getByRole("button", { name: "Load more" });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(onLoadMore).toHaveBeenCalledTimes(2);
  });

  it("is disabled and ignores clicks while loading", () => {
    const onLoadMore = jest.fn();
    render(<LoadMoreButton loading onLoadMore={onLoadMore} />);
    const button = screen.getByRole("button", { name: "Load more" });
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(onLoadMore).not.toHaveBeenCalled();
  });

  test.each([
    [false, "Load more"],
    [true, "Loading..."],
  ] as const)("exposes the loading state %s without dimming its text", (loading, label) => {
    render(<LoadMoreButton loading={loading} onLoadMore={jest.fn()} />);
    const button = screen.getByRole("button", { name: "Load more" });
    expect(button).toHaveAttribute("aria-busy", String(loading));
    expect(button).toHaveClass("rs-button");
    expect(button).toHaveTextContent(label);
    expect(button.style.opacity).toBe("");
  });

  it("becomes clickable again when loading finishes", () => {
    const onLoadMore = jest.fn();
    const { rerender } = render(<LoadMoreButton loading onLoadMore={onLoadMore} />);
    rerender(<LoadMoreButton loading={false} onLoadMore={onLoadMore} />);
    fireEvent.click(screen.getByRole("button", { name: "Load more" }));
    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });
});
