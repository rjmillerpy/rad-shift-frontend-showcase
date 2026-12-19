import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import Home from "@/app/lame/page";
import api from "@/lib/api";

const mockRouter = { push: jest.fn() };
const mockLogout = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => mockRouter,
}));

jest.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ token: null, emailVerified: true, logout: mockLogout }),
}));

jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn() },
}));

jest.mock("@/components/FloatingButtons", () => ({
  __esModule: true,
  default: () => null,
}));

const client = api as jest.Mocked<typeof api>;

const post = {
  id: 1,
  username: "alice",
  text: "A post already loaded",
  likes: 0,
  reposts: 0,
  shares: 0,
  saves: 0,
  laughs: 0,
  unix_timestamp: 1700000000,
};

beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("Plain feed states", () => {
  it("shows loading without briefly announcing an empty feed", async () => {
    let finish!: () => void;
    client.get.mockReturnValueOnce(new Promise((resolve) => {
      finish = () => resolve({ data: { posts: [] } });
    }));
    render(<Home />);
    expect(screen.getByText("Loading posts...")).toBeInTheDocument();
    expect(screen.queryByText("No posts yet.")).not.toBeInTheDocument();
    await act(async () => { finish(); });
    expect(screen.getByText("No posts yet.")).toBeInTheDocument();
    expect(screen.queryByText("Loading posts...")).not.toBeInTheDocument();
  });

  it("shows an error, then retries the same endpoint", async () => {
    client.get.mockRejectedValueOnce(new Error("Offline"));
    client.get.mockResolvedValueOnce({ data: { posts: [post] } });
    render(<Home />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn’t load posts.");
    expect(screen.queryByText("No posts yet.")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText(post.text)).toBeInTheDocument();
    expect(client.get).toHaveBeenCalledTimes(2);
    expect(client.get.mock.calls[1][0]).toBe("/posts/algo");
  });

  it("keeps previously loaded posts after a pagination error", async () => {
    client.get.mockResolvedValueOnce({ data: { posts: [post], has_more: true } });
    client.get.mockRejectedValueOnce(new Error("Offline"));
    client.get.mockResolvedValueOnce({
      data: { posts: [{ ...post, id: 2, text: "Next page" }], has_more: false },
    });
    render(<Home />);

    fireEvent.click(await screen.findByTitle("Load more"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load more posts.");
    expect(screen.getByText(post.text)).toBeInTheDocument();

    fireEvent.click(screen.getByTitle("Load more"));
    expect(await screen.findByText("Next page")).toBeInTheDocument();
    expect(screen.getByText(post.text)).toBeInTheDocument();
    expect(client.get.mock.calls[2][1]).toEqual({
      params: { offset: 1, limit: expect.any(Number) },
    });
  });

  it("ignores a late response from the previous tab", async () => {
    let finish!: () => void;
    client.get.mockReturnValueOnce(new Promise((resolve) => {
      finish = () => resolve({ data: { posts: [post] } });
    }));
    client.get.mockResolvedValueOnce({
      data: { posts: [{ ...post, id: 2, text: "Random result" }] },
    });
    render(<Home />);

    fireEvent.click(screen.getByRole("button", { name: "Random" }));
    expect(await screen.findByText("Random result")).toBeInTheDocument();

    await act(async () => { finish(); });
    await waitFor(() => expect(screen.queryByText(post.text)).not.toBeInTheDocument());
    expect(screen.getByText("Random result")).toBeInTheDocument();
  });
});
