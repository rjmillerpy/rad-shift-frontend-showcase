/** @jest-environment jsdom */

import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import EngagementBar from "@/app/amble/ui/EngagementBar";
import type { AmblePost } from "@/app/amble/data/schema";
import { API_TIMEOUT_MS } from "@/app/amble/data/constants";
import api from "@/lib/api";

jest.mock("@/lib/api");

const mockedPost = api.post as jest.MockedFunction<typeof api.post>;
const config = { timeout: API_TIMEOUT_MS, seenAccount: "reader" };

const makePost = (overrides: Partial<AmblePost> = {}): AmblePost => ({
  id: 42,
  author: "jrome",
  text: "hello",
  unix_timestamp: 1_700_000_100,
  likes: 5,
  reposts: 2,
  saves: 1,
  liked_by_me: false,
  reposted_by_me: false,
  saved_by_me: false,
  ...overrides,
});

type Deferred = {
  resolve: (data: unknown) => void;
  reject: (error: unknown) => void;
};

function deferNextRequest(): Deferred {
  let resolve!: (value: unknown) => void;
  let reject!: (error: unknown) => void;

  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });

  mockedPost.mockReturnValueOnce(promise as ReturnType<typeof api.post>);

  return { resolve: (data) => resolve({ data }), reject };
}

const button = (kind: string) => screen.getByTestId(`amble-engagement-${kind}`);

const settle = (fn: () => void) => act(async () => {
  fn();
});

const KINDS = [
  ["like", "likes", "liked", 5],
  ["repost", "reposts", "re-posted", 2],
  ["save", "saves", "saved", 1],
] as const;

function expectAction(kind: string, count: number, active: boolean) {
  const control = button(kind);

  expect(control).toHaveAccessibleName(
    kind.charAt(0).toUpperCase() + kind.slice(1),
  );

  expect(control).toHaveTextContent(new RegExp(`^${count}$`));
  expect(control).toHaveAttribute("aria-pressed", String(active));
}

function expectPending(pending: boolean) {
  expect(screen.getByTestId("amble-engagement-bar"))
    .toHaveAttribute("aria-busy", String(pending));

  for (const [kind] of KINDS) {
    if (pending) expect(button(kind)).toBeDisabled();
    else expect(button(kind)).toBeEnabled();
  }
}

describe("EngagementBar", () => {
  beforeEach(() => {
    mockedPost.mockReset();
    localStorage.clear();
    localStorage.setItem("token", "reader");
  });

  afterEach(() => {
    localStorage.clear();
  });

  it("shows the post's counts with nothing active for an untouched post", () => {
    render(<EngagementBar post={makePost()} />);

    expectAction("like", 5, false);
    expectAction("repost", 2, false);
    expectAction("save", 1, false);
    expectPending(false);
  });

  it("starts like and repost active from the post's by-me flags", () => {
    render(
      <EngagementBar post={makePost({
        liked_by_me: true,
        reposted_by_me: true,
      })} />,
    );

    expectAction("like", 5, true);
    expectAction("repost", 2, true);
    expectAction("save", 1, false);
  });

  it("starts save active when the post carries saved_by_me", () => {
    render(<EngagementBar post={makePost({ saved_by_me: true })} />);

    expectAction("like", 5, false);
    expectAction("repost", 2, false);
    expectAction("save", 1, true);
  });

  it("does not guess a missing save status or offer an unsafe toggle", () => {
    const post = makePost();
    delete post.saved_by_me;

    render(<EngagementBar post={post} />);

    expect(screen.queryByTestId("amble-engagement-save")).toBeNull();
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
    expect(screen.getByText(/Save status unavailable/)).toBeInTheDocument();

    const original = screen.getByRole("link", {
      name: "Save on the original post",
    });

    expect(original).toHaveAttribute("href", "/post/42");
    expect(original).toHaveAttribute("target", "_blank");
    expect(original).toHaveAttribute("rel", "noopener noreferrer");
    expect(mockedPost).not.toHaveBeenCalled();
  });

  it.each(KINDS)(
    "%s: posts to the endpoint, disables while pending, then shows the server's answer",
    async (kind, countField, onAction, initialCount) => {
      render(<EngagementBar post={makePost()} />);

      const request = deferNextRequest();

      fireEvent.click(button(kind));

      expect(mockedPost).toHaveBeenCalledTimes(1);
      expect(mockedPost).toHaveBeenCalledWith(
        `/posts/${kind}/42`,
        undefined,
        config,
      );

      expectPending(true);
      expectAction(kind, initialCount + 1, true);

      await settle(() => request.resolve({ [countField]: 99, action: onAction }));

      expectAction(kind, 99, true);
      expectPending(false);
    },
  );

  it.each(KINDS)("%s: toggles back off when the server says so", async (kind, countField) => {
    render(
      <EngagementBar post={makePost({
        liked_by_me: true,
        reposted_by_me: true,
        saved_by_me: true,
      })} />,
    );

    const request = deferNextRequest();

    fireEvent.click(button(kind));

    expectPending(true);
    expect(button(kind)).toHaveAttribute("aria-pressed", "false");

    await settle(() => request.resolve({ [countField]: 0, action: "removed" }));

    expectAction(kind, 0, false);
    expectPending(false);
  });

  it.each(KINDS)("%s: a failed request keeps the last confirmed state", async (kind, countField, onAction) => {
    render(<EngagementBar post={makePost()} />);

    const confirmed = deferNextRequest();

    fireEvent.click(button(kind));

    await settle(() => confirmed.resolve({ [countField]: 8, action: onAction }));

    expectAction(kind, 8, true);

    const failing = deferNextRequest();

    fireEvent.click(button(kind));

    expectPending(true);
    expectAction(kind, 7, false);

    await settle(() => failing.reject(new Error("offline")));

    expectAction(kind, 8, true);
    expectPending(false);

    expect(screen.getByRole("alert")).toHaveTextContent(
      `Couldn't update your ${kind}. Please try again.`,
    );

    expect(screen.getByRole("alert")).not.toHaveTextContent("offline");

    const retry = deferNextRequest();

    fireEvent.click(button(kind));

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expectPending(true);

    await settle(() => retry.resolve({ [countField]: 7, action: "removed" }));

    expectAction(kind, 7, false);
    expectPending(false);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("only touches the engagement kind that was clicked", async () => {
    render(<EngagementBar post={makePost()} />);

    const request = deferNextRequest();

    fireEvent.click(button("repost"));

    await settle(() => request.resolve({ reposts: 3, action: "re-posted" }));

    expectAction("like", 5, false);
    expectAction("repost", 3, true);
    expectAction("save", 1, false);
  });

  it("ignores other clicks while a request is in flight", async () => {
    render(<EngagementBar post={makePost()} />);

    const request = deferNextRequest();

    fireEvent.click(button("like"));

    expectPending(true);

    fireEvent.click(button("repost"));
    fireEvent.click(button("save"));

    expect(mockedPost).toHaveBeenCalledTimes(1);
    expectAction("repost", 2, false);
    expectAction("save", 1, false);

    await settle(() => request.resolve({ likes: 6, action: "liked" }));

    const next = deferNextRequest();

    fireEvent.click(button("save"));

    expect(mockedPost).toHaveBeenLastCalledWith(
      "/posts/save/42",
      undefined,
      config,
    );

    await settle(() => next.resolve({ saves: 2, action: "saved" }));

    expectAction("save", 2, true);
    expectPending(false);
  });

  it("resets to the new post's values when the post prop changes", async () => {
    const { rerender } = render(<EngagementBar post={makePost()} />);

    for (const [kind, countField, onAction] of KINDS) {
      const request = deferNextRequest();

      fireEvent.click(button(kind));

      await settle(() => request.resolve({ [countField]: 50, action: onAction }));
    }

    for (const [kind] of KINDS) {
      expectAction(kind, 50, true);
    }

    rerender(
      <EngagementBar post={makePost({
        id: 43,
        likes: 0,
        reposts: 7,
        saves: 9,
        reposted_by_me: true,
      })} />,
    );

    expectAction("like", 0, false);
    expectAction("repost", 7, true);
    expectAction("save", 9, false);

    const request = deferNextRequest();

    fireEvent.click(button("like"));

    expect(mockedPost).toHaveBeenLastCalledWith(
      "/posts/like/43",
      undefined,
      config,
    );

    await settle(() => request.resolve({ likes: 1, action: "liked" }));

    expectAction("like", 1, true);
  });

  it("does not apply a late response from the previous post to the new post", async () => {
    const { rerender } = render(<EngagementBar post={makePost()} />);
    const stale = deferNextRequest();

    fireEvent.click(button("like"));

    expectPending(true);

    rerender(<EngagementBar post={makePost({ id: 43, likes: 0 })} />);

    await settle(() => stale.resolve({ likes: 6, action: "liked" }));

    expectAction("like", 0, false);
    expectPending(false);
  });

  it("does not let a previous post's failure clear the new post's pending request or show an error", async () => {
    const { rerender } = render(<EngagementBar post={makePost()} />);
    const stale = deferNextRequest();

    fireEvent.click(button("like"));

    rerender(<EngagementBar post={makePost({ id: 43, likes: 0 })} />);

    const current = deferNextRequest();

    fireEvent.click(button("like"));

    expect(mockedPost).toHaveBeenLastCalledWith(
      "/posts/like/43",
      undefined,
      config,
    );

    await settle(() => stale.reject(new Error("offline")));

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expectAction("like", 1, true);
    expectPending(true);

    await settle(() => current.resolve({ likes: 1, action: "liked" }));

    expectAction("like", 1, true);
    expectPending(false);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("keeps reporting accessible during a pending reaction", async () => {
    render(<EngagementBar post={makePost()} />);

    const request = deferNextRequest();

    fireEvent.click(button("like"));

    expectPending(true);

    fireEvent.click(screen.getByRole("button", { name: "More" }));

    const report = screen.getByRole("button", { name: "Report" });

    expect(report).toBeEnabled();
    expect(report).toHaveAttribute("data-testid", "amble-engagement-report");

    fireEvent.click(report);

    expect(screen.getByRole("dialog", { name: "Report post" }))
      .toBeInTheDocument();

    await settle(() => request.resolve({ likes: 6, action: "liked" }));

    expect(screen.getByRole("dialog", { name: "Report post" }))
      .toBeInTheDocument();
  });
});
