import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import api from "@/lib/api";
import { feedOf, makePost } from "../_feedModeKit";
import { fullText } from "../../../test-utils/fullText";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn(), patch: jest.fn(), interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } }, defaults: { baseURL: "", headers: { common: {} } } } }));
const mockedApi = api as jest.Mocked<typeof api>;
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }), usePathname: () => "/" }));
jest.mock("next/link", () => ({ children, href, ...props }: { children: React.ReactNode; href: string }) => React.createElement("a", { href, ...props }, children));
import GardenPage from "@/app/garden/page";

beforeEach(() => {
  jest.clearAllMocks();
  mockedApi.get.mockResolvedValue(feedOf([
    makePost(1, "Tomatoes are in", { likes: 7 }),
    makePost(2, "Hidden words", { content_warning: "spiders" }),
  ]));
});

describe("GardenPage", () => {
  it("selects the first plant by default and keeps the reader open when picked", async () => {
    await act(async () => { render(<GardenPage />); });
    const plant = await screen.findByTestId("plant-1");
    const otherPlant = screen.getByTestId("plant-2");

    expect(plant).toHaveAccessibleName(/bloom, planted by @user1/);
    expect(plant).toHaveAttribute("aria-pressed", "true");
    expect(plant).toHaveAttribute("aria-controls", "garden-reader");
    expect(otherPlant).toHaveAttribute("aria-pressed", "false");

    const reader = screen.getByTestId("plant-tag");
    expect(reader).toHaveAttribute("id", "garden-reader");
    expect(within(reader).getByText("Tomatoes are in")).toBeInTheDocument();

    fireEvent.click(plant);
    expect(plant).toHaveAttribute("aria-pressed", "true");
    expect(within(screen.getByTestId("plant-tag")).getByText("Tomatoes are in")).toBeInTheDocument();

    fireEvent.click(otherPlant);
    expect(plant).toHaveAttribute("aria-pressed", "false");
    expect(otherPlant).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByText("Tomatoes are in")).not.toBeInTheDocument();
    expect(screen.queryByText("Hidden words")).not.toBeInTheDocument();

    fireEvent.click(plant);
    expect(plant).toHaveAttribute("aria-pressed", "true");
    expect(otherPlant).toHaveAttribute("aria-pressed", "false");
    expect(within(screen.getByTestId("plant-tag")).getByText("Tomatoes are in")).toBeInTheDocument();
  });

  it("keeps a warned post's words behind its cover, even in the plant's name", async () => {
    await act(async () => { render(<GardenPage />); });
    const plant = await screen.findByTestId("plant-2");
    expect(plant.getAttribute("aria-label")).not.toMatch(/Hidden/);
    fireEvent.click(plant);
    expect(within(screen.getByTestId("plant-tag")).getByText(fullText("content warning: spiders"))).toBeInTheDocument();
    expect(screen.queryByText("Hidden words")).not.toBeInTheDocument();
  });
});
