/** Newspaper's page. Only the HTTP client and Next's router are replaced. */
import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import api from "@/lib/api";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn(), patch: jest.fn(), interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } }, defaults: { baseURL: "", headers: { common: {} } } } }));
const mockedApi = api as jest.Mocked<typeof api>;
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }), usePathname: () => "/newspaper" }));
jest.mock("next/link", () => ({ children, href, ...props }: { children: React.ReactNode; href: string }) => React.createElement("a", { href, ...props }, children));

import NewspaperPage from "@/app/newspaper/page";
import { moreAction } from "../../../test-utils/postToolbar";

const makePost = (id: number, text: string, overrides: object = {}) => ({
  id, text, username: `user${id}`, likes: 0, reposts: 0, shares: 0, saves: 0, laughs: 0,
  unix_timestamp: 1764763200 + id * 60, post_metadata: {}, profile_picture_url: null,
  image_url: null, video_url: null, audio_url: null, image_urls: null,
  liked_by_me: false, laughed_by_me: false, saved_by_me: false, replies_count: 0, ...overrides,
});

const posts = [
  makePost(1, "Council approves new park. Work starts in spring."),
  makePost(2, "Local cat elected mayor. Dogs object.", { image_url: "https://img.test/cat.jpg", post_metadata: { tags: ["#politics"] } }),
  makePost(3, "Rain expected."),
  makePost(4, "Bakery wins prize."),
  makePost(5, "Something upsetting happened.", { content_warning: "violence" }),
  makePost(6, "Made by a model.", { ai_label: "author" }),
];

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  mockedApi.get.mockResolvedValue({ data: { posts, has_more: false } });
});

async function open() {
  await act(async () => { render(<NewspaperPage />); });
  await waitFor(() => expect(screen.getByTestId("front-page")).toBeInTheDocument());
}

describe("NewspaperPage", () => {
  it("prints the masthead and today's date", async () => {
    await open();
    expect(screen.getByText("The Daily Shift")).toBeInTheDocument();
    expect(screen.getByText(new RegExp(String(new Date().getFullYear())))).toBeInTheDocument();
  });

  it("leads with the pictured story, its section and byline", async () => {
    await open();
    const lead = screen.getAllByRole("article")[0];
    expect(within(lead).getByRole("heading", { name: "Local cat elected mayor." })).toBeInTheDocument();
    expect(within(lead).getByText("politics")).toBeInTheDocument();
    expect(within(lead).getByText("@user2")).toBeInTheDocument();
    expect(within(lead).getByText("Dogs object.")).toBeInTheDocument();
  });

  it("links each headline to its post", async () => {
    await open();
    expect(screen.getByRole("link", { name: "Council approves new park." })).toHaveAttribute("href", "/post/1");
  });

  it("keeps a warned story covered until the reader asks", async () => {
    await open();
    const story = screen.getByTestId("story-5");

    expect(within(story).getByRole("note")).toHaveTextContent("content warning: violence");
    expect(within(story).queryByText("Something upsetting happened.")).not.toBeInTheDocument();

    fireEvent.click(within(story).getByRole("button", { name: "Show post" }));

    expect(within(story).getByText("Something upsetting happened.")).toBeInTheDocument();
  });

  it("labels a story made with AI", async () => {
    await open();
    expect(within(screen.getByTestId("story-6")).getByText(/AI-generated/)).toBeInTheDocument();
  });

  it("reads the Following feed on that tab", async () => {
    await open();
    await act(async () => { fireEvent.click(screen.getByRole("tab", { name: "Following" })); });
    await waitFor(() => expect(mockedApi.get).toHaveBeenLastCalledWith("/posts/following", expect.anything()));
  });

  it("likes a story through the API", async () => {
    mockedApi.post.mockResolvedValue({ data: {} });
    localStorage.setItem("token", "t");
    await open();
    const story = screen.getByTestId("story-1");
    const like = moreAction("Like", within(story));
    await act(async () => { fireEvent.click(like); });
    // The page also asks for saved-for-later posts, so look for the like among the calls.
    await waitFor(() => expect(mockedApi.post.mock.calls.map(([url]) => url)).toContain("/posts/like/1"));
  });
});
