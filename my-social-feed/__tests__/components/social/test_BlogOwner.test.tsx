import React from "react";
import "@testing-library/jest-dom";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import BlogEditorPage from "@/app/blog/new/page";
import BlogReaderPage from "@/app/blog/[slug]/page";
import api from "@/lib/api";
import { deleteBlog, updateBlog } from "@/lib/postChanges";

const mockPush = jest.fn();
const mockReplace = jest.fn();
let mockEditSlug: string | null = "harbour-radio";
let mockToken: string | null = "signed-in";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
  useParams: () => ({ slug: "harbour-radio" }),
  useSearchParams: () => ({
    get: (name: string) => name === "edit" ? mockEditSlug : null,
  }),
}));

jest.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ token: mockToken }),
}));

jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn() },
}));

jest.mock("@/lib/postChanges", () => ({
  editPost: jest.fn(),
  deletePost: jest.fn(),
  earlierVersions: jest.fn(),
  deleteBlog: jest.fn(),
  updateBlog: jest.fn(),
}));

jest.mock("@/components/FloatingButtons", () => () => null);
jest.mock("@/components/ReportButton", () => () => null);
jest.mock("@/app/blog/new/EditorToolbar", () => () => null);
jest.mock("@/app/blog/new/OgPanel", () => () => null);
jest.mock("@/app/blog/new/SeoPanel", () => () => null);
jest.mock("@/app/blog/new/PreviewColumn", () => () => null);
jest.mock("@/app/blog/new/PublishingPanels", () => ({
  MonetizationPanel: () => null,
  SocialSharingPanel: () => null,
  SchedulerPanel: () => null,
}));
jest.mock("@/components/aiCliches", () => ({
  findAiClichesInPost: () => [],
}));
jest.mock("@/components/seoAnalysis", () => ({
  htmlToPlainText: (value: string) => value,
}));
jest.mock("@/lib/sanitizeHtml", () => ({
  sanitizeHtml: () => "",
}));

const blog = {
  id: 72,
  slug: "harbour-radio",
  username: "radio",
  title: "Harbour radio",
  content_html: "<p>Long-wave 198.</p>",
  content_text: "Long-wave 198.",
  featured_image_url: null,
  tags: ["radio", "harbour"],
  category: "Stories",
  seo_title: "Radio story",
  seo_description: "A second-hand radio",
  og_title: "Radio",
  og_description: "Sea shanties",
  og_image: null,
  monetized: false,
  ad_placement: "none",
  is_published: true,
  published_at: 1797680000,
  reading_time_minutes: 1,
  view_count: 1,
  profile_picture_url: null,
};

function mockResponses(username = "radio") {
  (api.get as jest.Mock).mockImplementation(async (url: string) => {
    if (url === "/profile/me") return { data: { username } };
    if (url === "/blog/slug/harbour-radio") {
      return { data: { blog_post: blog } };
    }
    throw new Error(`Unexpected GET ${url}`);
  });

  (api.post as jest.Mock).mockResolvedValue({
    data: { blog_post: blog },
  });
}

beforeEach(() => {
  jest.resetAllMocks();
  mockToken = "signed-in";
  mockEditSlug = "harbour-radio";
  mockResponses();
});

it("links the author to the existing editor", async () => {
  render(<BlogReaderPage />);
  expect(await screen.findByRole("link", { name: "Edit" })).toHaveAttribute(
    "href",
    "/blog/new?edit=harbour-radio",
  );
  expect(screen.getByRole("button", { name: "Delete" })).toBeInTheDocument();
});

it("does not show author controls to another reader", async () => {
  mockResponses("another-reader");
  render(<BlogReaderPage />);

  await screen.findByRole("heading", { name: "Harbour radio" });
  expect(screen.queryByRole("link", { name: "Edit" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
});

it("does not show author controls when signed out", async () => {
  mockToken = null;
  render(<BlogReaderPage />);

  await screen.findByRole("heading", { name: "Harbour radio" });
  expect(screen.queryByRole("link", { name: "Edit" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
  expect(api.get).not.toHaveBeenCalledWith("/profile/me");
});

it("confirms blog deletion before navigating away", async () => {
  const user = userEvent.setup();
  (deleteBlog as jest.Mock).mockResolvedValue(undefined);

  render(<BlogReaderPage />);
  await user.click(await screen.findByRole("button", { name: "Delete" }));

  expect(deleteBlog).not.toHaveBeenCalled();
  expect(screen.getByText(/cannot be undone/i)).toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "Delete blog post" }));
  await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/blog"));
  expect(deleteBlog).toHaveBeenCalledWith(72);
  expect(screen.getByRole("status")).toHaveTextContent("Blog post deleted.");
});

it("loads the existing fields and updates the blog instead of creating another", async () => {
  const user = userEvent.setup();
  (updateBlog as jest.Mock).mockResolvedValue({ ...blog, slug: "radio-revised" });

  render(<BlogEditorPage />);
  const title = await screen.findByTestId("blog-title");

  expect(title).toHaveValue("Harbour radio");
  expect(screen.getByTestId("blog-content")).toHaveValue(blog.content_html);
  expect(screen.getByTestId("blog-tags")).toHaveValue("radio, harbour");
  expect(screen.getByTestId("blog-category")).toHaveValue("Stories");

  await user.clear(title);
  await user.type(title, "Radio revised");
  await user.click(screen.getByRole("button", { name: "Save changes" }));

  await waitFor(() => {
    expect(updateBlog).toHaveBeenCalledWith(72, expect.objectContaining({
      title: "Radio revised",
      content_html: blog.content_html,
      tags: blog.tags,
      seo_title: blog.seo_title,
      seo_description: blog.seo_description,
      og_title: blog.og_title,
      og_description: blog.og_description,
      is_draft: false,
    }));
  });

  expect(api.post).not.toHaveBeenCalledWith("/blog/create", expect.anything());
  expect(mockPush).toHaveBeenCalledWith("/blog/radio-revised");
});

it("keeps the blog editor contents after a failed update", async () => {
  const user = userEvent.setup();
  (updateBlog as jest.Mock).mockRejectedValue(new Error("Couldn’t save this revision."));

  render(<BlogEditorPage />);
  const title = await screen.findByTestId("blog-title");
  await user.clear(title);
  await user.type(title, "Unsaved revision");
  await user.click(screen.getByRole("button", { name: "Save changes" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn’t save this revision.");
  expect(title).toHaveValue("Unsaved revision");
  expect(mockPush).not.toHaveBeenCalled();
});

it("rejects an edit route for another author's blog", async () => {
  mockResponses("another-reader");
  render(<BlogEditorPage />);

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "You can only edit your own blog posts.",
  );
  expect(screen.queryByTestId("blog-title")).toBeNull();
  expect(updateBlog).not.toHaveBeenCalled();
});

it("preserves the existing create route", async () => {
  const user = userEvent.setup();
  mockEditSlug = null;

  render(<BlogEditorPage />);
  await user.type(await screen.findByTestId("blog-title"), "New post");
  await user.type(screen.getByTestId("blog-content"), "A new story.");
  await user.click(screen.getByTestId("publish-btn"));

  await waitFor(() => {
    expect(api.post).toHaveBeenCalledWith(
      "/blog/create",
      expect.objectContaining({ title: "New post", is_draft: false }),
    );
  });
  expect(updateBlog).not.toHaveBeenCalled();
});
