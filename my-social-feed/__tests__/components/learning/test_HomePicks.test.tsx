import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import HomePicks from "@/components/learning/HomePicks";
import { localDay, type Pick } from "@/components/learning/picks";
import api from "@/lib/api";

jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    delete: jest.fn(),
  },
}));

const get = api.get as jest.Mock;
const post = api.post as jest.Mock;
const put = api.put as jest.Mock;
const remove = api.delete as jest.Mock;

const puzzle: Pick = {
  id: "spare-key",
  kind: "puzzle",
  title: "The Spare Key",
  teaser: "three keys. two are copies.",
  body: "Which ONE opens the other door?",
  hint: "look at the teeth.",
  answer: "the middle one.",
  liked: false,
  why: "you liked the one with the locks.",
  art: "keys",
};

const story: Pick = {
  id: "lake",
  kind: "story",
  title: "the lights across the lake",
  teaser: "someone turned the lights on.",
  body: "Maya looked across the Lake.",
  hint: null,
  answer: null,
  liked: false,
  why: null,
  art: "cabin",
};

const pair = { puzzle, story, personal: true };

beforeEach(() => {
  jest.resetAllMocks();
  get.mockResolvedValue({ data: pair });
  post.mockResolvedValue({ data: { ...puzzle, liked: true } });
  remove.mockResolvedValue({ data: puzzle });
  put.mockResolvedValue({ data: { personal: false } });
});

it("uses the local calendar date, including leading zeroes", () => {
  expect(localDay(new Date(2026, 0, 2, 0, 1))).toBe("2026-01-02");
  expect(localDay(new Date(2026, 10, 9, 23, 59))).toBe("2026-11-09");
});

it("loads the two initial picks and only shows available explanations", async () => {
  render(<HomePicks />);
  await screen.findByRole("heading", { name: "might be your thing" });
  expect(get).toHaveBeenCalledWith("/learning/picks", {
    params: { day: localDay(), skip: 0 },
  });
  expect(screen.getAllByRole("article")).toHaveLength(2);
  expect(screen.getByText(puzzle.why!)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "past picks" }))
    .toHaveAttribute("href", "/picks/past");
  expect(screen.getByText("your first two picks stay here.")).toBeInTheDocument();
  expect(screen.queryByText(puzzle.body)).toBeNull();
  expect(screen.queryByText(story.body)).toBeNull();
});

it("opens with the keyboard and keeps the answer independent of the hint", async () => {
  const user = userEvent.setup();
  render(<HomePicks />);
  const open = await screen.findByRole("button", { name: "take a look" });
  open.focus();
  await user.keyboard("{Enter}");
  expect(open).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByText(puzzle.body)).toHaveClass("keep-case");
  expect(screen.queryByText(puzzle.answer!)).toBeNull();
  expect(screen.queryByText(puzzle.hint!)).toBeNull();
  screen.getByRole("button", { name: "show hint" }).focus();
  await user.keyboard(" ");
  expect(screen.getByText(puzzle.hint!)).toBeInTheDocument();
  expect(screen.queryByText(puzzle.answer!)).toBeNull();
  await user.click(screen.getByRole("button", { name: "show answer" }));
  expect(screen.getByText(puzzle.answer!)).toBeInTheDocument();
  await user.click(open);
  await user.click(open);
  expect(screen.queryByText(puzzle.answer!)).toBeNull();
});

it("opens a story without puzzle controls", async () => {
  render(<HomePicks />);
  fireEvent.click(await screen.findByRole("button", { name: "read it" }));
  expect(screen.getByText(story.body)).toHaveClass("keep-case");
  expect(screen.queryByRole("button", { name: "show hint" })).toBeNull();
  expect(screen.queryByRole("button", { name: "show answer" })).toBeNull();
  expect(post).not.toHaveBeenCalled();
});

it("uses explicit likes and supports undo", async () => {
  const user = userEvent.setup();
  render(<HomePicks />);
  await user.click(await screen.findByRole("button", { name: "take a look" }));
  const like = screen.getByRole("button", { name: "into it" });
  expect(like).toHaveAttribute("aria-pressed", "false");
  await user.click(like);
  expect(post).toHaveBeenCalledWith("/learning/picks/spare-key/like");
  expect(like).toHaveAttribute("aria-pressed", "true");
  await user.click(like);
  expect(remove).toHaveBeenCalledWith("/learning/picks/spare-key/like");
  expect(like).toHaveAttribute("aria-pressed", "false");
});

it("changes just one slot and stops offering it after five swaps", async () => {
  const user = userEvent.setup();
  render(<HomePicks />);
  const card = await screen.findByRole("article", { name: puzzle.title });
  const other = screen.getByRole("article", { name: story.title });
  for (let skip = 1; skip <= 5; skip++) {
    get.mockResolvedValueOnce({ data: {
      ...pair,
      puzzle: { ...puzzle, title: `pick ${skip}`, id: `p${skip}` },
      story: { ...story, title: "should stay hidden" },
    } });
    await user.click(within(card).getByRole("button", { name: "something else" }));
    expect(get).toHaveBeenLastCalledWith("/learning/picks", {
      params: { day: localDay(), skip },
    });
    expect(within(card).getByRole("heading", { name: `pick ${skip}` }))
      .toBeInTheDocument();
    expect(within(other).getByText(story.title)).toBeInTheDocument();
  }
  expect(within(card).queryByRole("button", { name: "something else" })).toBeNull();
  expect(within(other).getByRole("button", { name: "something else" })).toBeEnabled();
});

it("turns off personal picks and confirms before forgetting likes", async () => {
  const user = userEvent.setup();
  render(<HomePicks />);
  await user.click(await screen.findByRole("button", { name: "pick settings" }));
  const personal = screen.getByRole("checkbox", { name: "personal picks" });
  get.mockResolvedValue({ data: {
    ...pair, personal: false, puzzle: { ...puzzle, why: null },
  } });
  await user.click(personal);
  expect(put).toHaveBeenCalledWith("/learning/picks/settings", { personal: false });
  expect(personal).not.toBeChecked();
  expect(screen.queryByText(puzzle.why!)).toBeNull();
  await user.click(screen.getByRole("button", { name: "start fresh" }));
  expect(remove).not.toHaveBeenCalled();
  await user.keyboard("{Escape}");
  expect(screen.getByRole("button", { name: "start fresh" })).toHaveFocus();
  await user.click(screen.getByRole("button", { name: "start fresh" }));
  await user.click(screen.getByRole("button", { name: "forget my likes" }));
  expect(remove).toHaveBeenCalledWith("/learning/picks/likes");
  expect(personal).not.toBeChecked();
});

it("stays quiet when the initial request fails", async () => {
  get.mockRejectedValueOnce(new Error("401"));
  const { container } = render(<HomePicks />);
  await act(async () => {});
  expect(container).toBeEmptyDOMElement();
});
