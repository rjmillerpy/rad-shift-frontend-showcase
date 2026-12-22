import React from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import "@testing-library/jest-dom";
import DialogueFrame from "../ui/DialogueFrame";
import Panel from "../ui/Panel";
import {
  INTERACT_EVENT,
  DIALOGUE_CLOSE_EVENT,
  DIALOGUE_OPEN_EVENT,
} from "../data/constants";
import { resolveInteraction } from "../systems/handlers";
import type { InteractionResult } from "../systems/handlers";
import type { AmblePost, EntityAnchor } from "../data/schema";
import { clearSignIn, storeSignIn } from "@/lib/session";

jest.mock("../systems/handlers", () => ({
  resolveInteraction: jest.fn(),
}));

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
}));

jest.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ token: "reader" }),
}));

jest.mock("@/hooks/useSeen", () => ({
  useSeen: () => ({ current: null }),
}));

jest.mock("@/components/VideoPlayer", () => ({
  __esModule: true,
  default: ({ src }: { src: string }) => (
    <video data-testid="reader-video" src={src} />
  ),
}));

jest.mock("@/components/AudioPlayer", () => ({
  __esModule: true,
  default: ({ src }: { src: string }) => (
    <audio data-testid="reader-audio" src={src} />
  ),
}));

jest.mock("@/lib/utils", () => ({
  ...jest.requireActual("@/lib/utils"),
  proxyIfNeeded: (url: string) => url,
}));

const resolve = jest.mocked(resolveInteraction);

const anchor: EntityAnchor = {
  id: "welcome-sign",
  type: "sign",
  position: { tileX: 1, tileY: 2 },
};

function post(id: number, values: Partial<AmblePost> = {}): AmblePost {
  return {
    id,
    author: "jane.doe",
    text: `Post ${id}`,
    unix_timestamp: 1_700_000_000,
    likes: 3,
    reposts: 2,
    saves: 1,
    liked_by_me: false,
    reposted_by_me: false,
    saved_by_me: true,
    ...values,
  };
}

function page(
  posts: AmblePost[],
  nextCursor: string | null = null,
): InteractionResult {
  return { kind: "posts", posts, nextCursor };
}

function interact(entity = anchor) {
  act(() => {
    window.dispatchEvent(new CustomEvent(INTERACT_EVENT, {
      detail: { entity },
    }));
  });
}

function deferred<T>() {
  let resolvePromise!: (value: T) => void;

  const promise = new Promise<T>((resolveValue) => {
    resolvePromise = resolveValue;
  });

  return { promise, resolve: resolvePromise };
}

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("token", "reader");
  jest.clearAllMocks();
});

afterEach(() => {
  localStorage.clear();
});

test("offers quick and expanded reading without resetting the current post", async () => {
  resolve.mockResolvedValue(page([post(1), post(2)]));

  render(<DialogueFrame />);
  interact();

  expect(await screen.findByText("Post 1")).toBeInTheDocument();

  const dialog = screen.getByRole("dialog", { name: "Amble dialogue" });

  expect(dialog).toHaveAttribute("aria-modal", "true");
  expect(screen.getByRole("region", { name: "Reading area" })).toHaveFocus();

  expect(screen.getByRole("link", { name: "@jane.doe" }))
    .toHaveAttribute("href", "/profile/jane.doe");

  fireEvent.click(screen.getByRole("button", { name: "Expand" }));

  expect(screen.getByRole("link", { name: /Open original post/ }))
    .toHaveAttribute("href", "/post/1");

  expect(screen.getByRole("link", { name: /View conversation/ }))
    .toHaveAttribute("target", "_blank");

  expect(screen.getByRole("button", { name: "Collapse" }))
    .toHaveAttribute("aria-expanded", "true");

  expect(resolve).toHaveBeenCalledTimes(1);
  expect(screen.getByText("Post 1")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Next" }));

  expect(await screen.findByText("Post 2")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Next" })).toBeNull();
});

test("keeps words, media and context covered until the reader chooses", async () => {
  resolve.mockResolvedValue(page([
    post(1, {
      text: "Covered words",
      content_warning: "Flashing lights",
      ai_label: "author",
      automated: true,
      image_url: "/example.jpg",
      video_url: "/example.mp4",
      audio_url: "/example.mp3",
      document_urls: ["/example.pdf"],
      community_note: {
        id: 10,
        text: "Important context",
        source_url: null,
      },
    }),
    post(2, {
      content_warning: "Flashing lights",
      text: "Second covered post",
    }),
  ]));

  render(<DialogueFrame />);
  interact();

  expect(await screen.findByText(/Flashing lights/)).toBeInTheDocument();
  expect(screen.getByText("Automated")).toBeInTheDocument();

  expect(screen.queryByText("Covered words")).toBeNull();
  expect(screen.queryByText("Important context")).toBeNull();
  expect(screen.queryByTestId("reader-video")).toBeNull();
  expect(screen.queryByTestId("reader-audio")).toBeNull();
  expect(screen.queryByAltText("Post image")).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "More" }));

  expect(screen.getByRole("button", { name: "Report" }))
    .toBeInTheDocument();

  fireEvent.keyDown(screen.getByRole("button", { name: "Report" }), {
    key: "Escape",
  });

  expect(screen.getByTestId("amble-dialogue-frame")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Show post" }));

  expect(screen.getByText("Covered words")).toBeInTheDocument();
  expect(screen.getByText("Important context")).toBeInTheDocument();
  expect(screen.getByAltText("Post image")).toBeInTheDocument();
  expect(screen.getByTestId("reader-video")).toBeInTheDocument();
  expect(screen.getByTestId("reader-audio")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Expand" }));

  expect(screen.getByText("Covered words")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Next" }));

  expect(await screen.findByRole("button", { name: "Show post" }))
    .toBeInTheDocument();

  expect(screen.queryByText("Second covered post")).toBeNull();
});

test("consumes the unread page tail across close and reopen before fetching", async () => {
  resolve
    .mockResolvedValueOnce(page([post(1), post(2), post(3)], "cursor-2"))
    .mockResolvedValueOnce(page([post(4)]));

  render(<DialogueFrame />);
  interact();

  await screen.findByText("Post 1");

  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  interact();

  expect(await screen.findByText("Post 2")).toBeInTheDocument();
  expect(resolve).toHaveBeenCalledTimes(1);

  fireEvent.click(screen.getByRole("button", { name: "Next" }));

  expect(await screen.findByText("Post 3")).toBeInTheDocument();

  fireEvent.keyDown(screen.getByRole("region", { name: "Reading area" }), {
    key: " ",
  });

  expect(await screen.findByText("Post 4")).toBeInTheDocument();
  expect(resolve).toHaveBeenLastCalledWith(anchor, "cursor-2");
  expect(resolve).toHaveBeenCalledTimes(2);
});

test("retries the failed cursor without rewinding the encounter", async () => {
  resolve
    .mockResolvedValueOnce(page([post(1)], "cursor-2"))
    .mockResolvedValueOnce({ kind: "error" })
    .mockResolvedValueOnce(page([post(2)]));

  render(<DialogueFrame />);
  interact();

  await screen.findByText("Post 1");

  fireEvent.click(screen.getByRole("button", { name: "Next" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Lost the signal");
  expect(screen.queryByTestId("amble-dialogue-empty")).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Retry" }));

  expect(await screen.findByText("Post 2")).toBeInTheDocument();
  expect(resolve.mock.calls[1][1]).toBe("cursor-2");
  expect(resolve.mock.calls[2][1]).toBe("cursor-2");
});

test("a late result for the same entity cannot replace a newer request", async () => {
  const first = deferred<InteractionResult>();
  const second = deferred<InteractionResult>();

  resolve
    .mockReturnValueOnce(first.promise)
    .mockReturnValueOnce(second.promise);

  render(<DialogueFrame />);

  interact();
  interact();

  await act(async () => {
    second.resolve(page([post(2)]));
    await second.promise;
  });

  await act(async () => {
    first.resolve(page([post(1)]));
    await first.promise;
  });

  expect(screen.getByText("Post 2")).toBeInTheDocument();
  expect(screen.queryByText("Post 1")).toBeNull();
});

test("button keys do not dismiss or advance the reader", async () => {
  resolve.mockResolvedValue(page([post(1), post(2)]));

  render(<DialogueFrame />);
  interact();

  await screen.findByText("Post 1");

  const like = screen.getByRole("button", { name: "Like" });
  like.focus();

  fireEvent.keyDown(like, { key: "Enter" });
  fireEvent.keyDown(like, { key: " " });

  expect(screen.getByText("Post 1")).toBeInTheDocument();
  expect(screen.queryByText("Post 2")).toBeNull();

  fireEvent.keyDown(like, { key: "Escape" });

  expect(screen.queryByRole("dialog")).toBeNull();
});

test("reports open inside the reader and Escape returns to the reader", async () => {
  resolve.mockResolvedValue(page([post(1)]));

  render(<DialogueFrame />);
  interact();

  await screen.findByText("Post 1");

  fireEvent.click(screen.getByRole("button", { name: "More" }));
  fireEvent.click(screen.getByRole("button", { name: "Report" }));

  const report = screen.getByRole("dialog", { name: "Report post" });
  const reason = within(report).getByRole("textbox");

  expect(reason).toHaveFocus();

  fireEvent.keyDown(reason, { key: "Escape" });

  expect(screen.queryByRole("dialog", { name: "Report post" })).toBeNull();
  expect(screen.getByRole("dialog", { name: "Amble dialogue" }))
    .toBeInTheDocument();
});

test("opening pauses the game and closing restores focus to the opener", async () => {
  resolve.mockResolvedValue(page([post(1)]));

  const opened = jest.fn();
  const closed = jest.fn();

  window.addEventListener(DIALOGUE_OPEN_EVENT, opened);
  window.addEventListener(DIALOGUE_CLOSE_EVENT, closed);

  try {
    render(
      <>
        <button type="button">Open encounter</button>
        <DialogueFrame />
      </>,
    );

    const opener = screen.getByRole("button", { name: "Open encounter" });
    opener.focus();

    interact();
    await screen.findByText("Post 1");

    expect(opened).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    expect(closed).toHaveBeenCalledTimes(1);
    expect(opener).toHaveFocus();
  } finally {
    window.removeEventListener(DIALOGUE_OPEN_EVENT, opened);
    window.removeEventListener(DIALOGUE_CLOSE_EVENT, closed);
  }
});

test("an account change discards the visible post and unread page tail", async () => {
  resolve
    .mockResolvedValueOnce(page([post(1), post(2)]))
    .mockResolvedValueOnce(page([post(3)]));

  render(<DialogueFrame />);
  interact();

  await screen.findByText("Post 1");

  act(() => storeSignIn("another-reader", true));

  expect(screen.queryByText("Post 1")).toBeNull();

  interact();

  expect(await screen.findByText("Post 3")).toBeInTheDocument();
  expect(screen.queryByText("Post 2")).toBeNull();

  act(() => clearSignIn());

  expect(screen.queryByTestId("amble-dialogue-frame")).toBeNull();
});

test("a locked panel traps focus and does not dismiss on Escape", async () => {
  const close = jest.fn();

  render(
    <Panel title="Saving" locked onClose={close}>
      <button type="button" data-initial-focus>First</button>
      <button type="button">Last</button>
    </Panel>,
  );

  const first = screen.getByRole("button", { name: "First" });
  const last = screen.getByRole("button", { name: "Last" });

  expect(first).toHaveFocus();

  fireEvent.keyDown(first, { key: "Tab", shiftKey: true });
  expect(last).toHaveFocus();

  fireEvent.keyDown(last, { key: "Tab" });
  expect(first).toHaveFocus();

  fireEvent.keyDown(first, { key: "Escape" });

  await waitFor(() => expect(close).not.toHaveBeenCalled());
});
