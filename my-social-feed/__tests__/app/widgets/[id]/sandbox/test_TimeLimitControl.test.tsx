/**
 * Tests for the quarantine sandbox's time-limit control: any whole number of
 * seconds, or unlimited, remembered between visits.
 */
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import TimeLimitControl, {
  DEFAULT_TIME_LIMIT,
  MAX_TIME_LIMIT,
  UNLIMITED,
  loadTimeLimit,
  parseTimeLimit,
  saveTimeLimit,
} from "@/app/widgets/[id]/sandbox/TimeLimitControl";

const field = () => screen.getByLabelText(/time limit/i) as HTMLInputElement;
const unlimitedBox = () => screen.getByRole("checkbox", { name: /unlimited/i });

beforeEach(() => window.localStorage.clear());
afterEach(() => jest.restoreAllMocks());

describe("parseTimeLimit", () => {
  test.each([["1", 1], ["600", 600], [" 45 ", 45], ["0", 0], [String(MAX_TIME_LIMIT), MAX_TIME_LIMIT]])(
    "accepts %p",
    (text, seconds) => expect(parseTimeLimit(text)).toBe(seconds),
  );

  test.each(["", "-5", "1.5", "abc", "1e3", String(MAX_TIME_LIMIT + 1)])("rejects %p", (text) => {
    expect(parseTimeLimit(text)).toBeNull();
  });
});

describe("loadTimeLimit / saveTimeLimit", () => {
  test("defaults to the backend's 30 seconds", () => {
    expect(loadTimeLimit()).toBe(DEFAULT_TIME_LIMIT);
  });

  test("remembers a limit, unlimited included", () => {
    saveTimeLimit(900);
    expect(loadTimeLimit()).toBe(900);
    saveTimeLimit(UNLIMITED);
    expect(loadTimeLimit()).toBe(UNLIMITED);
  });

  test("ignores a corrupted stored value", () => {
    window.localStorage.setItem("radshift.sandbox.timeLimit", "forever");
    expect(loadTimeLimit()).toBe(DEFAULT_TIME_LIMIT);
  });

  test("falls back when storage is blocked", () => {
    jest.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("denied"); });
    jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("denied"); });
    expect(() => saveTimeLimit(60)).not.toThrow();
    expect(loadTimeLimit()).toBe(DEFAULT_TIME_LIMIT);
  });
});

describe("TimeLimitControl", () => {
  test("applies a new number on Enter, not on every key", () => {
    const onChange = jest.fn();
    render(<TimeLimitControl seconds={30} onChange={onChange} />);
    fireEvent.change(field(), { target: { value: "3600" } });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.keyDown(field(), { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith(3600);
  });

  test("applies a new number when the field loses focus", () => {
    const onChange = jest.fn();
    render(<TimeLimitControl seconds={30} onChange={onChange} />);
    fireEvent.change(field(), { target: { value: "90" } });
    fireEvent.blur(field());
    expect(onChange).toHaveBeenCalledWith(90);
  });

  test("doesn't restart the run when the number is unchanged", () => {
    const onChange = jest.fn();
    render(<TimeLimitControl seconds={30} onChange={onChange} />);
    fireEvent.blur(field());
    expect(onChange).not.toHaveBeenCalled();
  });

  test.each(["0", "-3", "abc", String(MAX_TIME_LIMIT + 1)])("explains why %p isn't applied", (value) => {
    const onChange = jest.fn();
    render(<TimeLimitControl seconds={30} onChange={onChange} />);
    fireEvent.change(field(), { target: { value } });
    fireEvent.keyDown(field(), { key: "Enter" });
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(/whole seconds/i);
    expect(field()).toHaveAttribute("aria-invalid", "true");
  });

  test("Unlimited turns the limit off and disables the number", () => {
    const onChange = jest.fn();
    const { rerender } = render(<TimeLimitControl seconds={120} onChange={onChange} />);
    fireEvent.click(unlimitedBox());
    expect(onChange).toHaveBeenCalledWith(UNLIMITED);
    rerender(<TimeLimitControl seconds={UNLIMITED} onChange={onChange} />);
    expect(unlimitedBox()).toBeChecked();
    expect(field()).toBeDisabled();
    expect(field().value).toBe("120"); // kept for when the box is unticked
  });

  test("unticking Unlimited goes back to the number in the field", () => {
    const onChange = jest.fn();
    render(<TimeLimitControl seconds={UNLIMITED} onChange={onChange} />);
    expect(field().value).toBe(String(DEFAULT_TIME_LIMIT));
    fireEvent.click(unlimitedBox());
    expect(onChange).toHaveBeenCalledWith(DEFAULT_TIME_LIMIT);
  });

  test("follows a limit set from outside", () => {
    const { rerender } = render(<TimeLimitControl seconds={30} onChange={jest.fn()} />);
    rerender(<TimeLimitControl seconds={600} onChange={jest.fn()} />);
    expect(field().value).toBe("600");
  });
});
