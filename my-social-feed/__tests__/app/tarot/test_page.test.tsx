import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import api from "@/lib/api";
import { feedOf, makePost } from "../_feedModeKit";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn(), patch: jest.fn(), interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } }, defaults: { baseURL: "", headers: { common: {} } } } }));
const mockedApi = api as jest.Mocked<typeof api>;
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }), usePathname: () => "/" }));
jest.mock("next/link", () => ({ children, href, ...props }: { children: React.ReactNode; href: string }) => React.createElement("a", { href, ...props }, children));
import TarotPage from "@/app/tarot/page";

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  mockedApi.get.mockResolvedValue(feedOf([
    makePost(1, "Hidden words", { content_warning: "spiders" }),
    makePost(2, "Hidden words", { content_warning: "spiders" }),
    makePost(3, "Hidden words", { content_warning: "spiders" }),
  ]));
});

describe("TarotPage", () => {
  it("lays three cards face down, and turns each over on request", async () => {
    await act(async () => { render(<TarotPage />); });
    for (const position of ["Past", "Present", "Future"]) {
      fireEvent.click(await screen.findByRole("button", { name: `Turn over the ${position} card` }));
      expect(screen.getByTestId(`tarot-${position.toLowerCase()}`)).toBeInTheDocument();
    }
    expect(screen.queryByRole("button", { name: /Turn over/ })).not.toBeInTheDocument();
  });

  it("keeps a turned card's warned post covered", async () => {
    await act(async () => { render(<TarotPage />); });
    fireEvent.click(await screen.findByRole("button", { name: "Turn over the Past card" }));
    const card = screen.getByTestId("tarot-past");
    expect(within(card).getByRole("note")).toHaveTextContent("Content warning: spiders");
    expect(within(card).queryByText("Hidden words")).not.toBeInTheDocument();
  });

  it("says it's for fun", async () => {
    await act(async () => { render(<TarotPage />); });
    expect(await screen.findByText("Today's spread is drawn at random, just for fun.")).toBeVisible();
  });
});
