import React from "react";
import { render, screen, fireEvent, act, waitFor } from "@testing-library/react";
import api from "@/lib/api";
import ReplyComposer from "@/app/post/[id]/ReplyComposer";
import type { Post } from "@/types/post";

jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));
const mockedApi = api as jest.Mocked<typeof api>;

const makePost = (overrides: Partial<Post> = {}): Post => ({
  id: 42, text: "Detailed post content", username: "alice",
  likes: 0, laughs: 0, reposts: 0, shares: 0, saves: 0, unix_timestamp: 1700000000,
  ...overrides,
});

const setup = (post: Post = makePost()) => {
  const handlers = { onPosted: jest.fn(), onClose: jest.fn() };
  render(<ReplyComposer post={post} {...handlers} />);
  return handlers;
};

const typeAndSubmit = async (text: string) => {
  fireEvent.change(screen.getByTestId("reply-input"), { target: { value: text } });
  await act(async () => { fireEvent.click(screen.getByTestId("reply-submit")); });
};

let errorSpy: jest.SpyInstance;

beforeEach(() => {
  jest.resetAllMocks();
  errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  errorSpy.mockRestore();
});

describe("ReplyComposer", () => {
  it("names the author being replied to and starts empty", () => {
    setup(makePost({ username: "bob" }));
    expect(screen.getByTestId("reply-composer")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Reply to @bob" })).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Write a reply...")).toHaveValue("");
    expect(screen.getByRole("textbox", { name: "Reply to @bob" })).toHaveValue("");
    expect(screen.getByRole("button", { name: "Post Reply" })).toBeEnabled();
  });

  it("keeps what the user types", () => {
    setup();
    fireEvent.change(screen.getByTestId("reply-input"), { target: { value: "Nice point" } });
    expect(screen.getByTestId("reply-input")).toHaveValue("Nice point");
  });

  test.each([
    [42, "42"],
    [1007, "1007"],
  ])("posts the reply under post %i and reports it", async (id, parentId) => {
    mockedApi.post.mockResolvedValue({ data: {} });
    const { onPosted, onClose } = setup(makePost({ id }));
    await typeAndSubmit("Nice point");

    expect(mockedApi.post).toHaveBeenCalledTimes(1);
    const [url, body] = mockedApi.post.mock.calls[0];
    expect(url).toBe("/posts/add");
    expect(body).toBeInstanceOf(URLSearchParams);
    expect(Object.fromEntries(body as URLSearchParams)).toEqual({
      text: "Nice point",
      post_metadata: "{}",
      is_draft: "false",
      is_reply: "true",
      parent_post_id: parentId,
    });
    expect(onPosted).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  test.each([
    ["empty", ""],
    ["spaces only", "    "],
    ["newlines only", "\n\n"],
  ])("does nothing when the reply text is %s", async (_name, text) => {
    const { onPosted, onClose } = setup();
    await typeAndSubmit(text);
    expect(mockedApi.post).not.toHaveBeenCalled();
    expect(onPosted).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("stays open with the draft intact when posting fails", async () => {
    const failure = new Error("500");
    mockedApi.post.mockRejectedValue(failure);
    const { onPosted, onClose } = setup();
    await typeAndSubmit("Nice point");

    expect(mockedApi.post).toHaveBeenCalledTimes(1);
    expect(errorSpy).toHaveBeenCalledWith("Error posting reply:", failure);
    expect(onPosted).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByTestId("reply-input")).toHaveValue("Nice point");
  });

  it("cancels without posting", () => {
    const { onPosted, onClose } = setup();
    fireEvent.change(screen.getByTestId("reply-input"), { target: { value: "never mind" } });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onPosted).not.toHaveBeenCalled();
    expect(mockedApi.post).not.toHaveBeenCalled();
  });
});

describe("ReplyComposer reply extras", () => {
  const parent = makePost({
    id: 12,
    username: "riverbend",
    text: "We need staff every Sunday.",
  });

  function button(name: string) {
    return screen.getByRole("button", { name });
  }

  function replyInput() {
    return screen.getByRole("textbox", { name: "Reply to @riverbend" });
  }

  function writeReply() {
    fireEvent.change(replyInput(), {
      target: { value: "What about one Sunday a month?" },
    });
  }

  function addQuote() {
    fireEvent.click(button("link, quote or tag"));
    fireEvent.click(button("asking"));
    fireEvent.click(button("quote post"));

    fireEvent.change(screen.getByRole("textbox", {
      name: "or paste the exact passage",
    }), {
      target: { value: "staff every Sunday" },
    });

    fireEvent.click(button("attach"));
  }

  beforeEach(() => {
    mockedApi.post.mockResolvedValue({ data: {} });
  });

  it("submits a quote and intent through ComposerBox and resets", async () => {
    const { onPosted } = setup(parent);

    writeReply();
    addQuote();
    fireEvent.click(button("Post Reply"));

    await waitFor(() => expect(onPosted).toHaveBeenCalledTimes(1));

    const [path, data] = mockedApi.post.mock.calls[0];
    const body = data as URLSearchParams;

    expect(path).toBe("/posts/add");
    expect(body).toBeInstanceOf(URLSearchParams);
    expect(body.get("parent_post_id")).toBe("12");
    expect(body.get("is_reply")).toBe("true");
    expect(body.get("is_draft")).toBe("false");
    expect(body.get("post_metadata")).toBe("{}");
    expect(body.get("reply_intent")).toBe("asking");
    expect(body.get("source_quote")).toBe("staff every Sunday");
    expect(body.has("source_url")).toBe(false);

    expect(replyInput()).toHaveValue("");
    expect(button("link, quote or tag")).toHaveAttribute(
      "aria-expanded",
      "false",
    );

    fireEvent.click(button("link, quote or tag"));

    expect(button("asking")).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByRole("button", { name: "remove" })).toBeNull();
  });

  it("omits optional fields for a plain reply", async () => {
    const { onPosted } = setup(parent);

    writeReply();
    fireEvent.click(button("Post Reply"));

    await waitFor(() => expect(onPosted).toHaveBeenCalled());

    const body = mockedApi.post.mock.calls[0][1] as URLSearchParams;

    expect(body.get("text")).toBe("What about one Sunday a month?");

    for (const field of ["source_url", "source_quote", "reply_intent"]) {
      expect(body.has(field)).toBe(false);
    }
  });

  it("submits an attached URL without a quote", async () => {
    const { onPosted } = setup(parent);

    writeReply();
    fireEvent.click(button("link, quote or tag"));
    fireEvent.click(button("add link"));

    fireEvent.change(screen.getByRole("textbox", {
      name: "source link",
    }), {
      target: { value: "https://library.example.org/Sunday" },
    });

    fireEvent.click(button("attach"));
    fireEvent.click(button("Post Reply"));

    await waitFor(() => expect(onPosted).toHaveBeenCalled());

    const body = mockedApi.post.mock.calls[0][1] as URLSearchParams;

    expect(body.get("source_url")).toBe("https://library.example.org/Sunday");
    expect(body.has("source_quote")).toBe(false);
    expect(body.has("reply_intent")).toBe(false);
  });

  it("shows a server quote rejection and keeps the draft for retry", async () => {
    mockedApi.post.mockRejectedValueOnce({
      response: {
        status: 400,
        data: { detail: "that quote isn't in the post" },
      },
    });

    const { onPosted } = setup(parent);

    writeReply();
    addQuote();
    fireEvent.click(button("Post Reply"));

    expect(await screen.findByRole("alert"))
      .toHaveTextContent("that quote isn't in the post");

    expect(replyInput()).toHaveValue("What about one Sunday a month?");
    expect(button("asking")).toHaveAttribute("aria-pressed", "true");
    expect(button("remove")).toBeInTheDocument();
    expect(onPosted).not.toHaveBeenCalled();

    fireEvent.click(button("remove"));
    fireEvent.click(button("Post Reply"));

    await waitFor(() => expect(onPosted).toHaveBeenCalledTimes(1));

    const retry = mockedApi.post.mock.calls[1][1] as URLSearchParams;

    expect(retry.has("source_quote")).toBe(false);
    expect(retry.get("reply_intent")).toBe("asking");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("does not expose warned parent text in the quote picker", () => {
    setup({ ...parent, content_warning: "sensitive" });

    fireEvent.click(button("link, quote or tag"));
    fireEvent.click(button("quote post"));

    expect(screen.queryByRole("textbox", {
      name: "select a passage from the post",
    })).toBeNull();

    expect(screen.getByRole("textbox", {
      name: "paste a passage from the post",
    })).toBeInTheDocument();
  });

  it("preserves Cancel when extras are attached", () => {
    const { onClose, onPosted } = setup(parent);

    writeReply();
    addQuote();
    fireEvent.click(button("Cancel"));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onPosted).not.toHaveBeenCalled();
    expect(mockedApi.post).not.toHaveBeenCalled();
  });
});
