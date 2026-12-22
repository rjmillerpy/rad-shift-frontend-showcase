/** @jest-environment jsdom */

import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import ModeOverlay from "@/app/amble/ui/ModeOverlay";
import {
  DIALOGUE_CLOSE_EVENT,
  DIALOGUE_OPEN_EVENT,
  MODE_OPEN_EVENT,
} from "@/app/amble/data/constants";
import { CLOSE_MODE_MESSAGE } from "@/lib/ambleEmbed";

const openMode = (mode: string) =>
  act(() => {
    window.dispatchEvent(new CustomEvent(MODE_OPEN_EVENT, { detail: { mode } }));
  });

describe("ModeOverlay", () => {
  const onOpen = jest.fn();
  const onClose = jest.fn();

  beforeEach(() => {
    onOpen.mockClear();
    onClose.mockClear();
    window.addEventListener(DIALOGUE_OPEN_EVENT, onOpen);
    window.addEventListener(DIALOGUE_CLOSE_EVENT, onClose);
  });

  afterEach(() => {
    window.removeEventListener(DIALOGUE_OPEN_EVENT, onOpen);
    window.removeEventListener(DIALOGUE_CLOSE_EVENT, onClose);
  });

  it("stays hidden until a mode is opened, and ignores modes that don't exist", () => {
    render(<ModeOverlay />);
    openMode("nope");

    expect(screen.queryByTestId("amble-mode-overlay")).not.toBeInTheDocument();
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("frames the mode's own page, keeps the avatar still, and links to the tab", () => {
    render(<ModeOverlay />);
    openMode("radio");

    expect(screen.getByRole("dialog", { name: "Radio, inside Amble" }))
      .toBeInTheDocument();

    expect(screen.getByTitle("Radio")).toHaveAttribute("src", "/radio");

    expect(screen.getByRole("link", { name: "Open as its own tab" }))
      .toHaveAttribute("href", "/radio");

    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it("closes on the button and on Escape, letting the avatar move again", () => {
    render(<ModeOverlay />);
    openMode("radio");

    fireEvent.click(screen.getByTestId("amble-mode-close"));

    expect(screen.queryByTestId("amble-mode-overlay")).not.toBeInTheDocument();

    openMode("tarot");

    const closeButton = screen.getByRole("button", { name: "Close (Esc)" });

    expect(closeButton).toHaveFocus();

    fireEvent.keyDown(closeButton, { key: "Escape" });

    expect(screen.queryByTestId("amble-mode-overlay")).not.toBeInTheDocument();
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("closes when its own frame asks, and only then", () => {
    render(<ModeOverlay />);
    openMode("radio");

    const frame = (screen.getByTitle("Radio") as HTMLIFrameElement).contentWindow;

    const post = (init: MessageEventInit) =>
      act(() => {
        window.dispatchEvent(new MessageEvent("message", init));
      });

    post({
      origin: window.location.origin,
      source: window,
      data: { type: CLOSE_MODE_MESSAGE },
    });

    post({
      origin: "https://evil.test",
      source: frame,
      data: { type: CLOSE_MODE_MESSAGE },
    });

    expect(screen.getByTestId("amble-mode-overlay")).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();

    post({
      origin: window.location.origin,
      source: frame,
      data: { type: CLOSE_MODE_MESSAGE },
    });

    expect(screen.queryByTestId("amble-mode-overlay")).not.toBeInTheDocument();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
