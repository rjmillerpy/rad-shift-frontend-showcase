import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import WarningCover from "@/components/feedMode/WarningCover";
import type { Post } from "@/types/post";

const post = (content_warning: string | null) => ({ id: 1, text: "t", username: "u", likes: 0, reposts: 0, shares: 0, saves: 0, laughs: 0, unix_timestamp: 0, content_warning }) as Post;

describe("WarningCover", () => {
  it("hides the post behind its warning until the reader asks", () => {
    render(<WarningCover post={post("spiders")}><p>the post</p></WarningCover>);
    expect(screen.getByRole("note")).toHaveTextContent("Content warning: spiders");
    expect(screen.queryByText("the post")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show post" }));
    expect(screen.getByText("the post")).toBeInTheDocument();
  });

  it("shows a post without a warning straight away", () => {
    render(<WarningCover post={post(null)}><p>the post</p></WarningCover>);
    expect(screen.getByText("the post")).toBeInTheDocument();
    expect(screen.queryByRole("note")).not.toBeInTheDocument();
  });
});
