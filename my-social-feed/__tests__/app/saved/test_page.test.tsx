import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import SavedPage from "@/app/saved/page";
import api from "@/lib/api";

jest.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ token: "reader" }) }));
jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), delete: jest.fn(), put: jest.fn() },
}));

const get = api.get as jest.Mock;
const post = api.post as jest.Mock;
const remove = api.delete as jest.Mock;
const put = api.put as jest.Mock;
const card = {
  post_id: 42, author_username: "Maya", saved_at: 1708286400,
  excerpt: "There was a Stream.",
};
const settings = { recall_on: true, record_activity: false };

describe("saved", () => {
  beforeEach(() => {
    jest.resetAllMocks();
    post.mockResolvedValue({ data: { next_due_at: 1800000000 } });
    const other = { ...card, post_id: 73, excerpt: "Rain", coming_back: true, connects_to: [] };
    const save = { ...card, coming_back: false, connects_to: [other] };
    const library = { topics: [{ topic: "Rivers", saves: [save] }], other: [other] };
    get.mockImplementation((path: string) => Promise.resolve({
      data: path === "/learning/library" ? library : settings,
    }));
  });

  it("groups saves, links related posts and toggles by post id", async () => {
    remove.mockResolvedValueOnce({ status: 204 });
    render(<SavedPage />);
    await screen.findByRole("heading", { name: "Rivers" });
    expect(screen.getByRole("heading", { name: "everything else" })).toBeVisible();
    const first = within(screen.getAllByRole("article")[0]);
    expect(first.getByText(card.excerpt)).toHaveClass("keep-case");
    expect(first.getByRole("link", { name: "Rain" })).toHaveAttribute("href", "/agora/73");
    const toggle = first.getByRole("button", { name: "bring this back later" });
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(toggle);
    await waitFor(() => expect(toggle).toHaveAttribute("aria-pressed", "true"));
    expect(post).toHaveBeenCalledWith("/learning/cards", { post_id: 42 });
    fireEvent.click(toggle);
    await waitFor(() => expect(toggle).toHaveAttribute("aria-pressed", "false"));
    expect(remove).toHaveBeenCalledWith("/learning/cards/42");
  });

  it("preserves the activity preference when switching questions off", async () => {
    const next = { recall_on: false, record_activity: false };
    put.mockResolvedValueOnce({ data: next });
    render(<SavedPage />);
    const control = await screen.findByRole("switch");
    expect(get).toHaveBeenCalledWith("/learning/settings");
    expect(control).toHaveAttribute("aria-checked", "true");
    fireEvent.click(control);
    await waitFor(() => expect(control).toHaveAttribute("aria-checked", "false"));
    expect(put).toHaveBeenCalledWith("/learning/settings", next);
  });
});
