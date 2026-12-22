import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import api from "@/lib/api";
import { feedOf, makePost } from "../_feedModeKit";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn(), patch: jest.fn(), interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } }, defaults: { baseURL: "", headers: { common: {} } } } }));
const mockedApi = api as jest.Mocked<typeof api>;
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }), usePathname: () => "/" }));
jest.mock("next/link", () => ({ children, href, ...props }: { children: React.ReactNode; href: string }) => React.createElement("a", { href, ...props }, children));

import DetectivePage from "@/app/detective/page";
import { buildCase } from "@/app/detective/caseFile";
import { localDay } from "@/components/feedMode/seeded";
import type { Post } from "@/types/post";

const FEED = [makePost(1, "one"), makePost(2, "two"), makePost(3, "three")];

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  mockedApi.get.mockResolvedValue(feedOf(FEED));
});

// Each post toolbar has its own quiet status line. The verdict is the paragraph.
const verdict = () => screen.getAllByRole("status")
  .find((status) => status.tagName === "P")!;

describe("DetectivePage", () => {
  it("shows the evidence, clears a wrong suspect, and closes the case on the right one", async () => {
    await act(async () => { render(<DetectivePage />); });

    const theCase = buildCase(FEED as unknown as Post[], localDay(new Date()))!;
    expect(await screen.findByTestId("evidence")).toHaveTextContent(theCase.mystery.text);
    expect(screen.getByRole("heading", {
      name: theCase.title.toLowerCase(),
    })).toBeInTheDocument();

    const wrong = theCase.suspects.find((s) => s !== theCase.culprit)!;

    expect(verdict().textContent).toBe("who wrote it?");

    fireEvent.click(screen.getByRole("button", { name: `accuse @${wrong}` }));

    expect(verdict().textContent).toBe(`not @${wrong}. keep looking.`);
    expect(screen.getByRole("button", { name: `accuse @${wrong}` })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: `accuse @${theCase.culprit}` }));

    expect(verdict().textContent).toBe(`case closed: it was @${theCase.culprit}.`);
    expect(within(verdict()).getByRole("link", {
      name: `@${theCase.culprit}`,
    })).toHaveAttribute("href", `/profile/${theCase.culprit}`);
  });

  it("tags every AI-labelled statement", async () => {
    const ai = { ai_label: "author" };
    const posts = [1, 2, 3, 4, 5, 6].map((id) =>
      makePost(id, `said ${id}`, { ...ai, username: `user${id % 3}` }),
    );
    mockedApi.get.mockResolvedValue(feedOf(posts));

    await act(async () => { render(<DetectivePage />); });

    const file = await screen.findByTestId("case-file");
    const statements = file.querySelectorAll("blockquote");
    expect(statements).toHaveLength(5);

    statements.forEach((quote) => {
      expect(quote.textContent).toMatch(/^said \d$/);

      const statement = quote.parentElement!;
      expect(statement.querySelectorAll("blockquote")).toHaveLength(1);

      const label = within(statement).getByText("[AI-generated]", { exact: true });
      expect(label).toBeVisible();
      expect(label).toHaveClass("keep-case");
      expect(quote.previousElementSibling).toContainElement(label);
    });

    const evidence = within(file).getByRole("region", { name: "the evidence" });
    expect(within(evidence).getByText(/AI-generated/)).toBeVisible();
  });

  it("says so when the town is too quiet for a case", async () => {
    mockedApi.get.mockResolvedValue(feedOf([makePost(1, "alone")]));
    await act(async () => { render(<DetectivePage />); });
    expect(await screen.findByTestId("no-case")).toBeInTheDocument();
  });

  it("works the case already drawn on this device, guesses and all", async () => {
    const day = localDay(new Date());
    const drawn = buildCase(FEED as unknown as Post[], day)!;
    const wrong = drawn.suspects.find((s) => s !== drawn.culprit)!;

    localStorage.setItem("detective_case", JSON.stringify({
      day,
      case: drawn,
      cleared: [wrong],
      solved: false,
    }));

    mockedApi.get.mockResolvedValue(feedOf([makePost(9, "a different feed")]));

    await act(async () => { render(<DetectivePage />); });

    expect(await screen.findByTestId("evidence")).toHaveTextContent(drawn.mystery.text);
    expect(verdict().textContent).toBe(`not @${wrong}. keep looking.`);
  });
});
