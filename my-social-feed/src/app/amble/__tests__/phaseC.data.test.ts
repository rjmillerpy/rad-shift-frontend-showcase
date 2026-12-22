import api from "@/lib/api";
import { clearSignIn, storeSignIn } from "@/lib/session";
import {
  readerAccount,
  readerFeed,
  resetReaderFeed,
  subscribeToReader,
  toAmblePost,
  toFeedPost,
} from "../systems/feedSlots";
import { fetchEntityContent } from "../services/content";
import { AmblePostSchema } from "../data/schema";
import type { Post } from "@/types/post";

jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
  },
}));

const get = jest.mocked(api.get);

function token(account: string, version: number): string {
  return `header.${btoa(JSON.stringify({ sub: account, version }))}.signature`;
}

function post(id: number): Post {
  return {
    id,
    username: `reader-${id}`,
    text: `Post ${id}`,
    unix_timestamp: 1_700_000_000,
    likes: 5,
    reposts: 4,
    saves: 3,
    laughs: 2,
    shares: 1,
    saved_by_me: true,
    automated: true,
    image_url: "/image.jpg",
    video_url: "/video.mp4",
    audio_url: "/audio.mp3",
    content_warning: "Sensitive content",
    ai_label: "moderator",
    community_note: {
      id: 3,
      text: "Community context",
      source_url: null,
    },
  };
}

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("token", token("alice", 1));
  resetReaderFeed();
  get.mockReset();
});

afterEach(() => {
  resetReaderFeed();
  localStorage.clear();
});

test("preserves safety, engagement, automated and supported media fields", () => {
  const source = post(1);
  const result = toFeedPost(toAmblePost(source));

  expect(result).toMatchObject(source);
});

test("the endpoint schema preserves optional saved state and media", () => {
  const parsed = AmblePostSchema.parse({
    ...post(1),
    author: "reader-1",
  });

  expect(parsed.saved_by_me).toBe(true);
  expect(parsed.automated).toBe(true);
  expect(parsed.image_url).toBe("/image.jpg");
  expect(parsed.community_note?.text).toBe("Community context");
});

test("a renewed token retains the account and the visit snapshot", async () => {
  get.mockResolvedValueOnce({ data: { posts: [post(1), post(2)] } });

  expect(readerAccount()).toBe("alice");
  expect(await readerFeed(2)).toHaveLength(2);

  storeSignIn(token("alice", 2), true);

  expect(await readerFeed(1)).toHaveLength(1);
  expect(get).toHaveBeenCalledTimes(1);
});

test("larger requests, account changes and new visits fetch fresh data", async () => {
  get
    .mockResolvedValueOnce({ data: { posts: [post(1)] } })
    .mockResolvedValueOnce({ data: { posts: [post(1), post(2)] } })
    .mockResolvedValueOnce({ data: { posts: [post(3)] } })
    .mockResolvedValueOnce({ data: { posts: [post(4)] } });

  await readerFeed(1);
  expect(await readerFeed(2)).toHaveLength(2);

  storeSignIn(token("bob", 1), true);

  expect((await readerFeed(1))[0].id).toBe(3);

  resetReaderFeed();

  expect((await readerFeed(1))[0].id).toBe(4);
  expect(get).toHaveBeenCalledTimes(4);
});

test("an outstanding feed request cannot resolve into another account", async () => {
  let release!: (response: { data: { posts: Post[] } }) => void;

  get.mockReturnValueOnce(
    new Promise((resolve) => {
      release = resolve;
    }),
  );

  const pending = readerFeed(1);

  storeSignIn(token("bob", 1), true);
  release({ data: { posts: [post(1)] } });

  await expect(pending).rejects.toThrow();
});

test("sign-out invalidates subscriptions and prevents anonymous feed reads", async () => {
  const changed = jest.fn();
  const unsubscribe = subscribeToReader(changed);

  try {
    storeSignIn(token("alice", 2), true);
    expect(changed).not.toHaveBeenCalled();

    clearSignIn();

    expect(changed).toHaveBeenCalledTimes(1);
    await expect(readerFeed(2)).rejects.toThrow(/Sign in/);
    expect(get).not.toHaveBeenCalled();
  } finally {
    unsubscribe();
  }
});

test("failed feed requests are evicted and retried explicitly", async () => {
  get
    .mockRejectedValueOnce(new Error("Offline"))
    .mockResolvedValueOnce({ data: { posts: [post(1)] } });

  await expect(readerFeed(1)).rejects.toThrow("Offline");

  expect((await readerFeed(1))[0].id).toBe(1);
  expect(get).toHaveBeenCalledTimes(2);
});

test("a cursorless read, which advances the saved position, is not retried", async () => {
  get.mockRejectedValue(new Error("offline"));

  await expect(fetchEntityContent("town/sign", null)).rejects.toThrow("Network error");

  expect(get).toHaveBeenCalledTimes(1);

  expect(get).toHaveBeenCalledWith(
    "/amble/content/town%2Fsign",
    expect.objectContaining({
      seenAccount: "alice",
      timeout: expect.any(Number),
    }),
  );
});

test("a non-advancing cursor is an error", async () => {
  get.mockResolvedValueOnce({
    data: {
      entity_id: "sign",
      posts: [{ ...post(1), author: "reader-1" }],
      next_cursor: "same",
      empty: false,
    },
  });

  await expect(fetchEntityContent("sign", "same"))
    .rejects.toThrow(/did not advance/);
});

test("malformed safety data cannot silently become an uncovered post", async () => {
  get.mockResolvedValueOnce({
    data: {
      entity_id: "sign",
      posts: [{
        ...post(1),
        author: "reader-1",
        content_warning: { invalid: true },
      }],
      next_cursor: null,
      empty: false,
    },
  });

  await expect(fetchEntityContent("sign", null)).rejects.toThrow();
});
