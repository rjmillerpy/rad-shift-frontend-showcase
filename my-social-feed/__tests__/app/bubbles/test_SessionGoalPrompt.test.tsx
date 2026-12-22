import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import SessionGoalPrompt from "@/app/bubbles/SessionGoalPrompt";

const setup = () => {
  const onGoalSet = jest.fn();
  const onSkip = jest.fn();
  render(<SessionGoalPrompt onGoalSet={onGoalSet} onSkip={onSkip} />);
  return { onGoalSet, onSkip, input: screen.getByTestId("goal-input") as HTMLInputElement };
};

describe("SessionGoalPrompt", () => {
  it("asks the user what they are looking for", () => {
    const { input } = setup();
    expect(screen.getByTestId("goal-prompt")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "What are you looking for?" })).toBe(input);
    expect(screen.getByPlaceholderText("Find new music")).toBe(input);
    expect(input).toHaveFocus();
  });

  it.each([
    ["a plain goal", "Learn about AI", "Learn about AI"],
    ["a goal with surrounding whitespace", "   find music  ", "find music"],
    ["a single character", "x", "x"],
  ])("submits %s through the native form", (_name, typed, expected) => {
    const { onGoalSet, onSkip, input } = setup();
    fireEvent.change(input, { target: { value: typed } });

    const submit = screen.getByRole("button", { name: "Set" });
    expect(submit).toBeEnabled();
    expect(submit).toHaveAttribute("type", "submit");
    expect(input.form).toBe(screen.getByTestId("goal-prompt"));

    // fireEvent.keyDown does not perform the browser's implicit form submission.
    fireEvent.submit(input.form!);

    expect(onGoalSet).toHaveBeenCalledTimes(1);
    expect(onGoalSet).toHaveBeenCalledWith(expected);
    expect(onSkip).not.toHaveBeenCalled();
  });

  it.each([
    ["empty input", ""],
    ["whitespace only", "    "],
  ])("does not submit %s through the native form", (_name, typed) => {
    const { onGoalSet, onSkip, input } = setup();
    fireEvent.change(input, { target: { value: typed } });
    expect(screen.getByRole("button", { name: "Set" })).toBeDisabled();
    fireEvent.submit(input.form!);
    expect(onGoalSet).not.toHaveBeenCalled();
    expect(onSkip).not.toHaveBeenCalled();
  });

  it.each(["a", "Tab", "Escape", " "])("does not submit when the key pressed is %p", (key) => {
    const { onGoalSet, input } = setup();
    fireEvent.change(input, { target: { value: "Learn about AI" } });
    fireEvent.keyDown(input, { key });
    expect(onGoalSet).not.toHaveBeenCalled();
  });

  it("dismisses on Escape without setting a preset", () => {
    const { onGoalSet, onSkip, input } = setup();
    fireEvent.change(input, { target: { value: "ignored" } });
    fireEvent.keyDown(input, { key: "Escape" });
    expect(onSkip).toHaveBeenCalledTimes(1);
    expect(onGoalSet).not.toHaveBeenCalled();
  });

  it("skips without setting a goal", () => {
    const { onGoalSet, onSkip, input } = setup();
    fireEvent.change(input, { target: { value: "ignored" } });
    const skip = screen.getByRole("button", { name: "Not now" });
    expect(skip).toBe(screen.getByTestId("idk-button"));
    fireEvent.click(skip);
    expect(onSkip).toHaveBeenCalledTimes(1);
    expect(onGoalSet).not.toHaveBeenCalled();
  });
});
