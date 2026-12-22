import React from "react";
import {
  act,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import "@testing-library/jest-dom";
import ModeOverlay from "../ui/ModeOverlay";
import {
  DIALOGUE_CLOSE_EVENT,
  DIALOGUE_OPEN_EVENT,
  MODE_OPEN_EVENT,
} from "../data/constants";
import { isCloseRequest } from "@/lib/ambleEmbed";
import { clearSignIn } from "@/lib/session";

jest.mock("@/lib/ambleEmbed", () => ({
  isCloseRequest: jest.fn(),
}));

function open(mode = "radio") {
  act(() => {
    window.dispatchEvent(new CustomEvent(MODE_OPEN_EVENT, {
      detail: { mode },
    }));
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.setItem("token", "reader");
});

afterEach(() => {
  localStorage.clear();
  jest.useRealTimers();
});

test("opens a spacious venue with loading feedback and a standalone link", () => {
  render(<ModeOverlay />);
  open();

  expect(screen.getByRole("dialog", { name: "Radio, inside Amble" }))
    .toHaveAttribute("aria-modal", "true");

  expect(screen.getByTestId("amble-mode-loading")).toBeInTheDocument();

  expect(screen.getByRole("link", { name: "Open as its own tab" }))
    .toHaveAttribute("href", "/radio");

  expect(screen.getByRole("button", { name: "Close (Esc)" })).toHaveFocus();

  const frame = screen.getByTestId("amble-mode-frame");

  expect(frame).toHaveAttribute("title", "Radio");

  fireEvent.load(frame);

  expect(screen.queryByTestId("amble-mode-loading")).toBeNull();
  expect(frame).toHaveAttribute("tabindex", "0");
});

test("a venue timeout offers a new iframe attempt", () => {
  jest.useFakeTimers();

  render(<ModeOverlay />);
  open();

  const first = screen.getByTestId("amble-mode-frame");

  act(() => {
    jest.advanceTimersByTime(15_000);
  });

  expect(screen.getByRole("alert")).toHaveTextContent("Couldn’t open Radio");

  fireEvent.click(screen.getByRole("button", { name: "Retry" }));

  expect(screen.getByTestId("amble-mode-frame")).not.toBe(first);
  expect(screen.getByTestId("amble-mode-loading")).toBeInTheDocument();
});

test("an iframe error remains recoverable", () => {
  render(<ModeOverlay />);
  open();

  fireEvent.error(screen.getByTestId("amble-mode-frame"));

  expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();

  expect(screen.getByRole("link", { name: "Open as its own tab" }))
    .toHaveAttribute("target", "_blank");
});

test("only the current same-origin frame may request closure", () => {
  jest.mocked(isCloseRequest).mockReturnValue(true);

  render(<ModeOverlay />);
  open();

  const frame = screen.getByTestId("amble-mode-frame") as HTMLIFrameElement;

  act(() => {
    window.dispatchEvent(new MessageEvent("message", {
      origin: "https://untrusted.example",
      source: frame.contentWindow,
      data: {},
    }));

    window.dispatchEvent(new MessageEvent("message", {
      origin: window.location.origin,
      source: window,
      data: {},
    }));
  });

  expect(screen.getByTestId("amble-mode-overlay")).toBeInTheDocument();
  expect(isCloseRequest).not.toHaveBeenCalled();

  act(() => {
    window.dispatchEvent(new MessageEvent("message", {
      origin: window.location.origin,
      source: frame.contentWindow,
      data: {},
    }));
  });

  expect(screen.queryByTestId("amble-mode-overlay")).toBeNull();
});

test("Escape restores focus and resumes the game exactly once", () => {
  const started = jest.fn();
  const finished = jest.fn();

  window.addEventListener(DIALOGUE_OPEN_EVENT, started);
  window.addEventListener(DIALOGUE_CLOSE_EVENT, finished);

  try {
    render(
      <>
        <button type="button">Directory</button>
        <ModeOverlay />
      </>,
    );

    const opener = screen.getByRole("button", { name: "Directory" });
    opener.focus();

    open();

    expect(started).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(screen.getByTestId("amble-mode-close"), {
      key: "Escape",
    });

    expect(finished).toHaveBeenCalledTimes(1);
    expect(opener).toHaveFocus();
  } finally {
    window.removeEventListener(DIALOGUE_OPEN_EVENT, started);
    window.removeEventListener(DIALOGUE_CLOSE_EVENT, finished);
  }
});

test("sign-out immediately removes the embedded feed", () => {
  render(<ModeOverlay />);
  open();

  act(() => clearSignIn());

  expect(screen.queryByTestId("amble-mode-frame")).toBeNull();
});

test("unknown modes and recursive Amble embeds are ignored", () => {
  render(<ModeOverlay />);

  open("unknown");
  open("amble");

  expect(screen.queryByRole("dialog")).toBeNull();
});
