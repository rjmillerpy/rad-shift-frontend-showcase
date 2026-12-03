import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import api from "@/lib/api";
import { feedOf, makePost } from "../_feedModeKit";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn(), patch: jest.fn(), interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } }, defaults: { baseURL: "", headers: { common: {} } } } }));
const mockedApi = api as jest.Mocked<typeof api>;
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }), usePathname: () => "/" }));
jest.mock("next/link", () => ({ children, href, ...props }: { children: React.ReactNode; href: string }) => React.createElement("a", { href, ...props }, children));
import ZinePage from "@/app/zine/page";

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  mockedApi.get.mockResolvedValue(feedOf([
    makePost(1, "Cut this out and keep it."),
    makePost(2, "Hidden words", { content_warning: "gore", image_url: "https://img.test/g.jpg" }),
  ]));
});

describe("ZinePage", () => {
  it("pastes each post in as a tilted clipping with its byline", async () => {
    await act(async () => { render(<ZinePage />); });
    const clip = await screen.findByTestId("clipping-1");
    expect(within(clip).getByText("Cut this out and keep it.")).toBeInTheDocument();
    expect(within(clip).getByText("@user1")).toBeInTheDocument();
    expect(clip.style.transform).toMatch(/^rotate\(-?\d+(\.\d)?deg\)$/);
    expect(screen.getByLabelText("RADZINE")).toBeInTheDocument();
  });

  it("keeps a warned clipping, picture and all, covered until asked", async () => {
    await act(async () => { render(<ZinePage />); });
    const clip = await screen.findByTestId("clipping-2");
    expect(within(clip).getByRole("note")).toHaveTextContent("Content warning: gore");
    expect(clip.querySelector('img[src="https://img.test/g.jpg"]')).toBeNull();
    fireEvent.click(within(clip).getByRole("button", { name: "Show post" }));
    expect(within(clip).getByText("Hidden words")).toBeInTheDocument();
  });
});
