import React, { type ComponentProps } from "react";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom";
import ResponseBar from "@/components/ResponseBar";
import api from "@/lib/api";

let mockReadingView = false;

jest.mock("motion/react", () => ({
  ...jest.requireActual("motion/react"),
  useReducedMotion: () => true,
}));

jest.mock("@/hooks/useReadingSettings", () => ({
  useReadingSettings: () => ({ readingView: mockReadingView }),
}));

jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    delete: jest.fn(),
  },
}));

const mockApi = api as jest.Mocked<typeof api>;

function setup(overrides: Partial<ComponentProps<typeof ResponseBar>> = {}) {
  const props: ComponentProps<typeof ResponseBar> = {
    postId: 42,
    signedIn: true,
    reactions: { helpful: 3, made_me_think: 1 },
    myReaction: null,
    savedByMe: false,
    onToggleSave: jest.fn().mockResolvedValue(true),
    onReply: jest.fn(),
    onSaveForLater: jest.fn(),
    onReactionChange: jest.fn(),
    more: <button type="button">like</button>,
    ...overrides,
  };

  const { rerender } = render(<ResponseBar {...props} />);

  return {
    ...props,
    setSaved(savedByMe: boolean) {
      rerender(<ResponseBar {...props} savedByMe={savedByMe} />);
    },
  };
}

function button(name: string | RegExp) {
  return screen.getByRole("button", { name });
}

beforeEach(() => {
  jest.resetAllMocks();
  mockReadingView = false;
});

describe("reduced motion", () => {
  it.each([
    ["react", "pick a reaction"],
    ["save", "save this post"],
  ])("opens and closes %s immediately without a transform", (name, label) => {
    setup();
    const trigger = button(name);

    fireEvent.click(trigger);

    const picker = screen.getByRole("region", { name: label });
    expect(picker).toBeVisible();
    expect(picker.style.transform).toBe("");
    expect(picker.contains(document.activeElement)).toBe(true);

    fireEvent.keyDown(picker, { key: "Escape" });

    expect(picker).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });
});

describe("reaction picker", () => {
  it("offers five labelled choices and never requires a note", async () => {
    const user = userEvent.setup();
    setup();

    await user.click(button("react"));

    const group = screen.getByRole("group", { name: "pick a reaction" });
    expect(within(group).getAllByRole("radio")).toHaveLength(5);
    expect(within(group).getByRole("radio", { name: "helpful" }))
      .toHaveFocus();

    for (const label of [
      "helpful",
      "good sources",
      "fair point",
      "made me think",
      "same question",
    ]) {
      expect(within(group).getByRole("radio", { name: label })).toBeVisible();
    }

    expect(button("send reaction")).toBeDisabled();

    const note = screen.getByLabelText("note (optional)");
    expect(note).toHaveAttribute("maxlength", "140");
    expect(note).toHaveClass("keep-case");
    expect(note).toHaveAccessibleDescription(
      "name, reaction and note are visible",
    );

    await user.click(screen.getByRole("radio", { name: "fair point" }));
    expect(button("send reaction")).toBeEnabled();

    mockApi.put.mockResolvedValueOnce({
      data: { reactions: { fair_point: 1 }, mine: "fair_point" },
    });

    await user.click(button("send reaction"));

    expect(mockApi.put).toHaveBeenCalledWith(
      "/posts/react/42",
      { kind: "fair_point" },
    );

    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent("reaction sent");
    });

    expect(button(/fair point, your reaction/)).toHaveFocus();
    expect(screen.queryByText("pick a reaction")).not.toBeInTheDocument();
  });

  it("sends a case-preserving note and adopts the server summary", async () => {
    const user = userEvent.setup();
    const props = setup();

    mockApi.put.mockResolvedValueOnce({
      data: {
        reactions: { helpful: 3, good_sources: 1 },
        mine: "good_sources",
      },
    });

    await user.click(button("react"));
    await user.click(screen.getByRole("radio", { name: "good sources" }));

    await user.type(screen.getByLabelText("note (optional)"), "Read the PDF");
    await user.click(button("send reaction"));

    expect(mockApi.put).toHaveBeenCalledWith("/posts/react/42", {
      kind: "good_sources",
      note: "Read the PDF",
    });

    expect(props.onReactionChange).toHaveBeenCalledWith({
      reactions: { helpful: 3, good_sources: 1 },
      mine: "good_sources",
    });

    expect(await screen.findByRole("button", {
      name: /good sources, your reaction/,
    })).toHaveTextContent("✓");

    expect(screen.getByText("helpful 3")).toBeInTheDocument();
    expect(screen.queryByText("made me think")).not.toBeInTheDocument();
  });

  it("changes an existing reaction and removes it", async () => {
    const user = userEvent.setup();

    setup({
      myReaction: "helpful",
      reactions: { helpful: 1 },
    });

    mockApi.put.mockResolvedValueOnce({
      data: {
        reactions: { same_question: 1 },
        mine: "same_question",
      },
    });

    mockApi.delete.mockResolvedValueOnce({
      data: { reactions: {}, mine: null },
    });

    await user.click(button(/helpful, your reaction/));

    expect(
      screen.getByRole("radio", { name: "helpful" }),
    ).toBeChecked();
    expect(screen.getByRole("radio", { name: "helpful" })).toHaveFocus();

    await user.click(screen.getByRole("radio", { name: "same question" }));
    await user.click(button("send reaction"));

    expect(mockApi.put).toHaveBeenCalledWith("/posts/react/42", {
      kind: "same_question",
    });

    expect(await screen.findByRole("button", {
      name: /same question, your reaction/,
    })).toHaveFocus();

    await user.click(button(/same question, your reaction/));

    expect(screen.getByRole("radio", { name: "same question" }))
      .toHaveFocus();

    await user.click(button("remove reaction"));

    expect(mockApi.delete).toHaveBeenCalledWith("/posts/react/42");

    await waitFor(() => {
      expect(button("react")).toHaveFocus();
      expect(screen.getByRole("status")).toHaveTextContent("reaction removed");
    });

    expect(screen.queryByText("reactions")).not.toBeInTheDocument();
  });

  it("does not offer react on your own post", () => {
    setup({ isMe: true });

    expect(screen.queryByRole("button", { name: "react" }))
      .not.toBeInTheDocument();

    expect(button("reply")).toBeInTheDocument();
    expect(button("save")).toBeInTheDocument();
    expect(button("more")).toBeInTheDocument();
    expect(screen.getByText("helpful 3")).toBeInTheDocument();
  });

  it("does not open a picker or write a reaction when signed out", () => {
    setup({ signedIn: false });

    // jsdom does not implement full-page navigation.
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});

    try {
      fireEvent.click(button("react"));
      expect(screen.queryByText("pick a reaction")).not.toBeInTheDocument();
      expect(mockApi.put).not.toHaveBeenCalled();
      expect(mockApi.delete).not.toHaveBeenCalled();
    } finally {
      consoleError.mockRestore();
    }
  });

  it("returns focus on Escape and discards an unsent draft", async () => {
    const user = userEvent.setup();
    setup();

    await user.click(button("react"));
    await user.type(screen.getByLabelText("note (optional)"), "draft");
    await user.keyboard("{Escape}");

    expect(button("react")).toHaveFocus();
    expect(button("react")).toHaveAttribute("aria-expanded", "false");

    await user.click(button("react"));

    expect(screen.getByLabelText("note (optional)")).toHaveValue("");
    expect(mockApi.put).not.toHaveBeenCalled();
  });

  it("shows remaining characters only close to the limit", () => {
    setup();

    fireEvent.click(button("react"));

    const note = screen.getByLabelText("note (optional)");

    fireEvent.change(note, { target: { value: "a".repeat(119) } });
    expect(screen.queryByText(/left$/)).not.toBeInTheDocument();

    fireEvent.change(note, { target: { value: "a".repeat(120) } });
    expect(screen.getByText("20 left")).toBeInTheDocument();

    fireEvent.change(note, { target: { value: "a".repeat(145) } });
    expect(note).toHaveValue("a".repeat(140));
    expect(screen.getByText("0 left")).toBeInTheDocument();
  });

  it("keeps the picker and its draft after a failed request", async () => {
    const user = userEvent.setup();

    mockApi.put.mockRejectedValueOnce(new Error("offline"));
    setup();

    await user.click(button("react"));
    await user.click(screen.getByRole("radio", { name: "helpful" }));
    await user.type(screen.getByLabelText("note (optional)"), "Yep");

    await user.click(button("send reaction"));

    expect(await screen.findByRole("alert")).toHaveTextContent("try again");
    expect(screen.getByLabelText("note (optional)")).toHaveValue("Yep");
    expect(button("send reaction")).toBeEnabled();
    expect(screen.getByRole("status")).not.toHaveTextContent("reaction sent");
  });

  it("uses fixed kind order rather than ordering by popularity", () => {
    setup({
      reactions: { same_question: 100, helpful: 1, good_sources: 5 },
    });

    const summary = screen.getByLabelText("reactions");

    expect(summary).toHaveTextContent(/helpful.*good sources 5.*same question 100/);
    expect(summary).not.toHaveTextContent("helpful 1");
  });
});

describe("save picker", () => {
  it("uses the existing toggle for a plain save", async () => {
    const user = userEvent.setup();
    const props = setup();

    await user.click(button("save"));
    expect(props.onToggleSave).not.toHaveBeenCalled();

    await user.click(button("save just your private list"));

    expect(props.onToggleSave).toHaveBeenCalledTimes(1);
    expect(props.onToggleSave).toHaveBeenCalledWith(42);
    expect(props.onSaveForLater).not.toHaveBeenCalled();
    expect(mockApi.put).not.toHaveBeenCalled();

    await waitFor(() => {
      expect(screen.queryByText("save this post")).not.toBeInTheDocument();
    });

    // ResponseBar displays the saved state supplied by its parent.
    expect(button("save")).toHaveFocus();
    props.setSaved(true);

    expect(button("saved")).toHaveFocus();
    expect(button("saved")).toHaveAttribute("data-selected", "true");
  });

  it("saves for later without toggling or downloading a plain save", async () => {
    const user = userEvent.setup();
    const props = setup();

    mockApi.put.mockResolvedValueOnce({
      data: { saved: true, later: true, return_after: 123 },
    });

    await user.click(button("save"));
    await user.click(button(/save for later/));

    expect(mockApi.put).toHaveBeenCalledTimes(1);
    expect(mockApi.put).toHaveBeenCalledWith("/posts/save/42/later");
    expect(props.onToggleSave).not.toHaveBeenCalled();
    expect(props.onSaveForLater).toHaveBeenCalledTimes(1);
    expect(props.onSaveForLater).toHaveBeenCalledWith(42);

    await waitFor(() => {
      expect(screen.getByRole("status"))
        .toHaveTextContent("saved. it’ll come back");
    });

    expect(button("save")).toHaveFocus();
    props.setSaved(true);

    expect(button("saved")).toHaveFocus();
    expect(button("saved")).toHaveAttribute("data-selected", "true");

    await user.click(button("saved"));
    expect(button(/unsave/)).toBeVisible();
    expect(props.onToggleSave).not.toHaveBeenCalled();
  });

  it("offers unsave on a saved post", async () => {
    const user = userEvent.setup();
    const onToggleSave = jest.fn().mockResolvedValue(false);

    const props = setup({ savedByMe: true, onToggleSave });

    await user.click(button("saved"));
    expect(button(/unsave/)).toBeVisible();

    await user.click(button(/unsave/));

    expect(onToggleSave).toHaveBeenCalledTimes(1);
    expect(onToggleSave).toHaveBeenCalledWith(42);
    expect(props.onSaveForLater).not.toHaveBeenCalled();
    expect(mockApi.put).not.toHaveBeenCalled();

    await waitFor(() => {
      expect(screen.queryByText("save this post")).not.toBeInTheDocument();
    });

    expect(button("saved")).toHaveFocus();
    props.setSaved(false);

    expect(button("save")).toHaveFocus();
    expect(button("save")).toHaveAttribute("data-selected", "false");
  });

  it("does not confirm a failed save for later", async () => {
    const user = userEvent.setup();
    const props = setup();

    mockApi.put.mockRejectedValueOnce(new Error("offline"));

    await user.click(button("save"));
    await user.click(button(/save for later/));

    expect(await screen.findByRole("alert")).toHaveTextContent("try again");
    expect(mockApi.put).toHaveBeenCalledWith("/posts/save/42/later");
    expect(props.onSaveForLater).not.toHaveBeenCalled();
    expect(props.onToggleSave).not.toHaveBeenCalled();
    expect(button("save")).toHaveAttribute("data-selected", "false");
    expect(button(/save for later/)).toBeEnabled();
  });

  it("returns focus to save on Escape", async () => {
    const user = userEvent.setup();
    setup();

    await user.click(button("save"));
    await user.keyboard("{Escape}");

    expect(button("save")).toHaveFocus();
    expect(screen.queryByText("save this post")).not.toBeInTheDocument();
  });
});

describe("toolbar counts", () => {
  it("hides zero reply and save counts", () => {
    setup({ replyCount: 0, saveCount: 0 });

    expect(button("reply")).toHaveTextContent(/^reply$/);
    expect(button("save")).toHaveTextContent(/^save$/);
    expect(screen.queryByText("0")).not.toBeInTheDocument();
  });

  it("shows positive reply and save counts", () => {
    setup({ replyCount: 1, saveCount: 8 });

    expect(within(button("reply")).getByText("1")).toBeVisible();
    expect(within(button("save")).getByText("8")).toBeVisible();
  });

  it("hides counts when explicitly requested", () => {
    setup({ replyCount: 17, saveCount: 8, hideCounts: true });

    expect(button("reply")).toHaveTextContent(/^reply$/);
    expect(button("save")).toHaveTextContent(/^save$/);
    expect(screen.queryByText("helpful 3")).not.toBeInTheDocument();
  });
});

describe("reading view", () => {
  it("keeps labels and actions while hiding counts and remaining characters", () => {
    mockReadingView = true;
    setup({ replyCount: 17, saveCount: 8 });

    expect(screen.getByText("helpful")).toBeInTheDocument();
    expect(screen.getByText("made me think")).toBeInTheDocument();
    expect(screen.queryByText("helpful 3")).not.toBeInTheDocument();
    expect(screen.queryByText("17")).not.toBeInTheDocument();
    expect(screen.queryByText("8")).not.toBeInTheDocument();

    fireEvent.click(button("react"));
    fireEvent.change(screen.getByLabelText("note (optional)"), {
      target: { value: "a".repeat(139) },
    });

    expect(screen.queryByText("1 left")).not.toBeInTheDocument();
    expect(screen.getAllByRole("radio")).toHaveLength(5);
  });
});

describe("reaction notes", () => {
  it("loads notes only when requested and preserves usernames and text", async () => {
    mockApi.get.mockResolvedValueOnce({
      data: {
        reactions: [
          {
            username: "RiverBend",
            kind: "fair_point",
            note: "Ask Jo First",
            created_at: 20,
          },
          {
            username: "Other",
            kind: "helpful",
            note: null,
            created_at: 10,
          },
        ],
      },
    });

    setup({ showNotes: true });

    expect(await screen.findByText("Ask Jo First")).toHaveClass("keep-case");
    expect(screen.getByText("RiverBend")).toHaveClass("keep-case");
    expect(screen.queryByText("Other")).not.toBeInTheDocument();
    expect(mockApi.get).toHaveBeenCalledWith("/posts/42/reactions");
  });

  it("does not fetch individual notes for a feed card", () => {
    setup();
    expect(mockApi.get).not.toHaveBeenCalled();
  });

  it("refreshes notes after a mutation", async () => {
    const user = userEvent.setup();

    mockApi.get
      .mockResolvedValueOnce({ data: { reactions: [] } })
      .mockResolvedValueOnce({
        data: {
          reactions: [
            {
              username: "Me",
              kind: "helpful",
              note: "Thanks",
              created_at: 30,
            },
          ],
        },
      });

    mockApi.put.mockResolvedValueOnce({
      data: { reactions: { helpful: 1 }, mine: "helpful" },
    });

    setup({ showNotes: true });

    await user.click(button("react"));
    await user.click(screen.getByRole("radio", { name: "helpful" }));
    await user.type(screen.getByLabelText("note (optional)"), "Thanks");
    await user.click(button("send reaction"));

    expect(await screen.findByText("Thanks")).toHaveClass("keep-case");
    expect(mockApi.get).toHaveBeenCalledTimes(2);
  });
});

it.each(["Why HERE?", "   "])("saves a question with input %j", async question => {
  mockApi.post.mockResolvedValueOnce({ data: { next_due_at: 1800000000 } });
  const props = setup();
  const trigger = button("save");

  fireEvent.click(trigger);
  const picker = within(screen.getByRole("region", { name: "save this post" }));
  expect(picker.getByText("the post comes back in your feed")).toBeVisible();
  fireEvent.click(picker.getByRole("button", {
    name: "bring it back as a question you see the question first",
  }));

  const input = picker.getByLabelText("your question (optional)");
  expect(input).toHaveAttribute("maxlength", "200");
  expect(input).toHaveClass("keep-case");
  fireEvent.change(input, { target: { value: question } });
  fireEvent.click(picker.getByRole("button", { name: "save" }));

  await waitFor(() => expect(trigger).toHaveAttribute("aria-expanded", "false"));
  expect(mockApi.post).toHaveBeenCalledWith(
    "/learning/cards",
    question.trim() ? { post_id: 42, question } : { post_id: 42 },
  );
  expect(props.onSaveForLater).toHaveBeenCalledWith(42);
  expect(screen.getByRole("status")).toHaveTextContent("saved");
  expect(trigger).toHaveFocus();
});
