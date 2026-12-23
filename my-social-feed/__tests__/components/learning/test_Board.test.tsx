import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import "@testing-library/jest-dom";
import api from "@/lib/api";
import Board from "@/components/learning/Board";
import type { Board as BoardData, Pin } from "@/components/learning/groupLearning";

jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}));

const get = jest.mocked(api.get);
const post = jest.mocked(api.post);
const patch = jest.mocked(api.patch);
const del = jest.mocked(api.delete);
const root = "/learning/groups/17/boards/5";

const claim: Pin = {
  id: 10, kind: "claim", title: "More people would come", by: "Jo",
  quote: null, link_url: null, link_label: null, note: null,
  at: 1700000000, edited: false, x: null, y: null,
};
const source: Pin = {
  ...claim, id: 11, kind: "source", title: "Evening Hours Pilot",
  quote: "More visits across the week.", by: "Mira",
  link_url: "https://example.org/Report", link_label: "Branch Report",
  note: "Worth a look.",
};
const board: BoardData = {
  id: 5, question: "Later Library Hours?", created_by: "Jo",
  created_at: 1700000000, updated_at: 1700000000,
  pins: [claim, source],
  strings: [{
    id: 12, source_id: 11, claim_id: 10,
    stance: "backs", note: null, by: "Sam",
  }],
};

async function setup(data: BoardData = board) {
  get.mockResolvedValueOnce({ data });
  render(<Board chatId={17} boardId={5} onBack={jest.fn()} />);
  await screen.findByRole("heading", { name: board.question });
}

function openActions(pin: Pin) {
  const card = within(screen.getByRole("article", { name: pin.title }));
  const toggle = card.getByRole("button", { name: `more for ${pin.title}` });
  expect(toggle).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute("aria-expanded", "true");
  return card;
}

beforeEach(() => jest.resetAllMocks());

describe("Board", () => {
  it("keeps strings readable and actionable in list view", async () => {
    await setup();
    fireEvent.click(screen.getByRole("button", { name: "list view" }));
    const card = within(screen.getByRole("article", { name: source.title }));
    expect(card.getByText("this backs it")).toBeInTheDocument();
    expect(card.getByText(claim.title)).toBeInTheDocument();
    expect(card.getByText("Mira")).toHaveClass("keep-case");
    expect(card.getByText("Sam")).toHaveClass("keep-case");
    openActions(source);
    expect(card.getByRole("button", { name: /disconnect from More people/ })).toBeEnabled();
    const link = card.getByRole("link", { name: /Branch Report/ });
    expect(link).toHaveAttribute("href", source.link_url);
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(link).toHaveAttribute("target", "_blank");
    expect(get).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "board view" }));
    expect(screen.getByRole("button", { name: "list view" })).toBeInTheDocument();
  });

  it("keeps evidence visible and closes pin actions with Escape", async () => {
    await setup();
    const article = screen.getByRole("article", { name: source.title });
    const card = within(article);
    const toggle = card.getByRole("button", { name: `more for ${source.title}` });
    expect(card.getByText(source.quote!)).toBeVisible();
    expect(card.getByText("this backs it")).toBeVisible();
    expect(article).toHaveTextContent("connected by Sam");
    expect(card.queryByRole("button", { name: "edit" })).toBeNull();
    expect(card.queryByRole("button", { name: "remove" })).toBeNull();
    expect(card.queryByRole("button", { name: /disconnect from/ })).toBeNull();
    expect(card.queryByText("edits")).toBeNull();
    openActions(source);
    const edit = card.getByRole("button", { name: "edit" });
    edit.focus();
    expect(edit).toHaveFocus();
    fireEvent.keyDown(edit, { key: "Escape" });
    expect(toggle).toHaveFocus();
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(card.queryByRole("button", { name: "edit" })).toBeNull();
    expect(get).toHaveBeenCalledTimes(1);
  });

  it("disconnects a source through its pin actions", async () => {
    await setup();
    del.mockResolvedValueOnce({ data: undefined });
    get.mockResolvedValueOnce({ data: { ...board, strings: [] } });
    const card = openActions(source);
    fireEvent.click(card.getByRole("button", {
      name: `disconnect from ${claim.title}`,
    }));
    await waitFor(() => expect(del).toHaveBeenCalledWith(`${root}/strings/12`));
    await waitFor(() => expect(card.queryByText("this backs it")).toBeNull());
    expect(card.getByRole("button", { name: `more for ${source.title}` }))
      .toHaveAttribute("aria-expanded", "false");
    expect(card.getByText(source.quote!)).toBeVisible();
  });

  it("uses native keyboard controls to change a connection without dragging", async () => {
    await setup();
    const updated = { ...board.strings[0], stance: "cuts" as const };
    post.mockResolvedValueOnce({ data: updated });
    get.mockResolvedValueOnce({ data: { ...board, strings: [updated] } });

    const open = screen.getByRole("button", { name: "connect a source" });
    open.focus();
    expect(open).toHaveFocus();
    fireEvent.click(open);
    expect(open).toHaveAttribute("aria-expanded", "true");
    const sourceField = screen.getByRole("combobox", { name: "source" });
    const claimField = screen.getByRole("combobox", { name: "claim" });
    sourceField.focus();
    fireEvent.change(sourceField, { target: { value: "11" } });
    claimField.focus();
    fireEvent.change(claimField, { target: { value: "10" } });
    const cuts = screen.getByRole("radio", { name: "this cuts against it" });
    cuts.focus();
    fireEvent.click(cuts);
    expect(cuts).toBeChecked();
    const submit = screen.getByRole("button", { name: "connect" });
    submit.focus();
    expect(submit).toHaveFocus();
    fireEvent.submit(submit.closest("form")!);
    await waitFor(() => expect(post).toHaveBeenCalledWith(`${root}/strings`, {
      source_id: 11, claim_id: 10, stance: "cuts",
    }));
    const card = within(screen.getByRole("article", { name: source.title }));
    expect(await card.findByText("this cuts against it")).toBeInTheDocument();
    expect(card.queryByText("this backs it")).not.toBeInTheDocument();
  });

  it("creates a claim without sending a link", async () => {
    await setup();
    post.mockResolvedValueOnce({ data: claim });
    get.mockResolvedValueOnce({ data: board });
    fireEvent.click(screen.getByRole("button", { name: "pin something" }));
    const form = within(screen.getByRole("form", { name: "pin something" }));
    expect(form.queryByRole("textbox", { name: /link/ })).not.toBeInTheDocument();
    fireEvent.change(form.getByRole("textbox", { name: "title" }), {
      target: { value: "Weekends are Busier" },
    });
    fireEvent.click(form.getByRole("button", { name: "pin it" }));
    await waitFor(() => expect(post).toHaveBeenCalledWith(`${root}/pins`, {
      kind: "claim", title: "Weekends are Busier",
    }));
    expect(await screen.findByText("pinned.")).toBeInTheDocument();
  });

  it("edits another member’s pin and keeps their credit", async () => {
    await setup();
    const edited = { ...source, title: "Updated Report", edited: true };
    patch.mockResolvedValueOnce({ data: edited });
    get.mockResolvedValueOnce({ data: { ...board, pins: [claim, edited] } });
    const card = openActions(source);
    fireEvent.click(card.getByRole("button", { name: "edit" }));
    const title = screen.getByRole("textbox", { name: "title" });
    expect(title).toHaveFocus();
    fireEvent.change(title, { target: { value: edited.title } });
    fireEvent.click(screen.getByRole("button", { name: "save changes" }));
    const result = await screen.findByRole("article", { name: edited.title });
    expect(within(result).getByText("Mira")).toBeInTheDocument();
    expect(patch).toHaveBeenCalledWith(`${root}/pins/11`,
      expect.objectContaining({ title: "Updated Report" }));
  });

  it("loads previous versions only when edits is opened", async () => {
    await setup();
    get.mockResolvedValueOnce({ data: { edits: [{
      by: "Sam", at: 1700000001, before: { ...source, title: "Original Title" },
    }] } });
    const card = openActions(source);
    expect(get).toHaveBeenCalledTimes(1);
    fireEvent.click(card.getByText("edits"));
    expect(await card.findByText("Original Title")).toHaveClass("keep-case");
    expect(get).toHaveBeenCalledWith(`${root}/pins/11/history`);
  });

  it("confirms removal and refreshes pins and strings", async () => {
    await setup();
    del.mockResolvedValueOnce({ data: undefined });
    get.mockResolvedValueOnce({ data: { ...board, pins: [claim], strings: [] } });
    const card = openActions(source);
    fireEvent.click(card.getByRole("button", { name: "remove" }));
    expect(del).not.toHaveBeenCalled();
    fireEvent.click(card.getByRole("button", { name: "yes, remove it" }));
    await waitFor(() => expect(screen.queryByRole("article", { name: source.title })).not.toBeInTheDocument());
    expect(del).toHaveBeenCalledWith(`${root}/pins/11`);
  });

  it("never renders executable or non-http links", async () => {
    await setup({ ...board, pins: [claim, { ...source, link_url: "javascript:alert(1)" }] });
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(get).toHaveBeenCalledTimes(1);
  });
});
