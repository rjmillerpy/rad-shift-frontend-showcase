import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import RecallCard from "@/components/feedMode/RecallCard";
import api from "@/lib/api";

let mockReducedMotion = false;
jest.mock("motion/react", () => ({
  ...jest.requireActual("motion/react"),
  useReducedMotion: () => mockReducedMotion,
}));
jest.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ token: "reader" }) }));
jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn() },
}));

const get = api.get as jest.Mock;
const post = api.post as jest.Mock;
const card = {
  id: 8, post_id: 42, author_username: "Maya", saved_at: 1708286400,
  question: "Why THIS spot?", excerpt: "There was a Stream.",
};

beforeEach(() => {
  jest.resetAllMocks();
  mockReducedMotion = false;
  get.mockResolvedValue({ data: { card } });
  post.mockResolvedValue({ data: { next_due_at: 1800000000 } });
});

describe("RecallCard", () => {
  it("stays out of the feed when nothing is due", async () => {
    get.mockResolvedValueOnce({ data: { card: null } });
    const { container } = render(<RecallCard />);
    await act(async () => {});
    expect(get).toHaveBeenCalledWith("/learning/today");
    expect(container).toBeEmptyDOMElement();
  });

  it("reveals the excerpt and keeps the original case", async () => {
    render(<RecallCard />);
    expect(await screen.findByText(card.question)).toHaveClass("keep-case");
    expect(screen.queryByText(card.excerpt)).toBeNull();
    const show = screen.getByRole("button", { name: "show me" });
    expect(show).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(show);
    expect(show).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(card.excerpt)).toHaveClass("keep-case");
    expect(screen.getByRole("link", { name: "read the post" })).toHaveAttribute("href", "/agora/42");
  });

  it.each([
    ["remembered", "got_it"],
    ["show me again", "not_yet"],
    ["another time", "another_time"],
  ])("posts %s and exits immediately with reduced motion", async (name, result) => {
    mockReducedMotion = true;
    get.mockResolvedValueOnce({ data: { card: { ...card, question: null } } });
    const { container } = render(<RecallCard />);
    await screen.findByText("what was this one about?");
    expect(container.firstElementChild).toBe(screen.getByRole("article"));
    if (result !== "another_time") fireEvent.click(screen.getByText("show me"));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name }));
    });
    expect(post).toHaveBeenCalledWith("/learning/cards/8/answer", { result });
    expect(container).toBeEmptyDOMElement();
  });

  it("keeps the card available after an answer fails", async () => {
    post.mockRejectedValueOnce(new Error("offline"));
    render(<RecallCard />);
    fireEvent.click(await screen.findByText("another time"));
    await screen.findByRole("alert");
    expect(screen.getByText("another time")).toBeEnabled();
  });
});
