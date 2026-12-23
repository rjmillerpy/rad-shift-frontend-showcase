import React from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import PastPicksPage from "@/app/picks/past/page";
import api from "@/lib/api";

let mockToken: string | null = "reader";
jest.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ token: mockToken }),
}));
jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn() },
}));

const get = api.get as jest.Mock;
const post = api.post as jest.Mock;
const puzzle = {
  id: "clock",
  kind: "puzzle",
  title: "the old clock",
  teaser: "it stopped at noon.",
  body: "What happened at Noon?",
  hint: "check the hands.",
  answer: "the spring broke.",
  art: "clock",
  liked: false,
  why: null,
};
const story = {
  ...puzzle,
  kind: "story",
  id: "letter",
  art: "letter",
  title: "a letter",
  body: "Dear Jo,",
  hint: null,
  answer: null,
};

beforeEach(() => {
  jest.resetAllMocks();
  mockToken = "reader";
});

it("lists remembered days and lets a reader reopen and like a pick", async () => {
  const user = userEvent.setup();
  get.mockResolvedValue({ data: { picks: [
    { day: "2026-03-04", puzzle, story },
    { day: "2026-03-02", puzzle, story },
  ] } });
  post.mockResolvedValue({ data: { ...puzzle, liked: true } });
  const { container } = render(<PastPicksPage />);
  const cards = await screen.findAllByRole("article", { name: puzzle.title });
  expect(get).toHaveBeenCalledWith("/learning/picks/past");
  expect(Array.from(container.querySelectorAll("time"), el => el.dateTime))
    .toEqual(["2026-03-04", "2026-03-02"]);
  expect(screen.queryByRole("button", { name: "something else" })).toBeNull();
  for (const card of cards) {
    await user.click(within(card).getByRole("button", { name: "take a look" }));
  }
  await user.click(within(cards[0]!).getByRole("button", { name: "into it" }));
  for (const like of screen.getAllByRole("button", { name: "into it" })) {
    expect(like).toHaveAttribute("aria-pressed", "true");
  }
});

it("does not fetch history for a signed-out reader", () => {
  mockToken = null;
  render(<PastPicksPage />);
  expect(screen.getByRole("link", { name: "log in to see your picks" }))
    .toHaveAttribute("href", "/login?redirect=%2Fpicks%2Fpast");
  expect(get).not.toHaveBeenCalled();
});
