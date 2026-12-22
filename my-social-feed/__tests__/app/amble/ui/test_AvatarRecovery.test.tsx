/** @jest-environment jsdom */

import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import AmbleShell from "@/app/amble/ui/AmbleShell";
import { DEFAULT_HALF } from "@/app/amble/character/constants";
import { ambleGet, amblePut } from "@/app/amble/lib/api";
import {
  readerFeed,
  _resetReaderFeedForTests,
} from "@/app/amble/systems/feedSlots";
import api from "@/lib/api";

jest.mock("@/app/amble/lib/api", () => ({
  ambleGet: jest.fn(),
  amblePut: jest.fn(),
}));

jest.mock("@/lib/api", () => ({ get: jest.fn() }));
jest.mock("@/app/amble/ui/AmbleGameView", () => () => null);
jest.mock("@/app/amble/character/AvatarPreview", () => () => null);

const ready = { exists: true, avatar: { left: DEFAULT_HALF, right: DEFAULT_HALF } };
const get = ambleGet as jest.Mock;
const put = amblePut as jest.Mock;

beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
  _resetReaderFeedForTests();
  localStorage.clear();
});

test("retry loads the avatar again", async () => {
  get.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(ready);

  render(<AmbleShell />);

  fireEvent.click(await screen.findByRole("button", { name: "Retry" }));

  expect(await screen.findByTestId("amble-shell-world")).toBeTruthy();
  expect(get).toHaveBeenCalledTimes(2);
});

test.each([true, false])("failed save preserves the draft, existing avatar %p", async (exists) => {
  const draft = {
    left: { ...DEFAULT_HALF, hairstyle: "curly" },
    right: DEFAULT_HALF,
  };

  get.mockResolvedValue(exists ? ready : { exists: false, avatar: null });

  put
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce({ exists: true, avatar: draft });

  render(<AmbleShell />);

  if (exists) {
    fireEvent.click(await screen.findByTestId("amble-hud-edit-avatar"));
  } else {
    fireEvent.click(await screen.findByRole("button", {
      name: "Customize avatar",
    }));
  }

  expect(await screen.findByRole("dialog", {
    name: "Customize avatar",
  })).toBeTruthy();

  fireEvent.click(await screen.findByTestId("amble-swatch-left-hair-curly"));
  fireEvent.click(screen.getByTestId("amble-creator-save"));

  expect((await screen.findByRole("alert")).textContent).toMatch(/could not save/i);
  expect(screen.getByTestId("amble-swatch-left-hair-curly").getAttribute("aria-pressed")).toBe("true");
  expect(put).toHaveBeenNthCalledWith(1, "/amble/avatar", { avatar: draft });
  expect(screen.getByTestId("amble-creator-save")).toBeEnabled();

  fireEvent.click(screen.getByTestId("amble-creator-save"));

  await waitFor(() => {
    expect(screen.queryByTestId("amble-character-creator")).not.toBeInTheDocument();
  });

  expect(await screen.findByTestId("amble-shell-world")).toBeTruthy();
  expect(put).toHaveBeenCalledTimes(2);
  expect(put).toHaveBeenNthCalledWith(2, "/amble/avatar", { avatar: draft });
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("leaving Amble ends the reader feed visit", async () => {
  localStorage.setItem("token", "reader");
  _resetReaderFeedForTests();

  get.mockResolvedValue(ready);
  (api.get as jest.Mock).mockResolvedValue({ data: { posts: [] } });

  const shell = render(<AmbleShell />);

  await screen.findByTestId("amble-shell-world");
  await readerFeed(8);
  await readerFeed(8);

  expect(api.get).toHaveBeenCalledTimes(1);

  shell.unmount();

  await readerFeed(8);

  expect(api.get).toHaveBeenCalledTimes(2);
});
