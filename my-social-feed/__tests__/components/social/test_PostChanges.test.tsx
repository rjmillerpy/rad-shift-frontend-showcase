import React from "react";
import "@testing-library/jest-dom";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Post } from "@/types/post";
import {
  editPost,
  deletePost,
  earlierVersions,
} from "@/lib/postChanges";
import EditablePostText from "@/components/social/EditablePostText";
import PostHistory from "@/components/social/PostHistory";
import QuotedPostPreview from "@/components/QuotedPostPreview";
import usePostChanges from "@/components/social/usePostChanges";
import DraftList from "@/app/profile/DraftList";

jest.mock("@/lib/postChanges", () => ({
  editPost: jest.fn(),
  deletePost: jest.fn(),
  earlierVersions: jest.fn(),
  deleteBlog: jest.fn(),
  updateBlog: jest.fn(),
}));

const mockEdit = editPost as jest.MockedFunction<typeof editPost>;
const mockDelete = deletePost as jest.MockedFunction<typeof deletePost>;
const mockHistory = earlierVersions as jest.MockedFunction<typeof earlierVersions>;

function makePost(overrides: Partial<Post> = {}): Post {
  return {
    id: 41,
    text: "The station plays sea shanties.",
    username: "radio",
    unix_timestamp: 1797680000,
    likes: 0,
    reposts: 0,
    shares: 0,
    saves: 0,
    laughs: 0,
    is_me: true,
    edited_at: null,
    ...overrides,
  };
}

type HarnessProps = {
  posts?: Post[];
  token?: string | null;
};

function Harness({ posts = [makePost()], token = "signed-in" }: HarnessProps) {
  const { controls, status } = usePostChanges();
  const visible = controls.list(posts);

  return (
    <main>
      {status}
      <div className="rs-feed-list">
        {visible.map((post) => (
          <article id={`post-${post.id}`} className="rs-post" key={post.id}>
            <PostHistory post={post} />
            <EditablePostText
              post={post}
              token={token}
              changes={controls}
              subject={post.parent_post_id != null ? "reply" : "post"}
            >
              <p className="rs-words">{post.text}</p>
            </EditablePostText>
            <QuotedPostPreview
              quotedPost={post.quoted_post}
              unavailable={post.quote_unavailable}
            />
          </article>
        ))}
      </div>
      {!visible.length && <p>No posts yet.</p>}
    </main>
  );
}

beforeEach(() => {
  jest.resetAllMocks();
});

describe("Author controls", () => {
  it.each([
    [true, "signed-in", true],
    [false, "signed-in", false],
    [undefined, "signed-in", false],
    [true, null, false],
    [true, "", false],
  ] as const)(
    "is_me=%s token=%s exposes controls=%s",
    (isMe, token, visible) => {
      render(<Harness token={token} posts={[makePost({ is_me: isMe })]} />);
      const edit = screen.queryByRole("button", { name: "Edit" });
      const remove = screen.queryByRole("button", { name: "Delete" });

      if (visible) {
        expect(edit).toBeInTheDocument();
        expect(remove).toBeInTheDocument();
      } else {
        expect(edit).not.toBeInTheDocument();
        expect(remove).not.toBeInTheDocument();
      }
    },
  );

  it("allows only the signed-in author's reply to be managed", () => {
    render(
      <Harness posts={[
        makePost({ id: 1, parent_post_id: 9 }),
        makePost({ id: 2, parent_post_id: 9, is_me: false }),
      ]} />,
    );

    const [mine, theirs] = screen.getAllByRole("article");
    expect(within(mine).getByRole("group", { name: "Manage reply" })).toBeInTheDocument();
    expect(within(theirs).queryByRole("button", { name: "Edit" })).toBeNull();
    expect(within(theirs).queryByRole("button", { name: "Delete" })).toBeNull();
  });
});

describe("Inline editing", () => {
  it("focuses the field, saves the text, and restores focus", async () => {
    const user = userEvent.setup();
    mockEdit.mockResolvedValue({
      post_id: 41,
      text: "Long-wave 198.",
      edited_at: 1797680400,
    });

    render(<Harness />);
    await user.click(screen.getByRole("button", { name: "Edit" }));

    const field = screen.getByRole("textbox", { name: "Edit post" });
    expect(field).toHaveFocus();
    expect(field).toHaveValue("The station plays sea shanties.");
    expect(field).toHaveAttribute("maxlength", "5000");

    await user.clear(field);
    await user.type(field, "Long-wave 198.");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(mockEdit).toHaveBeenCalledTimes(1);
    expect(mockEdit).toHaveBeenCalledWith(41, "Long-wave 198.");
    expect(await screen.findByText("Long-wave 198.")).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getByRole("button", { name: "Edited" })).toBeInTheDocument();
    expect(screen.getByText("Changes saved.")).toHaveAttribute("role", "status");
    await waitFor(() => expect(screen.getByRole("button", { name: "Edit" })).toHaveFocus());
  });

  it("uses the server's returned text and renders markup literally", async () => {
    const user = userEvent.setup();
    const text = "<b>Radio</b>\n<img src=x>";
    mockEdit.mockResolvedValue({ post_id: 41, text, edited_at: 1797680400 });

    const { container } = render(<Harness />);
    await user.click(screen.getByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(container.querySelector(".rs-words")?.textContent).toBe(text);
    });
    expect(container.querySelector(".rs-words img")).toBeNull();
    expect(container.querySelector(".rs-words b")).toBeNull();
  });

  it.each(["Cancel", "Escape"])("discards changes with %s", async (method) => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.click(screen.getByRole("button", { name: "Edit" }));
    const field = screen.getByRole("textbox");
    await user.clear(field);
    await user.type(field, "Unsaved text");

    if (method === "Escape") {
      await user.keyboard("{Escape}");
    } else {
      await user.click(screen.getByRole("button", { name: "Cancel" }));
    }

    expect(mockEdit).not.toHaveBeenCalled();
    expect(screen.getByText("The station plays sea shanties.")).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getByRole("button", { name: "Edit" })).toHaveFocus();
  });

  it("keeps a failed edit, displays the server message, and allows retry", async () => {
    const user = userEvent.setup();
    mockEdit.mockRejectedValueOnce(new Error("Please try again later."));
    mockEdit.mockResolvedValueOnce({
      post_id: 41,
      text: "Keep this",
      edited_at: 1797680400,
    });

    render(<Harness />);
    await user.click(screen.getByRole("button", { name: "Edit" }));
    const field = screen.getByRole("textbox");
    await user.clear(field);
    await user.type(field, "Keep this");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Please try again later.");
    expect(field).toHaveValue("Keep this");
    expect(screen.getByRole("button", { name: "Save changes" })).toBeEnabled();

    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Keep this")).toBeInTheDocument();
    expect(mockEdit).toHaveBeenCalledTimes(2);
  });

  it("does not submit more than 5000 characters", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: "Edit" }));

    const field = screen.getByRole("textbox");
    fireEvent.change(field, { target: { value: "x".repeat(5001) } });

    expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
    fireEvent.submit(screen.getByRole("form", { name: "Edit post" }));
    expect(mockEdit).not.toHaveBeenCalled();
  });

  it("prevents duplicate saves while the request is pending", async () => {
    const user = userEvent.setup();
    let resolve!: (value: Awaited<ReturnType<typeof editPost>>) => void;
    mockEdit.mockImplementation(() => new Promise((done) => { resolve = done; }));

    render(<Harness />);
    await user.click(screen.getByRole("button", { name: "Edit" }));
    const form = screen.getByRole("form", { name: "Edit post" });

    fireEvent.submit(form);
    fireEvent.submit(form);
    expect(mockEdit).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("textbox")).toHaveAttribute("readonly");

    resolve({ post_id: 41, text: "Saved once", edited_at: 1797680400 });
    expect(await screen.findByText("Saved once")).toBeInTheDocument();
  });
});

describe("Deletion", () => {
  it("requires confirmation and supports both cancel and Escape", async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.click(screen.getByRole("button", { name: "Delete" }));

    expect(mockDelete).not.toHaveBeenCalled();
    expect(screen.getByText(/cannot be undone/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();

    await user.keyboard("{Escape}");
    expect(screen.getByRole("button", { name: "Delete" })).toHaveFocus();

    await user.click(screen.getByRole("button", { name: "Delete" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(mockDelete).not.toHaveBeenCalled();
    expect(screen.getByRole("article")).toBeInTheDocument();
  });

  it("removes a confirmed post and announces the result", async () => {
    const user = userEvent.setup();
    mockDelete.mockResolvedValue(undefined);
    render(<Harness />);

    await user.click(screen.getByRole("button", { name: "Delete" }));
    await user.click(screen.getByRole("button", { name: "Delete post" }));

    expect(mockDelete).toHaveBeenCalledWith(41);
    expect(mockDelete).toHaveBeenCalledTimes(1);
    expect(await screen.findByText("No posts yet.")).toBeInTheDocument();
    expect(screen.queryByRole("article")).toBeNull();

    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Post deleted.");
    expect(status).toHaveFocus();
  });

  it("moves focus to the next post when one remains", async () => {
    const user = userEvent.setup();
    mockDelete.mockResolvedValue(undefined);
    render(<Harness posts={[makePost(), makePost({ id: 42, text: "Next post" })]} />);

    const first = screen.getAllByRole("article")[0];
    await user.click(within(first).getByRole("button", { name: "Delete" }));
    await user.click(within(first).getByRole("button", { name: "Delete post" }));

    await waitFor(() => expect(screen.getAllByRole("article")).toHaveLength(1));
    expect(screen.getByRole("button", { name: "Edit" })).toHaveFocus();
  });

  it("keeps the post and confirmation when deletion fails", async () => {
    const user = userEvent.setup();
    mockDelete.mockRejectedValue(new Error("This post could not be deleted."));
    render(<Harness />);

    await user.click(screen.getByRole("button", { name: "Delete" }));
    await user.click(screen.getByRole("button", { name: "Delete post" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("This post could not be deleted.");
    expect(screen.getByRole("article")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete post" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeEnabled();
  });
});

describe("Public history", () => {
  it("loads earlier versions on demand, newest first, including replacement times", async () => {
    const user = userEvent.setup();
    mockHistory.mockResolvedValue([
      { text: "Second wording", replaced_at: 1797680500 },
      { text: "<strong>First wording</strong>", replaced_at: 1797680400 },
    ]);

    render(<Harness token={null} posts={[makePost({ edited_at: 1797680500 })]} />);
    expect(mockHistory).not.toHaveBeenCalled();

    const trigger = screen.getByRole("button", { name: "Edited" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");

    await user.click(trigger);
    expect(mockHistory).toHaveBeenCalledWith(41);
    expect(await screen.findByText("Second wording")).toBeInTheDocument();

    const region = screen.getByRole("region", { name: "Earlier versions" });
    const rows = within(region).getAllByRole("listitem");

    expect(rows[0]).toHaveTextContent("Second wording");
    expect(rows[1]).toHaveTextContent("<strong>First wording</strong>");
    expect(rows[1].querySelector("strong")).toBeNull();
    expect(rows[0].querySelector("time")).toHaveAttribute(
      "datetime",
      new Date(1797680500 * 1000).toISOString(),
    );
    expect(rows[1].querySelector("time")).toHaveAttribute(
      "datetime",
      new Date(1797680400 * 1000).toISOString(),
    );

    await user.click(within(region).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("region", { name: "Earlier versions" })).toBeNull();
    expect(trigger).toHaveFocus();
  });

  it("keeps earlier text behind the content warning", async () => {
    const user = userEvent.setup();
    mockHistory.mockResolvedValue([{ text: "Earlier text", replaced_at: 1797680400 }]);

    render(
      <Harness posts={[
        makePost({ edited_at: 1797680500, content_warning: "Spoilers" }),
      ]} />,
    );

    await user.click(screen.getByRole("button", { name: "Edited" }));
    expect(mockHistory).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Show post" }));
    expect(await screen.findByText("Earlier text")).toBeInTheDocument();
  });

  it("allows a failed history request to be retried", async () => {
    const user = userEvent.setup();
    mockHistory.mockRejectedValueOnce(new Error("History unavailable."));
    mockHistory.mockResolvedValueOnce([]);

    render(<Harness posts={[makePost({ edited_at: 1797680500 })]} />);
    await user.click(screen.getByRole("button", { name: "Edited" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("History unavailable.");
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("No earlier versions available.")).toBeInTheDocument();
  });

  it("does not offer history for an unedited post", () => {
    render(<Harness />);
    expect(screen.queryByRole("button", { name: "Edited" })).toBeNull();
    expect(mockHistory).not.toHaveBeenCalled();
  });
});

describe("Unavailable quotes", () => {
  it("shows a quiet, unlinked message in place of a missing quote", () => {
    render(
      <QuotedPostPreview quotedPost={null} unavailable />,
    );

    expect(screen.getByRole("note")).toHaveTextContent("This post isn't available");
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("does not show stale quoted text when unavailable is true", () => {
    render(
      <QuotedPostPreview
        quotedPost={{ id: 88, username: "other", text: "Stale quote" }}
        unavailable
      />,
    );

    expect(screen.getByText("This post isn't available")).toBeInTheDocument();
    expect(screen.queryByText(/Stale quote/)).toBeNull();
  });

  it("renders nothing when there was no quote", () => {
    const { container } = render(<QuotedPostPreview quotedPost={null} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("replaces an existing quote immediately after its original is deleted", async () => {
    const user = userEvent.setup();
    mockDelete.mockResolvedValue(undefined);

    render(
      <Harness posts={[
        makePost(),
        makePost({
          id: 42,
          is_me: false,
          text: "A different post",
          quoted_post: { id: 41, username: "radio", text: "Original" },
        }),
      ]} />,
    );

    await user.click(screen.getByRole("button", { name: "Delete" }));
    await user.click(screen.getByRole("button", { name: "Delete post" }));

    expect(await screen.findByText("This post isn't available")).toBeInTheDocument();
    expect(screen.getByText("A different post")).toBeInTheDocument();
    expect(screen.queryByText(/Quoting @radio/)).toBeNull();
  });
});

function DraftHarness({ onPublish }: { onPublish: (id: number) => void }) {
  const { controls, status } = usePostChanges();
  return (
    <>
      {status}
      <DraftList
        token="signed-in"
        drafts={[makePost({ is_me: undefined })]}
        changes={controls}
        onPublish={onPublish}
      />
    </>
  );
}

describe("Drafts", () => {
  it("edits without publishing and keeps Publish available afterwards", async () => {
    const user = userEvent.setup();
    const publish = jest.fn();
    mockEdit.mockResolvedValue({ post_id: 41, text: "Draft revision", edited_at: null });

    render(<DraftHarness onPublish={publish} />);
    expect(screen.getByRole("button", { name: "Publish" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Edit" }));
    const field = screen.getByRole("textbox", { name: "Edit draft" });
    await user.clear(field);
    await user.type(field, "Draft revision");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByText("Draft revision")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edited" })).toBeNull();
    expect(publish).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Publish" }));
    expect(publish).toHaveBeenCalledWith(41);
  });

  it("removes a draft only after confirmation", async () => {
    const user = userEvent.setup();
    mockDelete.mockResolvedValue(undefined);

    render(<DraftHarness onPublish={jest.fn()} />);
    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(mockDelete).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Delete draft" }));
    expect(await screen.findByText("No drafts yet.")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Draft deleted.");
  });
});
