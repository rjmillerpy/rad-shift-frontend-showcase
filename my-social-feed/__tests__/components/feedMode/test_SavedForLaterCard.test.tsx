import React, { StrictMode } from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import SavedForLaterCard from "@/components/feedMode/SavedForLaterCard";
import { useAuth } from "@/hooks/useAuth";
import api from "@/lib/api";

let mockReducedMotion = false;

jest.mock("motion/react", () => ({
  ...jest.requireActual("motion/react"),
  useReducedMotion: () => mockReducedMotion,
}));

jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: {
    post: jest.fn(),
    delete: jest.fn(),
  },
}));

jest.mock("@/hooks/useAuth", () => ({
  useAuth: jest.fn(),
}));

jest.mock("@/lib/session", () => ({
  accountOf: (token: string) => token,
}));

jest.mock("next/link", () => function MockLink({
  children,
  href,
  ...props
}: {
  children: React.ReactNode;
  href: string;
}) {
  return React.createElement("a", { href, ...props }, children);
});

const auth = useAuth as jest.Mock;
const post = api.post as jest.Mock;
const remove = api.delete as jest.Mock;

const savedPost = {
  id: 42,
  text: "Lemon in Soup",
  username: "Ellie",
  likes: 0,
  reposts: 0,
  shares: 0,
  saves: 1,
  laughs: 0,
  unix_timestamp: 0,
};

beforeEach(() => {
  mockReducedMotion = false;
  sessionStorage.clear();
  post.mockReset();
  remove.mockReset();
  auth.mockReturnValue({ token: "reader" });

  post.mockResolvedValue({
    data: { posts: [savedPost] },
  });
});

describe("SavedForLaterCard", () => {
  it("appears without a transform and leaves immediately with reduced motion", async () => {
    mockReducedMotion = true;
    remove.mockResolvedValueOnce({ data: {} });

    const { container } = render(<SavedForLaterCard />);
    await act(async () => {});

    const card = screen.getByRole("article");
    expect(card).toBeVisible();
    expect(card.style.transform).toBe("");
    expect(container.firstElementChild).toBe(card);

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "keep in saved only" }));
    });

    expect(card).not.toBeInTheDocument();
  });

  it("does not request saved posts for visitors", async () => {
    auth.mockReturnValue({ token: null });

    render(<SavedForLaterCard />);

    await act(async () => {
      await Promise.resolve();
    });

    expect(post).not.toHaveBeenCalled();
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
  });

  it("shows one returned post and preserves user-written casing", async () => {
    render(<SavedForLaterCard />);

    expect(await screen.findByText("you saved this for later"))
      .toBeInTheDocument();

    expect(post).toHaveBeenCalledWith("/posts/saved/back");
    expect(post).toHaveBeenCalledTimes(1);

    expect(screen.getByText("Lemon in Soup")).toHaveClass("keep-case");
    expect(screen.getByText("Ellie")).toHaveClass("keep-case");

    expect(screen.getByRole("link", { name: "open post" }))
      .toHaveAttribute("href", "/agora/42");
  });

  it("claims the session only once across feed mounts", async () => {
    const first = render(<SavedForLaterCard />);

    await screen.findByText("Lemon in Soup");

    first.unmount();

    render(<SavedForLaterCard />);

    await act(async () => {
      await Promise.resolve();
    });

    expect(post).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Lemon in Soup")).not.toBeInTheDocument();
  });

  it("survives Strict Mode without consuming the card twice", async () => {
    render(
      <StrictMode>
        <SavedForLaterCard />
      </StrictMode>,
    );

    expect(await screen.findByText("Lemon in Soup")).toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(1);
  });

  it("keeps the bookmark and removes the later flag", async () => {
    remove.mockResolvedValueOnce({ data: {} });

    render(<SavedForLaterCard />);

    const button = await screen.findByRole("button", {
      name: "keep in saved only",
    });

    const card = screen.getByRole("article");
    fireEvent.click(button);

    expect(remove).toHaveBeenCalledWith("/posts/save/42/later");

    await waitFor(() =>
      expect(card).not.toBeInTheDocument(),
    );
  });

  it("keeps the card available if removing the later flag fails", async () => {
    remove.mockRejectedValueOnce(new Error("offline"));

    render(<SavedForLaterCard />);

    fireEvent.click(await screen.findByRole("button", {
      name: "keep in saved only",
    }));

    expect(await screen.findByRole("alert"))
      .toHaveTextContent("couldn't change that. try again?");

    expect(screen.getByText("Lemon in Soup")).toBeInTheDocument();

    expect(screen.getByRole("button", { name: "keep in saved only" }))
      .toBeEnabled();
  });

  it("renders nothing for an empty response", async () => {
    post.mockResolvedValueOnce({ data: { posts: [] } });

    render(<SavedForLaterCard />);

    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));

    expect(screen.queryByRole("article")).not.toBeInTheDocument();
  });

  it("lets another signed-in account receive its own suggestion", async () => {
    const { rerender } = render(<SavedForLaterCard />);

    await screen.findByText("Lemon in Soup");

    auth.mockReturnValue({ token: "another-reader" });

    rerender(<SavedForLaterCard />);

    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
  });

  it("silently ignores a failed background request", async () => {
    post.mockRejectedValueOnce(new Error("offline"));

    render(<SavedForLaterCard />);

    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));

    expect(screen.queryByRole("article")).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
