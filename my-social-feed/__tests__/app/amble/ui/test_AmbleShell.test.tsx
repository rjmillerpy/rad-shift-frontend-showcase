import React from "react";
import { act, render, screen, fireEvent, waitFor } from "@testing-library/react";
import { DEFAULT_HALF } from "@/app/amble/character/constants";
import type { Avatar } from "@/app/amble/data/schema";
import { useAvatar } from "@/app/amble/hooks/useAvatar";
import AmbleShell from "@/app/amble/ui/AmbleShell";

// Stub the game view so we don't boot Phaser here.
jest.mock("@/app/amble/ui/AmbleGameView", () => ({
  __esModule: true,
  default: ({ paused }: { paused?: boolean }) => (
    <div data-testid="amble-game-view" data-paused={String(paused)} />
  ),
}));

jest.mock("@/app/amble/hooks/useAvatar", () => ({
  useAvatar: jest.fn(),
}));

const useAvatarMock = jest.mocked(useAvatar);
const AVATAR = { left: DEFAULT_HALF, right: DEFAULT_HALF };

function stateFor(overrides: Partial<ReturnType<typeof baseState>>) {
  return { ...baseState(), ...overrides };
}

function baseState() {
  return {
    status: "loading" as "loading" | "missing" | "ready" | "error",
    avatar: null as typeof AVATAR | null,
    error: null as string | null,
    saving: false,
    saveAvatar: jest.fn(),
    refresh: jest.fn(),
  };
}

beforeEach(() => {
  useAvatarMock.mockReset();
});

describe("AmbleShell — status routing", () => {
  it.each<[string, Partial<ReturnType<typeof baseState>>, string]>([
    ["loading", { status: "loading" }, "amble-shell-loading"],
    ["error", { status: "error", error: "boom" }, "amble-shell-error"],
    ["missing", { status: "missing" }, "amble-first-visit"],
  ])("renders the %s state", (_name, overrides, testid) => {
    useAvatarMock.mockReturnValue(stateFor(overrides));
    render(<AmbleShell />);
    expect(screen.getByTestId(testid)).toBeInTheDocument();
  });

  it("offers entry or customization before opening the first-visit creator", () => {
    useAvatarMock.mockReturnValue(stateFor({ status: "missing" }));
    render(<AmbleShell />);

    expect(screen.getByRole("button", { name: "Enter town" })).toBeEnabled();
    expect(screen.queryByTestId("amble-character-creator")).not.toBeInTheDocument();
    expect(screen.queryByTestId("amble-shell-world")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Customize avatar" }));

    expect(screen.getByRole("dialog", { name: "Customize avatar" })).toBeInTheDocument();
    expect(screen.getByTestId("amble-character-creator")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("amble-creator-cancel"));

    expect(screen.queryByTestId("amble-character-creator")).not.toBeInTheDocument();
    expect(screen.getByTestId("amble-first-visit")).toBeInTheDocument();
  });

  it("renders the game world + HUD when ready", () => {
    useAvatarMock.mockReturnValue(stateFor({ status: "ready", avatar: AVATAR }));
    render(<AmbleShell />);
    expect(screen.getByTestId("amble-shell-world")).toBeInTheDocument();
    expect(screen.getByTestId("amble-game-view")).toBeInTheDocument();
    expect(screen.getByTestId("amble-hud")).toBeInTheDocument();
  });
});

describe("AmbleShell — edit avatar (CHAR-06)", () => {
  it("opens the creator when HUD edit is clicked, and closes it on cancel", () => {
    useAvatarMock.mockReturnValue(stateFor({ status: "ready", avatar: AVATAR }));
    render(<AmbleShell />);
    fireEvent.click(screen.getByTestId("amble-hud-edit-avatar"));
    expect(screen.getByTestId("amble-character-creator")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("amble-creator-cancel"));
    expect(screen.queryByTestId("amble-character-creator")).not.toBeInTheDocument();
    expect(screen.getByTestId("amble-shell-world")).toBeInTheDocument();
  });

  it("closes the creator after a successful save", async () => {
    const saveAvatar = jest.fn(async (_avatar: Avatar, onSaved?: () => void) => {
      onSaved?.();
    });
    useAvatarMock.mockReturnValue(stateFor({ status: "ready", avatar: AVATAR, saveAvatar }));
    render(<AmbleShell />);
    fireEvent.click(screen.getByTestId("amble-hud-edit-avatar"));
    fireEvent.click(screen.getByTestId("amble-creator-save"));

    await waitFor(() =>
      expect(saveAvatar).toHaveBeenCalledWith(AVATAR, expect.any(Function))
    );
    await waitFor(() =>
      expect(screen.queryByTestId("amble-character-creator")).not.toBeInTheDocument()
    );
    expect(screen.getByTestId("amble-shell-world")).toBeInTheDocument();
  });

  it("keeps the creator open and displays the error when save finishes without confirmation", async () => {
    const saveAvatar = jest.fn().mockResolvedValue(undefined);
    const state = stateFor({ status: "ready", avatar: AVATAR, saveAvatar });
    useAvatarMock.mockReturnValue(state);
    const { rerender } = render(<AmbleShell />);
    const world = screen.getByTestId("amble-shell-world");
    const game = screen.getByTestId("amble-game-view");

    fireEvent.click(screen.getByTestId("amble-hud-edit-avatar"));

    await act(async () => {
      fireEvent.click(screen.getByTestId("amble-creator-save"));
    });

    expect(saveAvatar).toHaveBeenCalledWith(AVATAR, expect.any(Function));
    expect(screen.getByTestId("amble-character-creator")).toBeInTheDocument();

    useAvatarMock.mockReturnValue({
      ...state,
      error: "Could not save your avatar",
    });
    rerender(<AmbleShell />);

    expect(screen.getByTestId("amble-character-creator")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Could not save your avatar");
    expect(screen.getByTestId("amble-creator-save")).toBeEnabled();
    expect(screen.getByTestId("amble-shell-world")).toBe(world);
    expect(screen.getByTestId("amble-game-view")).toBe(game);
    expect(game).toHaveAttribute("data-paused", "true");
  });
});
