/** @jest-environment jsdom */

import React from "react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  act,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import {
  DIALOGUE_CLOSE_EVENT,
  DIALOGUE_OPEN_EVENT,
  INTERACT_HINT_EVENT,
} from "../data/constants";
import { DEFAULT_HALF } from "../character/constants";
import { useAvatar } from "../hooks/useAvatar";
import AmbleShell from "../ui/AmbleShell";
import HUD from "../ui/HUD";
import { fullText } from "../../../../test-utils/fullText";

jest.mock("../hooks/useAvatar", () => ({
  useAvatar: jest.fn(),
}));

jest.mock("../hooks/usePhaserGame", () => ({
  usePhaserGame: () => ({ status: "ready", error: null }),
}));

jest.mock("../ui/DialogueFrame", () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock("../ui/ModeOverlay", () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock("../character/AvatarPreview", () => ({
  __esModule: true,
  default: () => <canvas data-testid="amble-avatar-preview" />,
}));

const originalMatchMedia = Object.getOwnPropertyDescriptor(
  window,
  "matchMedia",
);

const mockAvatar = jest.mocked(useAvatar);

function mockPointer(coarse: boolean) {
  const listeners = new Set<() => void>();

  const media = {
    matches: coarse,
    media: "(pointer: coarse)",
    onchange: null,
    addEventListener: jest.fn((_type: string, listener: () => void) => {
      listeners.add(listener);
    }),
    removeEventListener: jest.fn((_type: string, listener: () => void) => {
      listeners.delete(listener);
    }),
    addListener: jest.fn(),
    removeListener: jest.fn(),
    dispatchEvent: jest.fn(),
  };

  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: jest.fn(() => media),
  });

  return {
    media,
    change(matches: boolean) {
      act(() => {
        media.matches = matches;
        listeners.forEach((listener) => listener());
      });
    },
  };
}

function sendHint(entityId: string | null, label?: string) {
  act(() => {
    window.dispatchEvent(new CustomEvent(INTERACT_HINT_EVENT, {
      detail: { entityId, label },
    }));
  });
}

function pressE() {
  fireEvent.keyDown(window, {
    key: "e",
    code: "KeyE",
    keyCode: 69,
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  window.localStorage.clear();
  mockPointer(false);

  mockAvatar.mockReturnValue({
    status: "ready",
    avatar: { left: DEFAULT_HALF, right: DEFAULT_HALF },
    error: null,
    saving: false,
    saveAvatar: jest.fn(async (_avatar, onSaved) => {
      onSaved?.();
    }),
    refresh: jest.fn(async () => undefined),
  });
});

afterEach(() => {
  jest.useRealTimers();

  if (originalMatchMedia) {
    Object.defineProperty(window, "matchMedia", originalMatchMedia);
  } else {
    Reflect.deleteProperty(window, "matchMedia");
  }
});

describe("Amble empty interaction feedback", () => {
  it("announces an unsuccessful E press politely and clears it after three seconds", () => {
    jest.useFakeTimers();
    render(<HUD onEditAvatar={jest.fn()} />);

    pressE();

    const message = screen.getByTestId("amble-empty-interaction");

    expect(message.textContent).toBe(
      "Nothing to look at here. Walk up to a person or a sign.",
    );
    expect(message.closest('[aria-live="polite"]')).toBeTruthy();

    act(() => {
      jest.advanceTimersByTime(2999);
    });

    expect(screen.getByTestId("amble-empty-interaction")).toBeTruthy();

    act(() => {
      jest.advanceTimersByTime(1);
    });

    expect(screen.queryByTestId("amble-empty-interaction")).toBeNull();
  });

  it("restarts the timeout for a second deliberate press", () => {
    jest.useFakeTimers();
    render(<HUD onEditAvatar={jest.fn()} />);

    pressE();

    act(() => {
      jest.advanceTimersByTime(2000);
    });

    pressE();

    act(() => {
      jest.advanceTimersByTime(1500);
    });

    expect(screen.getByTestId("amble-empty-interaction")).toBeTruthy();

    act(() => {
      jest.advanceTimersByTime(1500);
    });

    expect(screen.queryByTestId("amble-empty-interaction")).toBeNull();
  });

  it("immediately gives the nearest scene target priority over empty feedback", () => {
    jest.useFakeTimers();
    render(<HUD onEditAvatar={jest.fn()} />);

    pressE();
    sendHint("reader-at-fountain", "E · Talk to the reader by the fountain");

    expect(screen.queryByTestId("amble-empty-interaction")).toBeNull();
    expect(screen.getByTestId("amble-interact-hint").textContent)
      .toBe("E · Talk to the reader by the fountain");

    pressE();

    expect(screen.queryByTestId("amble-empty-interaction")).toBeNull();

    sendHint("welcome-sign", "E · Read the welcome sign");

    act(() => {
      jest.advanceTimersByTime(4000);
    });

    expect(screen.getByTestId("amble-interact-hint").textContent)
      .toBe("E · Read the welcome sign");

    sendHint(null);

    expect(screen.queryByTestId("amble-interact-hint")).toBeNull();
    expect(screen.queryByTestId("amble-empty-interaction")).toBeNull();
  });

  it("keeps a prompt visible when a target arrives without a custom label", () => {
    render(<HUD onEditAvatar={jest.fn()} />);

    sendHint("welcome-sign");

    expect(screen.getByTestId("amble-interact-hint").textContent)
      .toBe("Press E to interact");
  });

  it("suppresses feedback while a panel or dialogue is open", () => {
    const { rerender } = render(
      <HUD onEditAvatar={jest.fn()} panelOpen />,
    );

    pressE();

    expect(screen.queryByTestId("amble-empty-interaction")).toBeNull();

    rerender(<HUD onEditAvatar={jest.fn()} />);

    act(() => {
      window.dispatchEvent(new Event(DIALOGUE_OPEN_EVENT));
    });

    pressE();

    expect(screen.queryByTestId("amble-empty-interaction")).toBeNull();

    sendHint("welcome-sign", "E · Read the welcome sign");

    expect(screen.queryByTestId("amble-interact-hint")).toBeNull();

    act(() => {
      window.dispatchEvent(new Event(DIALOGUE_CLOSE_EVENT));
    });

    expect(screen.getByTestId("amble-interact-hint").textContent)
      .toBe("E · Read the welcome sign");
  });

  it("ignores typing, modified shortcuts and repeated keydown events", () => {
    render(
      <>
        <HUD onEditAvatar={jest.fn()} />
        <input aria-label="Search" />
      </>,
    );

    fireEvent.keyDown(screen.getByRole("textbox"), {
      key: "e",
      code: "KeyE",
    });

    fireEvent.keyDown(window, {
      key: "e",
      code: "KeyE",
      ctrlKey: true,
    });

    fireEvent.keyDown(window, {
      key: "e",
      code: "KeyE",
      repeat: true,
    });

    expect(screen.queryByTestId("amble-empty-interaction")).toBeNull();
  });
});

describe("Amble touch-only interaction", () => {
  it("uses the directory and hides keyboard guidance on coarse pointers", () => {
    mockPointer(true);

    render(<AmbleShell />);

    expect(window.matchMedia).toHaveBeenCalledWith("(pointer: coarse)");

    expect(screen.getByRole("button", {
      name: "Browse the town directory",
    })).toBeTruthy();

    expect(screen.queryByTestId("amble-welcome")).toBeNull();
    expect(screen.queryByText(/WASD/i)).toBeNull();
    expect(screen.queryByText(/E to discover/i)).toBeNull();
    expect(screen.queryByText(/Walking needs a keyboard/i)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Controls" }));

    expect(screen.queryByText(/Arrow keys or WASD/i)).toBeNull();
    expect(screen.getByText("Nearby places and people")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", {
      name: "Return to town",
    }));

    fireEvent.click(screen.getByRole("button", {
      name: "Browse the town directory",
    }));

    expect(screen.getByRole("dialog", {
      name: "Town map and directory",
    })).toBeTruthy();
  });

  it("sends an E press and release from a tap without enabling keyboard mode", () => {
    jest.useFakeTimers();
    mockPointer(true);

    render(<AmbleShell />);

    const host = screen.getByTestId("amble-canvas-host");
    const canvas = document.createElement("canvas");
    canvas.tabIndex = 0;
    host.appendChild(canvas);

    const down = jest.fn();
    const up = jest.fn();

    canvas.addEventListener("keydown", down);
    canvas.addEventListener("keyup", up);

    sendHint("reader-at-fountain", "E · Talk to the reader by the fountain");

    const prompt = screen.getByRole("button", {
      name: "Talk to the reader by the fountain",
    });

    expect(prompt.getAttribute("data-testid")).toBe("amble-interact-hint");

    fireEvent.click(prompt);

    expect(down).toHaveBeenCalledTimes(1);
    expect(down.mock.calls[0][0]).toEqual(expect.objectContaining({
      key: "e",
      code: "KeyE",
      keyCode: 69,
      bubbles: true,
    }));

    act(() => {
      jest.advanceTimersByTime(100);
    });

    expect(up).toHaveBeenCalledTimes(1);
    expect(up.mock.calls[0][0].code).toBe("KeyE");

    expect(screen.getByRole("button", {
      name: "Talk to the reader by the fountain",
    })).toBeTruthy();

    expect(screen.queryByTestId("amble-welcome")).toBeNull();
    expect(screen.queryByTestId("amble-empty-interaction")).toBeNull();
  });

  it("switches back on the first physical keydown and keeps keyboard mode", () => {
    const pointer = mockPointer(true);

    render(<AmbleShell />);

    sendHint("welcome-sign", "E · Read the welcome sign");

    expect(screen.getByRole("button", {
      name: "Read the welcome sign",
    })).toBeTruthy();

    fireEvent.keyDown(window, {
      key: "ArrowRight",
      code: "ArrowRight",
    });

    expect(screen.queryByRole("button", {
      name: "Read the welcome sign",
    })).toBeNull();

    expect(screen.getByTestId("amble-interact-hint").textContent)
      .toBe("E · Read the welcome sign");

    expect(screen.getByTestId("amble-welcome")).toBeTruthy();
    expect(screen.getByText(fullText("Arrow keys / WASD to walk"))).toBeTruthy();

    pointer.change(false);
    pointer.change(true);

    expect(screen.getByTestId("amble-interact-hint").textContent)
      .toBe("E · Read the welcome sign");
  });

  it("retains the existing keyboard prompt on fine pointers", () => {
    mockPointer(false);

    render(<AmbleShell />);

    sendHint("cafe-barista", "E · Talk to the barista");

    expect(screen.getByTestId("amble-interact-hint").textContent)
      .toBe("E · Talk to the barista");

    expect(screen.queryByRole("button", {
      name: "Talk to the barista",
    })).toBeNull();

    expect(screen.getByTestId("amble-welcome")).toBeTruthy();
    expect(screen.getByTestId("amble-hud")).toBeTruthy();
    expect(screen.getByTestId("amble-canvas-host")).toBeTruthy();
  });

  it("reserves a 44px touch target and supports reduced motion", () => {
    const css = readFileSync(
      join(
        process.cwd(),
        "src/app/amble/ui/InteractionPrompt.module.css",
      ),
      "utf8",
    );

    const rule = css.match(/button\.touchPrompt\s*\{([^}]*)\}/)?.[1];

    expect(rule).toContain("min-height:44px");
    expect(rule).toContain("min-width:44px");
    expect(rule).toContain("pointer-events:auto");
    expect(css).toContain("prefers-reduced-motion:no-preference");
  });

  it("cleans up the pointer listener when leaving town", () => {
    const pointer = mockPointer(true);
    const { unmount } = render(<AmbleShell />);

    unmount();

    expect(pointer.media.removeEventListener).toHaveBeenCalledWith(
      "change",
      expect.any(Function),
    );
  });
});
