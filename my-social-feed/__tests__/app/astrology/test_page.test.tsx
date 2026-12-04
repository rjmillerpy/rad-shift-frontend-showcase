import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import api from "@/lib/api";
import { feedOf, makePost } from "../_feedModeKit";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn(), patch: jest.fn(), interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } }, defaults: { baseURL: "", headers: { common: {} } } } }));
const mockedApi = api as jest.Mocked<typeof api>;
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }), usePathname: () => "/" }));
jest.mock("next/link", () => ({ children, href, ...props }: { children: React.ReactNode; href: string }) => React.createElement("a", { href, ...props }, children));
import AstrologyPage from "@/app/astrology/page";
import { RANDOM_SIGN_KEY, SIGN_KEY, randomSignFor } from "@/app/astrology/signs";

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  mockedApi.get.mockResolvedValue(feedOf([makePost(1, "The stars say rest.")]));
});

describe("AstrologyPage", () => {
  it("gives every sign a reading, the poster's sign holding their post", async () => {
    localStorage.setItem(RANDOM_SIGN_KEY, randomSignFor("user1") === "Aries" ? "Taurus" : "Aries");
    await act(async () => { render(<AstrologyPage />); });
    const panel = await screen.findByTestId(`sign-${randomSignFor("user1")}`);
    expect(within(panel).getByText("The stars say rest.")).toBeInTheDocument();
    expect(screen.getAllByText("The stars are quiet today.")).toHaveLength(11);
  });

  it("files a poster who chose a sign under it", async () => {
    mockedApi.get.mockResolvedValue(feedOf([makePost(1, "Chosen.", { zodiac_sign: "Virgo" })]));
    localStorage.setItem(RANDOM_SIGN_KEY, "Aries");
    await act(async () => { render(<AstrologyPage />); });
    expect(within(await screen.findByTestId("sign-Virgo")).getByText("Chosen.")).toBeInTheDocument();
  });

  it("reads the reader's random sign first, then their chosen one, and remembers it", async () => {
    const sign = randomSignFor("user1");
    localStorage.setItem(RANDOM_SIGN_KEY, sign === "Aries" ? "Taurus" : "Aries");
    await act(async () => { render(<AstrologyPage />); });
    expect(await screen.findByTestId("my-sign")).toHaveTextContent("(picked at random)");

    fireEvent.change(screen.getByLabelText("Your sign"), { target: { value: sign } });
    await waitFor(() => expect(within(screen.getByTestId("my-reading")).getByText("The stars say rest.")).toBeInTheDocument());
    expect(screen.queryByTestId(`sign-${sign}`)).not.toBeInTheDocument();
    expect(localStorage.getItem(SIGN_KEY)).toBe(sign);
  });
});
