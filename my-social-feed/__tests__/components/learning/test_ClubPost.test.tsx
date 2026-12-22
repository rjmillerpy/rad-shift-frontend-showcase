import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import api from "@/lib/api";
import ClubPost from "@/components/learning/ClubPost";
import type { Member } from "@/types/group";

jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: { get: jest.fn() },
}));

const get = jest.mocked(api.get);
const post = {
  id: 42,
  username: "Maya",
  text: "That blue line went right under my feet.",
  unix_timestamp: 1700000000,
};

function member(username: string): Member {
  return {
    username,
    role: "member",
    profile_picture_url: null,
    muted_until: null,
    read_up_to: null,
  };
}

const members = [member("Eli"), member("Jo")];

beforeEach(() => {
  get.mockReset();
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("ClubPost", () => {
  it("shows the author, date, original wording and readers", async () => {
    get.mockResolvedValueOnce({ data: { post } });
    render(<ClubPost postId={42} members={members} />);
    expect(await screen.findByText(post.text)).toHaveClass("keep-case");
    expect(get).toHaveBeenCalledWith("/posts/42");
    expect(screen.getByText("Maya")).toHaveClass("keep-case");
    expect(screen.getByRole("time")).toHaveAttribute("datetime", "2023-11-14T22:13:20.000Z");
    expect(screen.getByTitle("Eli")).toHaveTextContent("El");
    expect(screen.getByTitle("Jo")).toHaveTextContent("Jo");
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.getByText("read whenever. the thread stays here.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "keep reading" })).not.toBeInTheDocument();
  });

  it("expands and collapses a clipped post", async () => {
    jest.spyOn(Element.prototype, "scrollHeight", "get").mockReturnValue(500);
    jest.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(200);
    get.mockResolvedValueOnce({ data: { post } });
    render(<ClubPost postId={42} members={members} />);
    const button = await screen.findByRole("button", { name: "keep reading" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).toHaveAttribute("aria-controls", screen.getByText(post.text).id);
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(button).toHaveAccessibleName("show less");
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).toHaveAccessibleName("keep reading");
  });

  it("keeps the club context when the post is gone", async () => {
    get.mockRejectedValueOnce({ response: { status: 404 } });
    render(<ClubPost postId={42} members={[member("Eli")]} threadId="thread" />);
    expect(await screen.findByText("this post isn’t available.")).toBeInTheDocument();
    expect(screen.queryByTitle("Eli")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "go to the thread" })).toHaveAttribute("href", "#thread");
    expect(screen.getByText("read whenever. the thread stays here.")).toBeInTheDocument();
  });
});
