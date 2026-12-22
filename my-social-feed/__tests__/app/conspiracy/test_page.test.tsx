import React from "react";
import { act, render, screen, within } from "@testing-library/react";
import api from "@/lib/api";
import { feedOf, makePost } from "../_feedModeKit";
import { fullText } from "../../../test-utils/fullText";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn(), patch: jest.fn(), interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } }, defaults: { baseURL: "", headers: { common: {} } } } }));
const mockedApi = api as jest.Mocked<typeof api>;
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }), usePathname: () => "/" }));
jest.mock("next/link", () => ({ children, href, ...props }: { children: React.ReactNode; href: string }) => React.createElement("a", { href, ...props }, children));
import ConspiracyPage from "@/app/conspiracy/page";

beforeEach(() => {
  jest.clearAllMocks();
  mockedApi.get.mockResolvedValue(feedOf([
    makePost(1, "Look at the #moon"),
    makePost(2, "The #moon again"),
    makePost(3, "Hidden #moon words", { content_warning: "spiders" }),
  ]));
});

describe("ConspiracyPage", () => {
  it("pins every post and lists the strings between them", async () => {
    await act(async () => { render(<ConspiracyPage />); });
    expect(await screen.findByTestId("note-1")).toBeInTheDocument();
    expect(within(screen.getByTestId("connections")).getAllByRole("listitem").map((li) => li.textContent))
      .toEqual(["@user1's post and @user2's post: #moon"]);
  });

  it("keeps a warned note covered, and never strings it by its words", async () => {
    await act(async () => { render(<ConspiracyPage />); });
    const note = await screen.findByTestId("note-3");
    expect(within(note).getByText(fullText("content warning: spiders"))).toBeInTheDocument();
    expect(within(note).queryByText(/Hidden/)).not.toBeInTheDocument();
    expect(screen.getByTestId("connections")).not.toHaveTextContent("user3");
  });

  it("says when nothing connects", async () => {
    mockedApi.get.mockResolvedValue(feedOf([makePost(1, "a"), makePost(2, "b")]));
    await act(async () => { render(<ConspiracyPage />); });
    expect(await screen.findByText("No connections on this board.")).toBeInTheDocument();
    expect(screen.getByText("These posts share no visible hashtag, mention or author.")).toBeInTheDocument();
    expect(screen.queryByTestId("connections")).not.toBeInTheDocument();
  });
});
