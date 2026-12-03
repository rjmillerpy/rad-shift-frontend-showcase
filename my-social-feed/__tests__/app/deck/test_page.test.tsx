import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import api from "@/lib/api";
import { feedOf, makePost } from "../_feedModeKit";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn(), patch: jest.fn(), interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } }, defaults: { baseURL: "", headers: { common: {} } } } }));
const mockedApi = api as jest.Mocked<typeof api>;
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }), usePathname: () => "/" }));
jest.mock("next/link", () => ({ children, href, ...props }: { children: React.ReactNode; href: string }) => React.createElement("a", { href, ...props }, children));
import DeckPage from "@/app/deck/page";

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  mockedApi.get.mockResolvedValue(feedOf([makePost(1, "First card"), makePost(2, "Second card"), makePost(3, "Third card")]));
});

describe("DeckPage", () => {
  it("deals one post per card and draws the next with the button or arrow keys", async () => {
    await act(async () => { render(<DeckPage />); });
    expect(await screen.findByText("First card")).toBeInTheDocument();
    expect(screen.getByTestId("deck-position")).toHaveTextContent("1 of 3");
    fireEvent.click(screen.getByRole("button", { name: /Draw next/ }));
    expect(screen.getByText("Second card")).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(screen.getByText("Third card")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Draw next/ })).toBeDisabled();
    fireEvent.keyDown(window, { key: "ArrowLeft" });
    expect(screen.getByText("Second card")).toBeInTheDocument();
  });

  it("names each card for screen readers", async () => {
    await act(async () => { render(<DeckPage />); });
    expect(await screen.findByTestId("deck-card")).toHaveAccessibleName(/of [♠♥♦♣], post by user1$/);
  });

  it("asks for more cards as the hand runs low, with no Load more button", async () => {
    mockedApi.get.mockResolvedValueOnce(feedOf([makePost(1, "Only card")], true)).mockResolvedValue(feedOf([makePost(2, "Next page")]));
    await act(async () => { render(<DeckPage />); });
    await waitFor(() => expect(mockedApi.get).toHaveBeenCalledWith("/posts/algo", { params: { offset: 1, limit: expect.any(Number) } }));
    expect(screen.queryByTestId("load-more")).not.toBeInTheDocument();
  });
});
