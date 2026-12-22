/**
 * A reveal belongs to one post and one warning (src/components/feedMode/WarningCover.tsx).
 *
 * Found in review 2026-12-21: Deck, Radio, Garden and Dungeon swap the post
 * inside the same SafePost, and the cover's "revealed" state carried over, so
 * revealing one warned post showed the next warned post uncovered.
 */
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import WarningCover from "@/components/feedMode/WarningCover";
import SafePost from "@/components/feedMode/SafePost";
import type { Post } from "@/types/post";
import { fullText } from "../../../test-utils/fullText";

jest.mock("@/components/PostActions", () => ({ __esModule: true, default: () => null }));
jest.mock("@/components/CommunityNote", () => ({ __esModule: true, default: () => null }));
jest.mock("@/components/WidgetEmbed", () => ({ __esModule: true, default: () => null }));

function post(id: number, warning: string | null): Post {
  return { id, text: `body ${id}`, content_warning: warning } as unknown as Post;
}

const interactions = { token: null } as never;

function Deck({ current }: { current: Post }) {
  return (
    <SafePost post={current} index={0} interactions={interactions}>
      <p>{current.text}</p>
    </SafePost>
  );
}

test("revealing one post doesn't reveal the next one swapped into the same place", () => {
  const { rerender } = render(<Deck current={post(1, "spoilers")} />);
  fireEvent.click(screen.getByRole("button", { name: "Show post" }));
  expect(screen.getByText("body 1")).toBeInTheDocument();

  rerender(<Deck current={post(2, "spoilers")} />);
  expect(screen.queryByText("body 2")).not.toBeInTheDocument();
  expect(screen.getByText(fullText("content warning: spoilers"))).toBeInTheDocument();
});

test("a warning added or changed while on screen covers the post again", () => {
  const { rerender } = render(
    <WarningCover post={post(1, "spoilers")}>
      <p>body 1</p>
    </WarningCover>,
  );

  fireEvent.click(screen.getByRole("button", { name: "Show post" }));
  expect(screen.getByText("body 1")).toBeInTheDocument();

  rerender(
    <WarningCover post={post(1, "graphic violence")}>
      <p>body 1</p>
    </WarningCover>,
  );

  expect(screen.queryByText("body 1")).not.toBeInTheDocument();
  expect(screen.getByText(fullText("content warning: graphic violence"))).toBeInTheDocument();
});

test("a post with no warning shows straight away", () => {
  render(<Deck current={post(3, null)} />);
  expect(screen.getByText("body 3")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Show post" })).not.toBeInTheDocument();
});
