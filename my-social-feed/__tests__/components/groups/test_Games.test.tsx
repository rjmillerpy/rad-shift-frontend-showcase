/** @jest-environment jsdom */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import api from "@/lib/api";
import type { Game } from "@/types/group";
import Composer from "@/components/groups/Composer";
import { GameCard, GamePanel, GameRequests, StartGame } from "@/components/groups/Games";
import { chatOf, refusal, serve } from "./_fixtures";

jest.mock("@/lib/api", () => ({
  __esModule: true, default: { get: jest.fn(), post: jest.fn() },
}));

const post = api.post as jest.Mock;
const game: Game = {
  id: 9, players: ["ben", "ann"], status: "on", word: "lamp",
  moves: [{ by: "ben", word: "lamp", at: 1797000000 }],
  turn: "ann", my_turn: true, ended_by: null,
};
const base = "/groups/7/games";

beforeEach(() => {
  jest.resetAllMocks();
  post.mockResolvedValue({ data: game });
});

test("games can enable more independently of polls and preserve the draft", () => {
  const start = jest.fn();
  const props = { chat: chatOf(), replyTo: null, onClearReply: jest.fn(), onSent: jest.fn() };
  const view = render(<Composer {...props} />);
  expect(screen.queryByText("more")).toBeNull();
  view.rerender(<Composer {...props} onGame={start} />);
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "hello" } });
  fireEvent.click(screen.getByText("more"));
  expect(screen.queryByText("poll")).toBeNull();
  fireEvent.click(screen.getByText("start a game"));
  expect(start).toHaveBeenCalledWith(screen.getByText("more"));
  expect(screen.getByRole("textbox")).toHaveValue("hello");
});

test("invite another member with a four-letter opening word", async () => {
  const asked = jest.fn();
  render(<StartGame chat={chatOf()} onBack={jest.fn()} onAsked={asked} />);
  expect(screen.queryByRole("option", { name: "ann" })).toBeNull();
  fireEvent.change(screen.getByLabelText("play with"), { target: { value: "cyd" } });
  const input = screen.getByLabelText("first word");
  fireEvent.change(input, { target: { value: "abc1" } });
  expect(screen.getByText("ask cyd to play")).toBeDisabled();
  fireEvent.change(input, { target: { value: "LAMP" } });
  fireEvent.click(screen.getByText("ask cyd to play"));
  await waitFor(() => expect(asked).toHaveBeenCalledWith("cyd"));
  expect(post).toHaveBeenCalledWith(base, { partner: "cyd", word: "lamp" });
});

test.each([["accept", "accept"], ["not now", "decline"]])("answer an invitation with %s", async (label, action) => {
  serve(api.get as jest.Mock, {
    [base]: {
      asked_me: [{ id: 9, by: "ben", word: "lamp", created_at: 1797000000 }],
      mine: [{ id: 10, partner: "cyd", status: "declined", created_at: 1797000001 }],
    },
  });
  const changed = jest.fn();
  render(<GameRequests chatId={7} revision={1} onChanged={changed} />);
  fireEvent.click(await screen.findByText(label));
  await waitFor(() => expect(screen.queryByText(label)).toBeNull());
  expect(post).toHaveBeenCalledWith(`${base}/9/${action}`);
  expect(changed).toHaveBeenCalledTimes(action === "accept" ? 1 : 0);
});

test("the card reports turn changes and opens from its own button", () => {
  const open = jest.fn();
  const view = render(<GameCard game={game} mine={false} onOpen={open} />);
  expect(screen.getByRole("img", { name: "lamp" })).toBeTruthy();
  expect(screen.getByText("your turn")).toHaveAttribute("aria-live", "polite");
  fireEvent.click(screen.getByText("open game"));
  expect(open).toHaveBeenCalledWith(screen.getByText("open game"));
  view.rerender(<GameCard game={{ ...game, turn: "ben", my_turn: false }} mine={false} />);
  expect(screen.getByText("ben’s turn")).toBeTruthy();
});

test("preview underlines the changed letter and rejects invalid moves", async () => {
  const update = jest.fn();
  render(<GamePanel chat={chatOf()} game={game} onBack={jest.fn()} onUpdate={update} />);
  const input = screen.getByLabelText("change one letter");
  for (const word of ["lamp", "lane", "lam", "lam1"]) {
    fireEvent.change(input, { target: { value: word } });
    expect(screen.getByText("play word")).toBeDisabled();
  }
  fireEvent.change(input, { target: { value: "LIMP" } });
  const preview = screen.getByRole("img", { name: "limp · changed positions 2" });
  expect(preview.querySelector("u")).toHaveTextContent("i");
  fireEvent.click(screen.getByText("play word"));
  await waitFor(() => expect(update).toHaveBeenCalledWith(game));
  expect(post).toHaveBeenCalledWith(`${base}/9/move`, { word: "limp" });
});

test("the server can reject a move without losing the word", async () => {
  post.mockRejectedValueOnce(refusal("Try a different word", 400));
  render(<GamePanel chat={chatOf()} game={game} onBack={jest.fn()} onUpdate={jest.fn()} />);
  fireEvent.change(screen.getByLabelText("change one letter"), { target: { value: "limp" } });
  fireEvent.click(screen.getByText("play word"));
  expect(await screen.findByRole("alert")).toHaveTextContent("try a different word");
  expect(screen.getByLabelText("change one letter")).toHaveValue("limp");
});

test("pass, cancel ending with escape, and confirm ending", async () => {
  const back = jest.fn();
  const update = jest.fn();
  render(<GamePanel chat={chatOf()} game={game} onBack={back} onUpdate={update} />);
  fireEvent.click(screen.getByText("pass"));
  await waitFor(() => expect(update).toHaveBeenCalledTimes(1));
  expect(post).toHaveBeenCalledWith(`${base}/9/move`, { pass: true });
  fireEvent.click(screen.getByText("end game"));
  fireEvent.keyDown(screen.getByText("confirm end"), { key: "Escape" });
  expect(back).not.toHaveBeenCalled();
  expect(post).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByText("end game"));
  fireEvent.click(screen.getByText("confirm end"));
  await waitFor(() => expect(update).toHaveBeenCalledTimes(2));
  expect(post).toHaveBeenLastCalledWith(`${base}/9/end`);
  fireEvent.keyDown(screen.getByText("end game"), { key: "Escape" });
  expect(back).toHaveBeenCalled();
});

test("spectators can see moves without playing or ending", () => {
  render(<GamePanel chat={chatOf({ my_username: "cyd" })}
    game={{ ...game, my_turn: false }} onBack={jest.fn()} onUpdate={jest.fn()} />);
  expect(screen.getByText("previous moves")).toBeTruthy();
  expect(screen.queryByText("pass")).toBeNull();
  expect(screen.queryByText("end game")).toBeNull();
});
