import React from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import "@testing-library/jest-dom";
import {
  moreAction,
  pickPlainSave,
  saveKey,
} from "../../../../test-utils/postToolbar";
import EngagementBar, { EngagementProvider } from "../ui/EngagementBar";
import type { AmblePost } from "../data/schema";
import {
  reportPost,
  toggleLike,
  toggleRepost,
  toggleSave,
} from "../services/engagement";

jest.mock("../services/engagement", () => ({
  toggleLike: jest.fn(),
  toggleRepost: jest.fn(),
  toggleSave: jest.fn(),
  reportPost: jest.fn(),
}));

const post: AmblePost = {
  id: 27,
  author: "reader",
  text: "Today in town",
  unix_timestamp: 1_700_000_000,
  likes: 3,
  reposts: 2,
  saves: 4,
  liked_by_me: false,
  reposted_by_me: false,
  saved_by_me: true,
};

beforeEach(() => {
  localStorage.setItem("token", "reader");
  jest.clearAllMocks();
});

afterEach(() => {
  localStorage.clear();
});

test("preserves saved state and all three established action hooks", () => {
  render(<EngagementBar post={post} />);

  expect(screen.getByTestId("amble-engagement-save"))
    .toHaveAttribute("data-selected", "true");

  expect(saveKey()).toHaveAccessibleName("saved");
  expect(saveKey()).toHaveTextContent("4");

  // Like and repost moved under "more".
  expect(moreAction("Like")).toHaveAttribute("data-testid", "amble-engagement-like");
  expect(screen.getByTestId("amble-engagement-like"))
    .toHaveAttribute("aria-pressed", "false");

  expect(screen.getByTestId("amble-engagement-repost"))
    .toHaveTextContent("2");
});

test("optimistically likes, blocks duplicate mutations and reconciles counts", async () => {
  let finish!: (result: { likes: number; liked_by_me: boolean }) => void;

  jest.mocked(toggleLike).mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );

  render(<EngagementBar post={post} />);

  fireEvent.click(moreAction("Like"));

  // Picking closes "more"; reopen it to look at the pending keys.
  const like = moreAction("Like");

  expect(like).toHaveTextContent("4");
  expect(like).toHaveAttribute("aria-pressed", "true");
  expect(like).toBeDisabled();

  expect(moreAction("Repost")).toBeDisabled();
  expect(saveKey()).toBeDisabled();

  fireEvent.click(like);
  expect(toggleLike).toHaveBeenCalledTimes(1);

  await act(async () => {
    finish({ likes: 9, liked_by_me: true });
  });

  expect(moreAction("Like")).toHaveTextContent("9");
  expect(moreAction("Like")).toBeEnabled();
});

test.each([
  ["Like", "3", "false"],
  ["Repost", "2", "false"],
  ["Save", "4", "true"],
])("rolls back a failed %s and reports the failure", async (name, count, pressed) => {
  jest.mocked(toggleLike).mockRejectedValue(new Error("Network"));
  jest.mocked(toggleRepost).mockRejectedValue(new Error("Network"));
  jest.mocked(toggleSave).mockRejectedValue(new Error("Network"));

  render(<EngagementBar post={post} />);

  const find = () => name === "Save" ? saveKey() : moreAction(name);

  fireEvent.click(find());
  if (name === "Save") pickPlainSave();

  expect(await screen.findByRole("alert"))
    .toHaveTextContent(/Couldn't update/);

  const button = find();

  expect(button).toHaveTextContent(count);
  expect(button).toBeEnabled();

  if (name === "Save") {
    expect(button).toHaveAttribute("data-selected", pressed);
    expect(button).toHaveAccessibleName(pressed === "true" ? "saved" : "save");
  } else {
    expect(button).toHaveAttribute("aria-pressed", pressed);
  }
});

test("a confirmed change survives leaving and reopening a cached post", async () => {
  jest.mocked(toggleSave).mockResolvedValueOnce({
    saves: 3,
    saved_by_me: false,
  });

  const { rerender } = render(
    <EngagementProvider>
      <EngagementBar post={post} />
    </EngagementProvider>,
  );

  fireEvent.click(saveKey());
  pickPlainSave();

  await waitFor(() => {
    expect(saveKey()).toHaveAttribute("data-selected", "false");
  });

  rerender(
    <EngagementProvider>
      <EngagementBar post={{ ...post, id: 28 }} />
    </EngagementProvider>,
  );

  expect(saveKey()).toHaveAttribute("data-selected", "true");

  rerender(
    <EngagementProvider>
      <EngagementBar post={post} />
    </EngagementProvider>,
  );

  expect(saveKey()).toHaveAttribute("data-selected", "false");
});

test("unknown save state is never presented as unsaved", () => {
  render(<EngagementBar post={{ ...post, saved_by_me: undefined }} />);

  expect(screen.queryByRole("button", { name: /^saved?$/ })).toBeNull();

  expect(screen.getByRole("link", { name: "Save on the original post" }))
    .toHaveAttribute("href", "/post/27");
});

test("a failed report retains its reason and can be retried", async () => {
  jest.mocked(reportPost)
    .mockRejectedValueOnce(new Error("Offline"))
    .mockResolvedValueOnce(undefined);

  render(<EngagementBar post={post} expanded />);

  fireEvent.click(moreAction("Report"));

  const reason = screen.getByRole("textbox");

  fireEvent.change(reason, { target: { value: "Unwanted harassment" } });
  fireEvent.click(screen.getByRole("button", { name: "Submit report" }));

  expect(await screen.findByRole("alert"))
    .toHaveTextContent("Couldn't submit your report");

  expect(reason).toHaveValue("Unwanted harassment");

  fireEvent.click(screen.getByRole("button", { name: "Retry" }));

  expect(await screen.findByText(/Report submitted/)).toBeInTheDocument();
  expect(reportPost).toHaveBeenCalledTimes(2);
  expect(reportPost).toHaveBeenLastCalledWith(27, "Unwanted harassment");
});
