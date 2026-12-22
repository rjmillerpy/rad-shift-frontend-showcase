import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom";
import SavedPosts from "@/app/profile/SavedPosts";
import type { Post } from "@/types/post";
import api from "@/lib/api";

jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    delete: jest.fn(),
    post: jest.fn(),
  },
}));

const mockApi = api as jest.Mocked<typeof api>;

function post(id: number, text: string): Post {
  return {
    id,
    text,
    username: "RiverBend",
    unix_timestamp: 1700000000,
    likes: 0,
    reposts: 0,
    shares: 0,
    saves: 1,
    laughs: 0,
    saved_by_me: true,
  };
}

const soup = post(1, "Lemon in Soup");
const swap = post(2, "Library Book Swap");

function setup() {
  const onKeepSaved = jest.fn();

  render(
    <SavedPosts
      posts={[soup, swap]}
      onKeepSaved={onKeepSaved}
      renderPost={(item) => (
        <article>
          <span className="keep-case">{item.text}</span>
          <span className="keep-case">{item.username}</span>
        </article>
      )}
    />,
  );

  return { onKeepSaved };
}

beforeEach(() => {
  jest.resetAllMocks();
});

describe("saved posts", () => {
  it("starts on all saved and explains who can see it", () => {
    setup();

    expect(screen.getByText("only you can see this list.")).toBeInTheDocument();

    expect(screen.getByRole("button", { name: "all saved" }))
      .toHaveAttribute("aria-pressed", "true");

    expect(screen.getByText("Lemon in Soup")).toBeInTheDocument();
    expect(screen.getByText("Library Book Swap")).toBeInTheDocument();

    expect(mockApi.get).not.toHaveBeenCalled();

    expect(screen.queryByRole("button", { name: "keep in saved only" }))
      .not.toBeInTheDocument();
  });

  it("loads the for-later subset and switches back", async () => {
    const user = userEvent.setup();

    mockApi.get.mockResolvedValueOnce({ data: { posts: [soup] } });

    setup();

    await user.click(screen.getByRole("button", { name: "for later" }));

    expect(mockApi.get).toHaveBeenCalledWith("/posts/saved/later");

    expect(await screen.findByRole("button", { name: "keep in saved only" }))
      .toBeEnabled();

    expect(screen.getByText("Lemon in Soup")).toBeInTheDocument();
    expect(screen.queryByText("Library Book Swap")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "all saved" }));

    expect(screen.getByText("Library Book Swap")).toBeInTheDocument();
    expect(screen.queryByText("keep in saved only")).not.toBeInTheDocument();
  });

  it("removes the return without unsaving the post", async () => {
    const user = userEvent.setup();

    mockApi.get.mockResolvedValueOnce({ data: { posts: [soup] } });
    mockApi.delete.mockResolvedValueOnce({
      data: { saved: true, later: false, return_after: null },
    });

    const { onKeepSaved } = setup();

    await user.click(screen.getByRole("button", { name: "for later" }));

    await user.click(await screen.findByRole("button", {
      name: "keep in saved only",
    }));

    expect(mockApi.delete).toHaveBeenCalledWith("/posts/save/1/later");
    expect(mockApi.post).not.toHaveBeenCalled();

    await waitFor(() => {
      expect(onKeepSaved).toHaveBeenCalledWith(soup);
    });

    expect(screen.getByText("nothing for later yet.")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("kept in saved");

    await user.click(screen.getByRole("button", { name: "all saved" }));

    expect(screen.getByText("Lemon in Soup")).toBeInTheDocument();
  });

  it("leaves the post available after a failed removal", async () => {
    const user = userEvent.setup();

    mockApi.get.mockResolvedValueOnce({ data: { posts: [soup] } });
    mockApi.delete.mockRejectedValueOnce(new Error("offline"));

    setup();

    await user.click(screen.getByRole("button", { name: "for later" }));

    await user.click(await screen.findByRole("button", {
      name: "keep in saved only",
    }));

    expect(await screen.findByText(/couldn’t update that post/))
      .toBeInTheDocument();

    expect(screen.getByText("Lemon in Soup")).toBeInTheDocument();

    expect(screen.getByRole("button", { name: "keep in saved only" }))
      .toBeEnabled();
  });

  it("offers retry when the later list cannot load", async () => {
    const user = userEvent.setup();

    mockApi.get
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce({ data: { posts: [swap] } });

    setup();

    await user.click(screen.getByRole("button", { name: "for later" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("couldn’t load");

    await user.click(screen.getByRole("button", { name: "try again" }));

    expect(await screen.findByText("Library Book Swap")).toBeInTheDocument();
    expect(mockApi.get).toHaveBeenCalledTimes(2);
  });
});
