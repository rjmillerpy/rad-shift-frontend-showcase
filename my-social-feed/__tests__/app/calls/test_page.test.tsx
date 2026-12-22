import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import CallsPage from "@/app/calls/page";
import api from "@/lib/api";

let mockQuery = "";
let mockToken: string | null = "reader";

jest.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ token: mockToken }) }));
jest.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(mockQuery),
}));
jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), delete: jest.fn(), put: jest.fn() },
}));

const get = api.get as jest.Mock;
const post = api.post as jest.Mock;
const remove = api.delete as jest.Mock;
const due = {
  id: 8, text: "The Bridge opens Friday.", confidence: "pretty_sure",
  post_id: 42, post_excerpt: "The Bridge", created_at: 1708286400,
  due_at: 1708372800, settled_at: null, outcome: null, note: null,
};
const open = { ...due, id: 9, text: "Rain next week.", post_id: null };
const settled = {
  ...due, id: 10, text: "The Market moves.", outcome: "didnt",
  settled_at: 1708459200, note: "Waiting for Dry Ground.",
};
const calls = { due: [due], open: [open], settled: [settled] };
const calibration = { confidence: "pretty_sure", happened: 7, total: 10 };
const source = { text: "New Signs on the Path.", user: { username: "Eli" } };

function respond(summary: typeof calibration | null = calibration, preview: unknown = source) {
  get.mockImplementation((path: string) => {
    if (path === "/learning/calls") return Promise.resolve({ data: calls });
    if (path === "/learning/looking-back") return Promise.resolve({ data: { calibration: summary } });
    if (path === "/posts/42" && preview) return Promise.resolve({ data: { post: preview } });
    return Promise.reject(new Error("not found"));
  });
}

function button(name: string) {
  return screen.getByRole("button", { name });
}

function fill() {
  const date = screen.getByLabelText("bring it back") as HTMLInputElement;
  fireEvent.change(screen.getByLabelText("what’s your call?"), {
    target: { value: "The Path opens in April." },
  });
  fireEvent.change(date, { target: { value: date.min } });
  const [year, month, day] = date.min.split("-").map(Number);
  return new Date(year, month - 1, day, 12).getTime() / 1000;
}

describe("your calls", () => {
  beforeEach(() => {
    jest.resetAllMocks();
    mockToken = "reader";
    mockQuery = "";
    respond();
    post.mockResolvedValue({ data: due });
    remove.mockResolvedValue({ status: 204 });
  });

  it("does not fetch or render private content when signed out", () => {
    mockToken = null;
    const { container } = render(<CallsPage />);
    expect(container).toBeEmptyDOMElement();
    expect(get).not.toHaveBeenCalled();
  });

  it("creates without a post and clears a selected confidence", async () => {
    render(<CallsPage />);
    await screen.findByText(due.text);
    const due_at = fill();
    fireEvent.click(button("probably"));
    expect(button("probably")).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(button("probably"));
    expect(button("probably")).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(button("save my call"));
    await waitFor(() => expect(post).toHaveBeenCalledWith("/learning/calls", {
      text: "The Path opens in April.", due_at,
    }));
    await waitFor(() => expect(screen.getByLabelText("what’s your call?")).toHaveValue(""));
    expect(screen.getByLabelText("bring it back")).toHaveValue("");
  });

  it.each([
    source,
    { text: source.text, username: "Eli" },
  ])("creates with either post author shape", async preview => {
    mockQuery = "post=42";
    respond(calibration, preview);
    render(<CallsPage />);
    expect(await screen.findByText(source.text)).toHaveClass("keep-case");
    expect(screen.getByText("Eli")).toHaveClass("keep-case");
    expect(get).toHaveBeenCalledWith("/posts/42");
    const due_at = fill();
    fireEvent.click(button("pretty sure"));
    await waitFor(() => expect(button("save my call")).toBeEnabled());
    fireEvent.click(button("save my call"));
    await waitFor(() => expect(post).toHaveBeenCalledWith("/learning/calls", {
      text: "The Path opens in April.", due_at, post_id: 42, confidence: "pretty_sure",
    }));
  });

  it("leaves out a post that cannot be fetched", async () => {
    mockQuery = "post=42";
    respond(null, null);
    render(<CallsPage />);
    await screen.findByText(due.text);
    const due_at = fill();
    await waitFor(() => expect(button("save my call")).toBeEnabled());
    fireEvent.click(button("save my call"));
    await waitFor(() => expect(post).toHaveBeenCalledWith("/learning/calls", {
      text: "The Path opens in April.", due_at,
    }));
  });

  it("clears the draft on cancel and enforces the input limits", async () => {
    render(<CallsPage />);
    await screen.findByText(due.text);
    const input = screen.getByLabelText("what’s your call?");
    expect(input).toHaveAttribute("maxlength", "280");
    const date = screen.getByLabelText("bring it back") as HTMLInputElement;
    expect(date.type).toBe("date");
    expect(date.min).toBeTruthy();
    expect(date.max > date.min).toBe(true);
    fill();
    fireEvent.click(button("maybe"));
    fireEvent.click(button("cancel"));
    expect(input).toHaveValue("");
    expect(date).toHaveValue("");
    expect(button("maybe")).toHaveAttribute("aria-pressed", "false");
    expect(post).not.toHaveBeenCalled();
  });

  it.each([
    ["it happened", "happened"],
    ["it didn’t", "didnt"],
    ["still unclear", "unclear"],
    ["ask me later", "later"],
  ])("settles immediately with %s", async (label, outcome) => {
    render(<CallsPage />);
    await screen.findByText(due.text);
    expect(screen.getByText("you wanted to check on this")).toBeVisible();
    expect(screen.getByRole("link", { name: "see the original post" }))
      .toHaveAttribute("href", "/agora/42");
    fireEvent.click(button(label));
    await waitFor(() => expect(post).toHaveBeenCalledWith("/learning/calls/8/settle", { outcome }));
    await waitFor(() => expect(get.mock.calls.filter(([path]) =>
      path === "/learning/calls",
    )).toHaveLength(2));
  });

  it("includes an optional note without changing its case", async () => {
    render(<CallsPage />);
    await screen.findByText(due.text);
    fireEvent.click(button("add a note"));
    const note = screen.getByLabelText("anything to remember about it?");
    expect(note).toHaveAttribute("maxlength", "280");
    fireEvent.change(note, { target: { value: "Opened on Friday." } });
    fireEvent.click(button("it happened"));
    await waitFor(() => expect(post).toHaveBeenCalledWith("/learning/calls/8/settle", {
      outcome: "happened", note: "Opened on Friday.",
    }));
  });

  it.each([due, open, settled])("confirms or cancels deletion of call $id", async call => {
    render(<CallsPage />);
    const text = await screen.findByText(call.text);
    const scope = within(call.settled_at === null
      ? text.closest("article")!
      : text.parentElement!.parentElement!);
    fireEvent.click(scope.getByRole("button", { name: "delete" }));
    expect(scope.getByText("delete this call?")).toBeVisible();
    fireEvent.click(scope.getByRole("button", { name: "no" }));
    expect(remove).not.toHaveBeenCalled();
    fireEvent.click(scope.getByRole("button", { name: "delete" }));
    fireEvent.click(scope.getByRole("button", { name: "yes" }));
    await waitFor(() => expect(remove).toHaveBeenCalledWith(`/learning/calls/${call.id}`));
  });

  it("groups settled calls in one tile and confirms deletion only in the selected row", async () => {
    const second = { ...settled, id: 11, text: "Rain on Sunday.", outcome: "happened", note: null };
    get.mockImplementation((path: string) => Promise.resolve({
      data: path === "/learning/calls"
        ? { ...calls, settled: [settled, second] }
        : { calibration },
    }));
    render(<CallsPage />);
    const heading = await screen.findByRole("heading", { name: "calls you settled" });
    const tile = heading.closest("article")!;
    expect(tile).toHaveAttribute("id", "settled");
    const list = within(tile);
    expect(list.getByText(settled.text)).toHaveClass("keep-case");
    expect(list.getByText(second.text)).toHaveClass("keep-case");
    expect(list.getByText(settled.note)).toHaveClass("keep-case");
    expect(list.getByText("it didn’t")).toBeVisible();
    expect(list.getByText("it happened")).toBeVisible();
    expect(tile.querySelectorAll("time")).toHaveLength(2);
    const deletes = list.getAllByRole("button", { name: "delete" });
    expect(deletes).toHaveLength(2);
    fireEvent.click(deletes[1]);
    expect(deletes[0]).toBeVisible();
    expect(list.getAllByText("delete this call?")).toHaveLength(1);
    fireEvent.click(list.getByRole("button", { name: "yes" }));
    await waitFor(() => expect(remove).toHaveBeenCalledWith("/learning/calls/11"));
  });

  it("omits the settled tile when there are no settled calls", async () => {
    get.mockImplementation((path: string) => Promise.resolve({
      data: path === "/learning/calls" ? { ...calls, settled: [] } : { calibration: null },
    }));
    render(<CallsPage />);
    await screen.findByText(due.text);
    expect(screen.queryByRole("heading", { name: "calls you settled" })).not.toBeInTheDocument();
  });

  it("shows calibration and links to settled calls when available", async () => {
    render(<CallsPage />);
    expect(await screen.findByText(
      "when you said “pretty sure”, it happened 7 of the last 10 times.",
    )).toBeVisible();
    expect(screen.getByRole("link", { name: "see those calls" })).toHaveAttribute("href", "#settled");
    expect(screen.getByText(open.text)).toHaveClass("keep-case");
    expect(screen.getByText(settled.note)).toHaveClass("keep-case");
  });

  it("omits the calibration tile when null", async () => {
    respond(null);
    render(<CallsPage />);
    await screen.findByText(due.text);
    expect(screen.queryByRole("heading", { name: "looking back" })).not.toBeInTheDocument();
    expect(screen.queryByText("see those calls")).not.toBeInTheDocument();
  });

  it("keeps the draft after an unsuccessful save", async () => {
    post.mockRejectedValueOnce(new Error("offline"));
    render(<CallsPage />);
    await screen.findByText(due.text);
    fill();
    fireEvent.click(button("save my call"));
    expect(await screen.findByRole("alert")).toHaveTextContent("couldn’t save that. try again?");
    expect(screen.getByLabelText("what’s your call?")).toHaveValue("The Path opens in April.");
  });
});
