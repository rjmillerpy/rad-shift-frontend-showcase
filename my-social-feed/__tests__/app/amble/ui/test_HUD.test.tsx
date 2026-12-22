/** @jest-environment jsdom */

import React from "react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, render, fireEvent, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom";
import HUD, {
  INTERACTION_HINT_STORAGE_KEY,
} from "@/app/amble/ui/HUD";
import { WELCOME_STORAGE_KEY } from "@/app/amble/ui/Welcome";
import {
  DIALOGUE_CLOSE_EVENT,
  DIALOGUE_OPEN_EVENT,
  INTERACT_HINT_EVENT,
} from "@/app/amble/data/constants";
import {
  interactionPrompt,
  POST_PROMPT_SUFFIX,
} from "@/app/amble/systems/places";
import { TOWN } from "@/app/amble/data/town";

function sendHint(entityId: string | null, label?: string) {
  act(() => {
    window.dispatchEvent(new CustomEvent(INTERACT_HINT_EVENT, {
      detail: { entityId, label },
    }));
  });
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  jest.restoreAllMocks();
  window.localStorage.clear();
});

describe("HUD", () => {
  it("renders with the amble-hud testid", () => {
    render(<HUD onEditAvatar={jest.fn()} />);
    expect(screen.getByTestId("amble-hud")).toBeInTheDocument();
  });

  it("fires onEditAvatar when the edit button is clicked", () => {
    const onEdit = jest.fn();
    render(<HUD onEditAvatar={onEdit} />);
    fireEvent.click(screen.getByTestId("amble-hud-edit-avatar"));
    expect(onEdit).toHaveBeenCalled();
  });

  it("shows a first-visit keyboard hint without taking focus", () => {
    const { rerender } = render(
      <>
        <canvas tabIndex={0} data-testid="game-canvas" />
      </>,
    );

    const canvas = screen.getByTestId("game-canvas");
    canvas.focus();

    rerender(
      <>
        <canvas tabIndex={0} data-testid="game-canvas" />
        <HUD onEditAvatar={jest.fn()} />
      </>,
    );

    const tip = screen.getByTestId("amble-interaction-tip");

    expect(tip).toHaveAccessibleName("How to find posts");
    expect(tip).toHaveTextContent(
      "arrows or wasd to walk. go up to people or signs and hit e to read posts.",
    );
    expect(tip).not.toHaveTextContent(/tap the prompt/i);
    expect(screen.getAllByText(/^got it$/i)).toHaveLength(1);
    expect(tip).not.toHaveAttribute("aria-modal");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(canvas).toHaveFocus();
    expect(fireEvent.keyDown(canvas, {
      key: "ArrowRight",
      code: "ArrowRight",
    })).toBe(true);
    expect(canvas).toHaveFocus();
  });

  it("shows the touch instruction without a keyboard cue", () => {
    render(<HUD onEditAvatar={jest.fn()} touchOnly />);

    const tip = screen.getByTestId("amble-interaction-tip");

    expect(tip).toHaveTextContent(
      "go up to people or signs and tap the prompt to read posts.",
    );
    expect(tip).not.toHaveTextContent(/hit e/i);
    expect(tip).not.toHaveTextContent(/wasd|arrows/i);
    expect(screen.getAllByText(/^got it$/i)).toHaveLength(1);
  });

  it("updates the instruction when the active input changes", () => {
    const { rerender } = render(
      <HUD onEditAvatar={jest.fn()} touchOnly />,
    );

    expect(screen.getAllByTestId("amble-interaction-tip")).toHaveLength(1);
    expect(screen.getByText(/tap the prompt/)).toBeInTheDocument();

    rerender(<HUD onEditAvatar={jest.fn()} />);

    expect(screen.getAllByTestId("amble-interaction-tip")).toHaveLength(1);
    expect(screen.getByText(/hit e to read posts/)).toBeInTheDocument();
    expect(screen.queryByText(/tap the prompt/)).toBeNull();
    expect(screen.getAllByText(/^got it$/i)).toHaveLength(1);
  });

  it.each([false, true])(
    "remembers dismissal under both keys across input modes (touchOnly=%s)",
    (touchOnly) => {
      const { unmount } = render(
        <HUD onEditAvatar={jest.fn()} touchOnly={touchOnly} />,
      );

      expect(INTERACTION_HINT_STORAGE_KEY).toBe("amble.hint.interact.v1");
      expect(WELCOME_STORAGE_KEY).toBe("radshift.amble.welcome.v1");
      expect(screen.getByTestId("amble-interaction-tip")).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", {
        name: "Dismiss interaction hint",
      }));

      expect(screen.queryByTestId("amble-interaction-tip")).toBeNull();
      expect(localStorage.getItem(INTERACTION_HINT_STORAGE_KEY))
        .toBe("dismissed");
      expect(localStorage.getItem(WELCOME_STORAGE_KEY))
        .toBe("dismissed");

      unmount();

      render(<HUD onEditAvatar={jest.fn()} touchOnly={!touchOnly} />);

      expect(screen.queryByTestId("amble-interaction-tip")).toBeNull();
      expect(screen.queryByRole("button", {
        name: "Dismiss interaction hint",
      })).toBeNull();
      expect(screen.queryByText(/^got it$/i)).toBeNull();
    },
  );

  it.each([
    ["amble.hint.interact.v1", false],
    ["amble.hint.interact.v1", true],
    ["radshift.amble.welcome.v1", false],
    ["radshift.amble.welcome.v1", true],
  ] as const)(
    "respects a prior dismissal under %s (touchOnly=%s)",
    (key, touchOnly) => {
      localStorage.setItem(key, "dismissed");

      render(<HUD onEditAvatar={jest.fn()} touchOnly={touchOnly} />);

      expect(screen.queryByTestId("amble-interaction-tip")).toBeNull();
      expect(screen.queryByText(/^got it$/i)).toBeNull();
      expect(screen.getByTestId("amble-hud")).toBeInTheDocument();
    },
  );

  it("returns focus to the canvas after dismissal", () => {
    render(
      <>
        <div data-testid="amble-canvas-host">
          <canvas tabIndex={0} data-testid="game-canvas" />
        </div>
        <HUD onEditAvatar={jest.fn()} />
      </>,
    );

    const dismiss = screen.getByRole("button", {
      name: "Dismiss interaction hint",
    });

    dismiss.focus();
    fireEvent.click(dismiss);

    expect(screen.getByTestId("game-canvas")).toHaveFocus();
  });

  it("remains dismissible when storage is blocked", () => {
    const getItem = jest.spyOn(Storage.prototype, "getItem")
      .mockImplementation(() => {
        throw new DOMException("Storage blocked", "SecurityError");
      });

    const setItem = jest.spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new DOMException("Storage blocked", "SecurityError");
      });

    const { rerender } = render(<HUD onEditAvatar={jest.fn()} />);

    expect(screen.getByTestId("amble-interaction-tip")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", {
      name: "Dismiss interaction hint",
    }));

    expect(screen.queryByTestId("amble-interaction-tip")).toBeNull();
    expect(getItem).toHaveBeenCalledWith(INTERACTION_HINT_STORAGE_KEY);
    expect(getItem).toHaveBeenCalledWith(WELCOME_STORAGE_KEY);
    expect(setItem).toHaveBeenCalledWith(
      INTERACTION_HINT_STORAGE_KEY,
      "dismissed",
    );
    expect(setItem).toHaveBeenCalledWith(
      WELCOME_STORAGE_KEY,
      "dismissed",
    );

    rerender(<HUD onEditAvatar={jest.fn()} panelOpen />);
    rerender(<HUD onEditAvatar={jest.fn()} touchOnly />);

    expect(screen.queryByTestId("amble-interaction-tip")).toBeNull();
  });

  it("hides the tip during panels and dialogue without dismissing it", () => {
    const { rerender } = render(
      <HUD onEditAvatar={jest.fn()} panelOpen />,
    );

    expect(screen.queryByTestId("amble-interaction-tip")).toBeNull();

    rerender(<HUD onEditAvatar={jest.fn()} />);

    expect(screen.getByTestId("amble-interaction-tip")).toBeInTheDocument();

    act(() => {
      window.dispatchEvent(new Event(DIALOGUE_OPEN_EVENT));
    });

    expect(screen.queryByTestId("amble-interaction-tip")).toBeNull();

    act(() => {
      window.dispatchEvent(new Event(DIALOGUE_CLOSE_EVENT));
    });

    expect(screen.getByTestId("amble-interaction-tip")).toBeInTheDocument();
    expect(localStorage.getItem(INTERACTION_HINT_STORAGE_KEY)).toBeNull();
    expect(localStorage.getItem(WELCOME_STORAGE_KEY)).toBeNull();
  });

  it("keeps proximity prompts available after the tip is dismissed", () => {
    render(<HUD onEditAvatar={jest.fn()} />);

    fireEvent.click(screen.getByRole("button", {
      name: "Dismiss interaction hint",
    }));

    sendHint(
      "reader-at-fountain",
      `E · Talk to the reader by the fountain${POST_PROMPT_SUFFIX}`,
    );

    const prompt = screen.getByTestId("amble-interact-hint");

    expect(prompt).toHaveTextContent(
      "E · Talk to the reader by the fountain · posts",
    );
    expect(prompt.closest('[aria-live="polite"]')).toBeTruthy();
    expect(screen.queryByTestId("amble-interaction-tip")).toBeNull();

    sendHint(null);

    expect(screen.queryByTestId("amble-interact-hint")).toBeNull();
  });

  it("adds a post cue without changing the existing touch button name", () => {
    render(<HUD onEditAvatar={jest.fn()} touchOnly />);

    sendHint(
      "reader-at-fountain",
      `E · Talk to the reader by the fountain${POST_PROMPT_SUFFIX}`,
    );

    const prompt = screen.getByRole("button", {
      name: "Talk to the reader by the fountain",
    });

    expect(within(prompt).getByText("posts")).toBeInTheDocument();
    expect(prompt).toHaveAccessibleDescription("posts");
    expect(prompt).toHaveAttribute("data-testid", "amble-interact-hint");
    expect(prompt).not.toHaveTextContent("E ·");
  });

  it("advertises posts for a bound NPC with a content alias", () => {
    const binding = Object.keys(TOWN.stubPosts)[0]
      ?? Object.keys(TOWN.feedSlots)[0];

    expect(binding).toBeDefined();

    const label = interactionPrompt({
      id: "test-reader",
      contentId: binding,
      type: "npc",
      position: { tileX: 1, tileY: 2 },
    });

    expect(label).toBe("E · Talk to the test reader · posts");
  });

  it("keeps the read prompt for a bound sign without a post cue", () => {
    const binding = Object.keys(TOWN.stubPosts)[0]
      ?? Object.keys(TOWN.feedSlots)[0];

    expect(binding).toBeDefined();

    const label = interactionPrompt({
      id: "test-post-board",
      contentId: binding,
      type: "sign",
      position: { tileX: 1, tileY: 2 },
    });

    expect(label).toBe("E · Read the test post board");
  });

  it("does not advertise posts for unrelated interactions", () => {
    expect(interactionPrompt({
      id: "test-empty-sign",
      type: "sign",
      position: { tileX: 1, tileY: 2 },
    })).toBe("E · Read the test empty sign");

    expect(interactionPrompt({
      id: "building-cafe",
      type: "building",
      interiorMapId: "cafe-interior",
      position: { tileX: 1, tileY: 2 },
    })).not.toContain(" · posts");
  });

  it("only enables the pixel bob when motion is allowed", () => {
    const css = readFileSync(
      join(
        process.cwd(),
        "src/app/amble/ui/InteractionPrompt.module.css",
      ),
      "utf8",
    );

    expect(css).toMatch(
      /@media\s*\(prefers-reduced-motion:\s*no-preference\)\s*\{\s*\.proximityPrompt\s*\{[^}]*animation:\s*promptBob/,
    );

    expect(css).toMatch(
      /@keyframes\s+promptBob[\s\S]*?translateY\(-2px\)/,
    );

    expect(css).toMatch(
      /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[^}]*\.proximityPrompt[^}]*animation:\s*none/,
    );

    expect(css).toMatch(
      /data-reduced-motion="true"[^}]*\.proximityPrompt[^}]*animation:\s*none/,
    );
  });

  it("keeps the hint outside the movement surface", () => {
    const css = readFileSync(
      join(
        process.cwd(),
        "src/app/amble/ui/InteractionPrompt.module.css",
      ),
      "utf8",
    );

    const hintRule = css.match(/\.firstHint\s*\{([^}]*)\}/)?.[1];
    const dismissRule = css.match(/button\.dismissHint\s*\{([^}]*)\}/)?.[1];

    expect(hintRule).toContain("pointer-events:none");
    expect(hintRule).not.toMatch(/position:\s*(fixed|absolute)/);
    expect(dismissRule).toContain("pointer-events:auto");
    expect(dismissRule).toContain("min-height:44px");
    expect(dismissRule).toContain("min-width:44px");
  });
});
