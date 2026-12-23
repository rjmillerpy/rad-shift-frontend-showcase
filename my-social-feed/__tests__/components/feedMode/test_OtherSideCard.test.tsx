import React from "react";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import OtherSideCard, { useOtherSide } from "@/components/feedMode/OtherSideCard";
import {
  otherSideAnchor,
  type CardProps,
} from "@/components/feedMode/OtherSideSlot";
import api from "@/lib/api";

jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn() },
}));

jest.mock("@/components/PostCard", () => ({
  __esModule: true,
  default: ({ post, onToggleSave }: CardProps) => (
    <article aria-label={post.username}>
      <p className="keep-case">{post.text}</p>
      <button type="button" onClick={() => onToggleSave(post.id)}>save</button>
    </article>
  ),
}));

const get = api.get as jest.Mock;
const post = api.post as jest.Mock;
const save = jest.fn();
const item = {
  id: 501,
  username: "Ren Ellis",
  text: "I’d spend the extra hours on Saturdays.",
};
const cardProps = {
  token: "reader",
  onToggleSave: save,
  openReplies: {},
  repliesByPost: {},
} as unknown as CardProps;

function Harness({ count = 20, path = "/agora", managed = false }) {
  const posts = Array.from({ length: count }, (_, i) => ({ id: i + 1 }));
  const anchor = otherSideAnchor(posts, managed, path);
  const state = useOtherSide(anchor !== null, "reader");

  return (
    <>
      {posts.map(ordinary => (
        <React.Fragment key={ordinary.id}>
          <article aria-label={`post ${ordinary.id}`} />
          {ordinary.id === anchor && state.post && (
            <OtherSideCard
              post={state.post}
              cardProps={cardProps}
              dismissed={state.dismissed}
              dismiss={state.dismiss}
            />
          )}
        </React.Fragment>
      ))}
    </>
  );
}

beforeEach(() => {
  jest.resetAllMocks();
  get.mockResolvedValue({ data: { post: item } });
  post.mockResolvedValue({ data: undefined });
});

it("waits for twenty posts, inserts once, and reuses the request on pagination", async () => {
  const { rerender } = render(<Harness count={19} />);
  expect(get).not.toHaveBeenCalled();
  rerender(<Harness count={20} />);
  await screen.findByRole("article", { name: item.username });
  rerender(<Harness count={45} />);
  const articles = screen.getAllByRole("article");
  expect(articles).toHaveLength(46);
  expect(articles[19]).toHaveAccessibleName("post 20");
  expect(articles[20]).toHaveAccessibleName(item.username);
  expect(articles[21]).toHaveAccessibleName("post 21");
  expect(get).toHaveBeenCalledTimes(1);
  expect(get).toHaveBeenCalledWith("/learning/other-side");
});

it("keeps the original casing and passes the suggested post id to actions", async () => {
  const user = userEvent.setup();
  render(<Harness />);
  expect(await screen.findByText(item.text)).toHaveClass("keep-case");
  await user.click(screen.getByRole("button", { name: "save" }));
  expect(save).toHaveBeenCalledWith(item.id);
});

it("skips ledger and self-managed modes", () => {
  const { rerender } = render(<Harness path="/ledger" />);
  expect(get).not.toHaveBeenCalled();
  rerender(<Harness path="/ledger/settings" />);
  expect(get).not.toHaveBeenCalled();
  rerender(<Harness managed />);
  expect(get).not.toHaveBeenCalled();
});

it.each(["null", "error"])("adds nothing on %s", async result => {
  if (result === "null") get.mockResolvedValueOnce({ data: { post: null } });
  else get.mockRejectedValueOnce(new Error("offline"));
  render(<Harness />);
  await act(async () => {});
  expect(screen.queryByText("from the other side")).toBeNull();
  expect(screen.getAllByRole("article")).toHaveLength(20);
});

it("opens the explanation with the keyboard and restores focus on escape", async () => {
  const user = userEvent.setup();
  render(<Harness />);
  const trigger = await screen.findByRole("button", { name: "more options" });
  trigger.focus();
  await user.keyboard("{Enter}");
  expect(trigger).toHaveAttribute("aria-expanded", "true");
  await user.tab();
  const why = screen.getByRole("button", { name: "why am i seeing this" });
  expect(why).toHaveFocus();
  get.mockResolvedValueOnce({ data: { text: "here’s why." } });
  await user.keyboard(" ");
  expect(get).toHaveBeenLastCalledWith("/learning/other-side/why");
  expect(await screen.findByText("here’s why.")).toBeInTheDocument();
  why.focus();
  await user.keyboard("{Escape}");
  expect(trigger).toHaveFocus();
  expect(trigger).toHaveAttribute("aria-expanded", "false");
});

it("dismisses only after fewer succeeds and stays dismissed on pagination", async () => {
  const user = userEvent.setup();
  const { rerender } = render(<Harness />);
  await user.click(await screen.findByRole("button", { name: "more options" }));
  const fewer = screen.getByRole("button", { name: "fewer like this" });
  post.mockRejectedValueOnce(new Error("offline"));
  await user.click(fewer);
  expect(await screen.findByRole("alert")).toBeInTheDocument();
  expect(screen.getByText(item.text)).toBeInTheDocument();
  await user.click(fewer);
  expect(post).toHaveBeenLastCalledWith("/learning/other-side/fewer");
  expect(await screen.findByText("ok, fewer of those")).toHaveFocus();
  expect(screen.queryByText(item.text)).toBeNull();
  rerender(<Harness count={40} />);
  expect(screen.queryByText(item.text)).toBeNull();
  expect(get).toHaveBeenCalledTimes(1);
});
