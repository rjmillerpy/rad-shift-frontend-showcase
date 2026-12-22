import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import ContextBar from "@/app/bubbles/ContextBar";
import type { NavHistoryEntry, TopicDef } from "@/app/bubbles/types";
import type { Post } from "@/types/post";

const makePost = (overrides: Partial<Post> = {}): Post => ({
  id: 1, text: "A fairly long post about quantum computing breakthroughs", username: "alice",
  likes: 0, reposts: 0, shares: 0, saves: 0, laughs: 0, unix_timestamp: 1700000000,
  ...overrides,
});

const tech: TopicDef = { label: "Technology", color: "#e74c3c" };

type Props = React.ComponentProps<typeof ContextBar>;
const renderBar = (overrides: Partial<Props> = {}) => {
  const onTakeBreak = jest.fn();
  render(
    <ContextBar
      navHistory={[]}
      selectedTopic={tech}
      selectedPost={null}
      sessionGoal={null}
      focusTimer={0}
      depthLevel={1}
      onTakeBreak={onTakeBreak}
      {...overrides}
    />,
  );
  return { onTakeBreak };
};

describe("ContextBar", () => {
  it("shows the selected topic as the current location", () => {
    renderBar();
    expect(screen.getByText("Path")).toBeInTheDocument();
    expect(screen.getByText("Technology")).toHaveAttribute("data-bubble-heading");
  });

  it("shows a truncated preview of the selected post instead of the topic", () => {
    renderBar({ selectedPost: makePost() });
    expect(screen.getByText("A fairly long post about …")).toBeInTheDocument();
    expect(screen.queryByText("Technology")).not.toBeInTheDocument();
  });

  it.each([
    ["shown when set", "Learn about AI", true],
    ["hidden when null", null, false],
    ["hidden when empty", "", false],
  ])("session goal is %s", (_name, sessionGoal, visible) => {
    renderBar({ sessionGoal });
    const goal = screen.queryByTestId("session-goal");
    if (visible) expect(goal).toHaveTextContent(`Intention ${sessionGoal}`);
    else expect(goal).not.toBeInTheDocument();
  });

  it("renders one breadcrumb per history entry: overview, topic, then truncated post", () => {
    const navHistory: NavHistoryEntry[] = [
      { topic: null, post: null },
      { topic: { label: "Science", color: "#3498db" }, post: null },
      { topic: tech, post: makePost({ text: "Another long post about rockets and space" }) },
    ];
    renderBar({ navHistory });
    const bar = screen.getByTestId("context-bar");
    expect(screen.getByText("Overview")).toBeInTheDocument();
    expect(screen.getByText("Science")).toBeInTheDocument();
    expect(screen.getByText("Another long post ab…")).toBeInTheDocument();
    expect(bar.textContent?.match(/›/g)).toHaveLength(3);
    expect(bar.textContent).toMatch(/Overview.*Science.*Another long post ab….*Technology/);
  });

  it("renders no breadcrumb separators when there is no history", () => {
    renderBar({ navHistory: [] });
    expect(screen.getByTestId("context-bar").textContent).not.toContain("›");
  });

  it("retains the last three history entries and marks omitted history", () => {
    renderBar({
      navHistory: [
        { topic: null, post: null },
        { topic: { label: "Science", color: "#3498db" }, post: null },
        { topic: { label: "Books", color: "#6c5ce7" }, post: null },
        { topic: { label: "Music", color: "#e67e22" }, post: null },
      ],
    });

    expect(screen.getByText("…")).toBeInTheDocument();
    expect(screen.queryByText("Overview")).not.toBeInTheDocument();
    expect(screen.getByTestId("context-bar").textContent)
      .toMatch(/….*Science.*Books.*Music.*Technology/);
    expect(screen.getAllByText("›")).toHaveLength(3);
  });

  it.each([
    ["zero", 0, "0:00", true],
    ["single-digit seconds are padded", 5, "0:05", true],
    ["just under the threshold", 29, "0:29", true],
    ["exactly at the threshold", 30, "0:30", false],
    ["over a minute", 65, "1:05", false],
    ["ten minutes", 600, "10:00", false],
  ])("focus timer — %s (%is) reads %s", (_name, focusTimer, formatted, nudged) => {
    renderBar({ focusTimer });
    const timer = screen.getByTestId("focus-timer");
    expect(timer).toHaveClass("bubble-timer");
    expect(timer.textContent).toBe(`${formatted}${nudged ? " stay longer" : ""}`);

    if (nudged) {
      expect(screen.getByText("stay longer").parentElement).toBe(timer);
    } else {
      expect(timer).not.toHaveTextContent("stay longer");
    }
  });

  it.each([
    ["no depth", 0],
    ["one level", 1],
    ["three levels", 3],
    ["five levels", 5],
    ["six levels", 6],
    ["twelve levels", 12],
  ])("depth indicator — %s (%i) shows the exact depth", (_name, depthLevel) => {
    renderBar({ depthLevel });
    expect(screen.getByTestId("depth-indicator").textContent).toBe(`Depth ${depthLevel}`);
  });

  it("calls onTakeBreak when the break button is clicked", () => {
    const { onTakeBreak } = renderBar();
    fireEvent.click(screen.getByRole("button", { name: "Take a break" }));
    expect(onTakeBreak).toHaveBeenCalledTimes(1);
  });
});
