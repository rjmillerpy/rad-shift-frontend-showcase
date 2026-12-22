import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import api from "@/lib/api";
import { feedOf, makePost } from "../_feedModeKit";
import { fullText } from "../../../test-utils/fullText";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn(), patch: jest.fn(), interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } }, defaults: { baseURL: "", headers: { common: {} } } } }));
const mockedApi = api as jest.Mocked<typeof api>;
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }), usePathname: () => "/" }));
jest.mock("next/link", () => ({ children, href, ...props }: { children: React.ReactNode; href: string }) => React.createElement("a", { href, ...props }, children));

import WindowShoppingPage from "@/app/window-shopping/page";

beforeEach(() => {
  jest.clearAllMocks();
  mockedApi.get.mockResolvedValue(feedOf([
    makePost(1, "Reading a good book"),
    makePost(2, "Hidden words", { content_warning: "spiders", image_url: "https://img.test/spider.jpg" }),
  ]));
});

describe("WindowShoppingPage", () => {
  it("dresses a shop window for each post, named for what it talks about", async () => {
    await act(async () => { render(<WindowShoppingPage />); });
    const shop = await screen.findByTestId("storefront-1");
    expect(within(shop).getByRole("heading", { name: "User1's Books" })).toBeInTheDocument();
    expect(within(shop).getByText("Reading a good book")).toBeInTheDocument();
  });

  it("keeps a warned post's words and picture behind its cover", async () => {
    await act(async () => { render(<WindowShoppingPage />); });
    const shop = await screen.findByTestId("storefront-2");

    expect(within(shop).getByText(fullText("content warning: spiders"))).toBeInTheDocument();
    expect(within(shop).queryByText("Hidden words")).not.toBeInTheDocument();
    expect(shop.querySelector('img[src="https://img.test/spider.jpg"]')).toBeNull();

    fireEvent.click(within(shop).getByRole("button", { name: "Show post" }));

    expect(within(shop).getByText("Hidden words")).toBeInTheDocument();
  });
});
