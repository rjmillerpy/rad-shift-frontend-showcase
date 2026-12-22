import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import api from "@/lib/api";
import { feedOf, makePost } from "../_feedModeKit";
import { fullText } from "../../../test-utils/fullText";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn(), patch: jest.fn(), interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } }, defaults: { baseURL: "", headers: { common: {} } } } }));
const mockedApi = api as jest.Mocked<typeof api>;
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }), usePathname: () => "/" }));
jest.mock("next/link", () => ({ children, href, ...props }: { children: React.ReactNode; href: string }) => React.createElement("a", { href, ...props }, children));
import DungeonPage from "@/app/dungeon/page";
import { REST_EVERY } from "@/app/dungeon/rooms";

const FEED = Array.from({ length: REST_EVERY + 1 }, (_, i) => makePost(i + 1, `Room text ${i + 1}`));

beforeEach(() => {
  jest.clearAllMocks();
  mockedApi.get.mockResolvedValue(feedOf(FEED));
});

describe("DungeonPage", () => {
  it("goes room by room with the buttons and arrow keys", async () => {
    await act(async () => { render(<DungeonPage />); });
    expect(within(await screen.findByTestId("dungeon-room")).getByText("Room text 1")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Back up" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Go deeper" }));
    expect(screen.getByText("Room text 2")).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "ArrowDown" });
    expect(screen.getByTestId("dungeon-depth")).toHaveTextContent("Depth 3");
    fireEvent.keyDown(window, { key: "ArrowUp" });
    expect(screen.getByText("Room text 2")).toBeInTheDocument();
  });

  it("reaches a safe room that offers the way out", async () => {
    await act(async () => { render(<DungeonPage />); });
    await screen.findByTestId("dungeon-room");
    for (let i = 0; i < REST_EVERY; i++) fireEvent.click(screen.getByRole("button", { name: "Go deeper" }));
    const rest = screen.getByTestId("safe-room");
    expect(rest).toHaveTextContent(`You've read ${REST_EVERY} posts`);
    expect(within(rest).getByRole("link", { name: "Leave the dungeon" })).toHaveAttribute("href", "/");
  });

  it("keeps a warned post covered", async () => {
    mockedApi.get.mockResolvedValue(feedOf([makePost(1, "Hidden words", { content_warning: "spiders" })]));
    await act(async () => { render(<DungeonPage />); });
    expect(await screen.findByText(fullText("content warning: spiders"))).toBeInTheDocument();
    expect(screen.queryByText("Hidden words")).not.toBeInTheDocument();
  });
});
