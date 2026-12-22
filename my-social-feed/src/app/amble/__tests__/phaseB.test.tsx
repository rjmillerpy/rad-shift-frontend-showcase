/** @jest-environment jsdom */

import React from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MODE_OPEN_EVENT, INTERACT_HINT_EVENT } from "../data/constants";
import { TOWN } from "../data/town";
import { DEFAULT_HALF } from "../character/constants";
import { useAvatar } from "../hooks/useAvatar";
import { initialLocation } from "../systems/places";
import { modeByKey } from "../systems/venues";
import AmbleShell from "../ui/AmbleShell";
import HUD, { INTERACTION_HINT_STORAGE_KEY } from "../ui/HUD";
import TownDirectory from "../ui/TownDirectory";
import Welcome, { WELCOME_STORAGE_KEY } from "../ui/Welcome";

jest.mock("../hooks/useAvatar", () => ({
  useAvatar: jest.fn(),
}));

jest.mock("../hooks/usePhaserGame", () => ({
  usePhaserGame: () => ({ status: "ready", error: null }),
}));

jest.mock("../ui/DialogueFrame", () => ({
  __esModule: true,
  default: () => <div data-testid="test-dialogue-owner" />,
}));

jest.mock("../ui/ModeOverlay", () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock("../character/AvatarPreview", () => ({
  __esModule: true,
  default: () => <canvas data-testid="amble-avatar-preview" />,
}));

const mockAvatar = jest.mocked(useAvatar);

beforeEach(() => {
  jest.clearAllMocks();
  window.localStorage.clear();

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

describe("Amble directory", () => {
  it("lists every venue and dispatches the correct mode-open event", () => {
    const received: string[] = [];

    const listener = (event: Event) => {
      received.push((event as CustomEvent<{ mode: string }>).detail.mode);
    };

    window.addEventListener(MODE_OPEN_EVENT, listener);

    try {
      render(
        <TownDirectory
          location={initialLocation()}
          onRoute={jest.fn()}
        />,
      );

      expect(screen.getAllByRole("listitem")).toHaveLength(TOWN.venues.length);

      for (const venue of TOWN.venues) {
        const row = screen.getByTestId(`amble-directory-${venue.mode}`);
        const mode = modeByKey(venue.mode);
        expect(mode).not.toBeNull();
        expect(row.textContent).toContain(mode?.name);

        expect(within(row).getByRole("button", {
          name: "Show me the way",
        })).toBeTruthy();

        fireEvent.click(within(row).getByRole("button", {
          name: "Open feed",
        }));
      }

      expect(received).toEqual(TOWN.venues.map((venue) => venue.mode));
    } finally {
      window.removeEventListener(MODE_OPEN_EVENT, listener);
    }
  });

  it("searches by feed and routes to the selected venue", () => {
    const route = jest.fn();

    render(
      <TownDirectory
        location={initialLocation()}
        onRoute={route}
      />,
    );

    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "Radio" },
    });

    const radio = screen.getByTestId("amble-directory-radio");

    fireEvent.click(within(radio).getByRole("button", {
      name: "Show me the way",
    }));

    expect(route).toHaveBeenCalledWith(expect.objectContaining({
      venue: expect.objectContaining({ entityId: "town-radio" }),
    }));
  });
});

describe("Amble welcome and interaction prompts", () => {
  it("remembers welcome dismissal across mounts", () => {
    const first = render(<Welcome />);

    expect(screen.getByTestId("amble-welcome").textContent)
      .toContain("arrows or wasd to walk. go up to people or signs and hit e to read posts.");

    fireEvent.click(screen.getByRole("button", {
      name: "Dismiss welcome",
    }));

    expect(screen.queryByTestId("amble-welcome")).toBeNull();
    expect(window.localStorage.getItem(WELCOME_STORAGE_KEY)).toBe("dismissed");
    expect(window.localStorage.getItem(INTERACTION_HINT_STORAGE_KEY))
      .toBe("dismissed");

    first.unmount();
    render(<Welcome />);

    expect(screen.queryByTestId("amble-welcome")).toBeNull();
  });

  it("renders one first-visit hint and one dismissal in the world", () => {
    const first = render(<AmbleShell />);

    expect(screen.getAllByTestId("amble-interaction-tip")).toHaveLength(1);
    // The merged hint carries the old welcome's test id; there is only one.
    expect(screen.getAllByTestId("amble-welcome")).toHaveLength(1);
    expect(screen.getAllByText(/^got it$/i)).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", {
      name: "Dismiss interaction hint",
    }));

    expect(screen.queryByTestId("amble-interaction-tip")).toBeNull();
    expect(screen.queryByTestId("amble-welcome")).toBeNull();
    expect(screen.queryByText(/^got it$/i)).toBeNull();
    expect(window.localStorage.getItem(WELCOME_STORAGE_KEY)).toBe("dismissed");
    expect(window.localStorage.getItem(INTERACTION_HINT_STORAGE_KEY))
      .toBe("dismissed");

    first.unmount();
    render(<AmbleShell />);

    expect(screen.queryByTestId("amble-interaction-tip")).toBeNull();
    expect(screen.queryByTestId("amble-welcome")).toBeNull();
    expect(screen.queryByText(/^got it$/i)).toBeNull();
  });

  it.each([WELCOME_STORAGE_KEY, INTERACTION_HINT_STORAGE_KEY])(
    "skips both first-visit panels when %s was dismissed",
    (key) => {
      window.localStorage.setItem(key, "dismissed");

      render(<AmbleShell />);

      expect(screen.getByTestId("amble-shell-world")).toBeTruthy();
      expect(screen.queryByTestId("amble-interaction-tip")).toBeNull();
      expect(screen.queryByTestId("amble-welcome")).toBeNull();
      expect(screen.queryByText(/^got it$/i)).toBeNull();
    },
  );

  it("renders the target supplied by the active scene", () => {
    render(<HUD onEditAvatar={jest.fn()} />);

    act(() => {
      window.dispatchEvent(new CustomEvent(INTERACT_HINT_EVENT, {
        detail: {
          entityId: "cafe-barista",
          label: "E · Talk to the barista",
        },
      }));
    });

    expect(screen.getByTestId("amble-interact-hint").textContent)
      .toBe("E · Talk to the barista");
  });
});

describe("Amble avatar lifecycle", () => {
  it("offers the default avatar and customization on a first visit", () => {
    const saveAvatar = jest.fn(async () => undefined);

    mockAvatar.mockReturnValue({
      status: "missing",
      avatar: null,
      saving: false,
      error: null,
      refresh: jest.fn(async () => undefined),
      saveAvatar,
    });

    render(<AmbleShell />);

    expect(screen.getByRole("button", { name: "Customize avatar" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Enter town" }));

    expect(saveAvatar).toHaveBeenCalledWith(
      { left: DEFAULT_HALF, right: DEFAULT_HALF },
      expect.any(Function),
    );
  });

  it("keeps the canvas and dialogue owner mounted while editing", async () => {
    render(<AmbleShell />);

    const host = screen.getByTestId("amble-canvas-host");
    const dialogue = screen.getByTestId("test-dialogue-owner");

    fireEvent.click(screen.getByTestId("amble-hud-edit-avatar"));

    expect(screen.getByRole("dialog", { name: "Customize avatar" })).toBeTruthy();
    expect(screen.getByText("Left side")).toBeTruthy();
    expect(screen.getByText("Right side")).toBeTruthy();
    expect(screen.getAllByTestId("amble-avatar-preview")).toHaveLength(1);

    expect(screen.getByTestId("amble-canvas-host")).toBe(host);
    expect(screen.getByTestId("test-dialogue-owner")).toBe(dialogue);
    expect(host.dataset.paused).toBe("true");

    fireEvent.click(screen.getByTestId("amble-creator-cancel"));

    expect(screen.getByTestId("amble-canvas-host")).toBe(host);
    expect(host.dataset.paused).toBe("false");

    fireEvent.click(screen.getByTestId("amble-hud-edit-avatar"));
    fireEvent.click(screen.getByTestId("amble-swatch-left-hair-curly"));

    await act(async () => {
      fireEvent.click(screen.getByTestId("amble-creator-save"));
    });

    expect(screen.queryByTestId("amble-character-creator")).toBeNull();
    expect(screen.getByTestId("amble-canvas-host")).toBe(host);
    expect(screen.getByTestId("test-dialogue-owner")).toBe(dialogue);
  });
});
