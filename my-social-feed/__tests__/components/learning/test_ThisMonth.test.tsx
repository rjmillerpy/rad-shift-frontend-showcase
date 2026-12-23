import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import "@testing-library/jest-dom";
import api from "@/lib/api";
import ThisMonth from "@/components/learning/ThisMonth";
import type { Month, Suggestion } from "@/components/learning/groupLearning";

jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), delete: jest.fn() },
}));

const get = jest.mocked(api.get);
const post = jest.mocked(api.post);
const del = jest.mocked(api.delete);
const root = "/learning/groups/17/month";

const suggestion: Suggestion = {
  id: 8, title: "Birds near Us", blurb: null, by: "Mira",
  mine: false, votes: 2, voted: false,
};

const month: Month = {
  current: {
    id: 1, title: "Trees on Our Street", month: "2026-04",
    blurb: "What’s growing here?", joined: false,
    this_week: {
      id: 2, prompt: "Look at the Leaves",
      link_url: "https://example.org/Leaves", link_label: "Leaf Guide",
      created_at: 1700000000, week_of: 1699833600,
    },
    earlier_bits: [{
      id: 3, prompt: "Find a Tree", link_url: null, link_label: null,
      created_at: 1699000000, week_of: 1698624000,
    }],
  },
  suggestions: [suggestion],
  earlier: [],
};

function setup(data: Month = month, role: "member" | "admin" = "member") {
  get.mockResolvedValueOnce({ data });
  render(<ThisMonth chatId={17} role={role}><div>existing messages</div></ThisMonth>);
}

beforeEach(() => jest.resetAllMocks());

describe("ThisMonth", () => {
  it("keeps the real thread, case, earlier bits and safe external links", async () => {
    setup();
    expect(await screen.findByRole("heading", { name: "Trees on Our Street" })).toHaveClass("keep-case");
    expect(screen.getByText("Look at the Leaves")).toHaveClass("keep-case");
    expect(screen.getByRole("region", { name: "in the thread" })).toHaveTextContent("existing messages");
    const link = screen.getByRole("link", { name: /Leaf Guide/ });
    expect(link).toHaveAttribute("href", "https://example.org/Leaves");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    fireEvent.click(screen.getByText("earlier bits"));
    expect(screen.getByText("Find a Tree")).toBeVisible();
    expect(get).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalledWith(root);
  });

  it("joins and leaves using the returned month", async () => {
    setup();
    post.mockResolvedValueOnce({ data: {
      ...month, current: { ...month.current!, joined: true },
    } });
    del.mockResolvedValueOnce({ data: month });
    fireEvent.click(await screen.findByRole("button", { name: "join in" }));
    fireEvent.click(await screen.findByRole("button", { name: "leave" }));
    expect(await screen.findByRole("button", { name: "join in" })).toBeEnabled();
    expect(post).toHaveBeenCalledWith(`${root}/join`);
    expect(del).toHaveBeenCalledWith(`${root}/join`);
  });

  it("votes, unvotes and hides removal from other members", async () => {
    setup();
    post.mockResolvedValueOnce({ data: { ...suggestion, voted: true } });
    get.mockResolvedValueOnce({ data: {
      ...month, suggestions: [{ ...suggestion, votes: 3, voted: true }],
    } });
    del.mockResolvedValueOnce({ data: suggestion });
    get.mockResolvedValueOnce({ data: month });
    const item = await screen.findByRole("article", { name: suggestion.title });
    expect(within(item).queryByRole("button", { name: "remove" })).not.toBeInTheDocument();
    fireEvent.click(within(item).getByRole("button", { name: "vote" }));
    fireEvent.click(await screen.findByRole("button", { name: "unvote" }));
    expect(await screen.findByRole("button", { name: "vote" })).toBeEnabled();
    expect(post).toHaveBeenCalledWith(`${root}/suggestions/8/vote`);
    expect(del).toHaveBeenCalledWith(`${root}/suggestions/8/vote`);
  });

  it("starts a suggestion when the month is empty", async () => {
    setup({ ...month, current: null });
    post.mockResolvedValueOnce({ data: month });
    expect(await screen.findByText("nothing on this month yet")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "start" }));
    expect(await screen.findByText("Trees on Our Street")).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith(`${root}/start`, { suggestion_id: 8 });
    expect(screen.queryByRole("button", { name: "start" })).not.toBeInTheDocument();
  });

  it("preserves the writer’s case when suggesting and adding a bit", async () => {
    setup();
    post.mockResolvedValue({ data: {} });
    get.mockResolvedValue({ data: month });
    fireEvent.click(await screen.findByRole("button", { name: "suggest something" }));
    fireEvent.change(screen.getByRole("textbox", { name: "title" }), {
      target: { value: "Walk Along Main St" },
    });
    fireEvent.click(screen.getByRole("button", { name: "suggest" }));
    await waitFor(() => expect(post).toHaveBeenCalledWith(`${root}/suggestions`, {
      title: "Walk Along Main St",
    }));
    await waitFor(() => expect(screen.queryByRole("textbox", { name: "title" })).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: "add this week’s bit" }));
    fireEvent.change(screen.getByRole("textbox", { name: "something to try" }), {
      target: { value: "Find an Oak" },
    });
    fireEvent.click(screen.getByRole("button", { name: "add bit" }));
    await waitFor(() => expect(post).toHaveBeenCalledWith(`${root}/bits`, { prompt: "Find an Oak" }));
    expect(await screen.findByText("bit added.")).toBeInTheDocument();
  });

  it("allows admins to remove suggestions", async () => {
    setup(month, "admin");
    del.mockResolvedValueOnce({ data: undefined });
    get.mockResolvedValueOnce({ data: { ...month, suggestions: [] } });
    fireEvent.click(await screen.findByRole("button", { name: "remove" }));
    await waitFor(() => expect(screen.queryByText(suggestion.title)).not.toBeInTheDocument());
    expect(del).toHaveBeenCalledWith(`${root}/suggestions/8`);
  });

  it("keeps chat available if the month fails to load", async () => {
    get.mockRejectedValueOnce({ response: { status: 404 } });
    render(<ThisMonth chatId={17} role="member">existing messages</ThisMonth>);
    expect(await screen.findByRole("alert")).toHaveTextContent("couldn’t load");
    expect(screen.getByText("existing messages")).toBeInTheDocument();
  });
});
