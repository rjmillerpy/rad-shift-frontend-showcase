import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import api from "@/lib/api";
import { feedOf, makePost } from "../_feedModeKit";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn(), patch: jest.fn(), interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } }, defaults: { baseURL: "", headers: { common: {} } } } }));
const mockedApi = api as jest.Mocked<typeof api>;
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }), usePathname: () => "/" }));
jest.mock("next/link", () => ({ children, href, ...props }: { children: React.ReactNode; href: string }) => React.createElement("a", { href, ...props }, children));
import RadioPage from "@/app/radio/page";

/** The browser's speech engine is the boundary: a stand-in that records what is said. */
const spoken: string[] = [];
let finish: (() => void) | null = null;
class FakeUtterance { text: string; onend: (() => void) | null = null; constructor(text: string) { this.text = text; } }

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  spoken.length = 0;
  Object.assign(window, {
    SpeechSynthesisUtterance: FakeUtterance,
    speechSynthesis: { cancel: jest.fn(), speak: (u: FakeUtterance) => { spoken.push(u.text); finish = () => u.onend?.(); } },
  });
  mockedApi.get.mockResolvedValue(feedOf([
    makePost(1, "Good morning, listeners."),
    makePost(2, "Graphic words", { content_warning: "violence" }),
    makePost(3, "Last one."),
  ]));
});

describe("RadioPage", () => {
  it("reads each post aloud in turn, announcing a warned post only by its warning", async () => {
    await act(async () => { render(<RadioPage />); });
    fireEvent.click(await screen.findByRole("button", { name: "Play" }));
    expect(spoken).toEqual(["user1 says: Good morning, listeners."]);
    await act(async () => finish?.());
    expect(spoken[1]).toBe("Skipping a post from user2 with a content warning: violence.");
    expect(within(screen.getByTestId("now-playing")).queryByText("Graphic words")).not.toBeInTheDocument();
    await act(async () => finish?.());
    expect(spoken[2]).toBe("user3 says: Last one.");
    await act(async () => finish?.());
    expect(screen.getByRole("button", { name: "Play" })).toBeInTheDocument();
  });

  it("lists what's up next, warned posts by their warning", async () => {
    await act(async () => { render(<RadioPage />); });
    const upNext = await screen.findByRole("region", { name: "Up next" });
    expect(upNext).toHaveTextContent("@user2: content warning: violence");
    expect(upNext).not.toHaveTextContent("Graphic words");
  });

  it("still lets the reader move through posts without speech", async () => {
    Object.assign(window, { speechSynthesis: undefined });
    delete (window as { speechSynthesis?: unknown }).speechSynthesis;
    await act(async () => { render(<RadioPage />); });
    // Post toolbars carry their own quiet status lines; this is the page's.
    expect(await screen.findByText(/can't read aloud/)).toHaveAttribute("role", "status");
    fireEvent.click(screen.getByRole("button", { name: "Next post" }));
    expect(within(screen.getByTestId("now-playing")).getByRole("note")).toHaveTextContent("violence");
  });
});
