import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import api from "@/lib/api";
import { feedOf, makePost } from "../_feedModeKit";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn(), patch: jest.fn(), interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } }, defaults: { baseURL: "", headers: { common: {} } } } }));
const mockedApi = api as jest.Mocked<typeof api>;
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }), usePathname: () => "/" }));
jest.mock("next/link", () => ({ children, href, ...props }: { children: React.ReactNode; href: string }) => React.createElement("a", { href, ...props }, children));
import AstrologyPage from "@/app/astrology/page";
import { SIGN_KEY, signOf } from "@/app/astrology/signs";

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  mockedApi.get.mockResolvedValue(feedOf([makePost(1, "The stars say rest.")]));
});

describe("AstrologyPage", () => {
  it("gives each of the twelve signs a reading, the poster's sign holding their post", async () => {
    await act(async () => { render(<AstrologyPage />); });
    const sign = signOf("user1");
    const panel = await screen.findByTestId(`sign-${sign}`);
    expect(within(panel).getByText("The stars say rest.")).toBeInTheDocument();
    expect(screen.getAllByText("The stars are quiet today.")).toHaveLength(11);
  });

  it("puts the reader's chosen sign first and remembers it", async () => {
    await act(async () => { render(<AstrologyPage />); });
    const sign = signOf("user1");
    fireEvent.change(await screen.findByRole("combobox"), { target: { value: sign } });
    expect(within(screen.getByTestId("my-reading")).getByText("The stars say rest.")).toBeInTheDocument();
    expect(screen.queryByTestId(`sign-${sign}`)).not.toBeInTheDocument();
    expect(localStorage.getItem(SIGN_KEY)).toBe(sign);
  });
});
