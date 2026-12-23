/** @jest-environment jsdom */
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { room } from "../test-utils/favourTown";
import { ROOM_EVENT, daily, visitRoom } from "../systems/favours";
import DialogueFrame from "../ui/DialogueFrame";

jest.mock("../data/town", () => jest.requireActual("../test-utils/favourTown"));
jest.mock("../systems/feedSlots", () => ({
  readerAccount: () => "sam",
  subscribeToReader: () => () => {},
}));
jest.mock("../ui/EngagementBar", () => ({
  EngagementProvider: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock("../ui/Panel", () => function TestPanel({ children, onShortcut }: {
  children: React.ReactNode;
  onShortcut: React.KeyboardEventHandler<HTMLDialogElement>;
}) {
  return <dialog open onKeyDown={onShortcut}>{children}</dialog>;
});

test("room choices work with Enter and Space without triggering reader shortcuts", async () => {
  localStorage.clear();
  const user = userEvent.setup();
  const date = new Date(2026, 5, 1);
  if (daily(date).kind !== "room") date.setDate(2);
  visitRoom(room, date);
  const visit = visitRoom(room, date)!.visit!;
  render(<DialogueFrame />);
  act(() => {
    window.dispatchEvent(new CustomEvent(ROOM_EVENT, { detail: visit }));
  });

  const button = (name: string) => screen.getByRole("button", { name });
  for (const name of ["the plant?", "the books?", "the lamp?", "just chat", "tell me"]) {
    expect(button(name)).toBeTruthy();
  }
  button("hint").focus();
  await user.keyboard("{Enter}");
  expect(screen.getByText(/peek at the/)).toBeTruthy();
  button("tell me").focus();
  await user.keyboard(" ");
  expect(screen.getByRole("status").textContent).toContain(visit.moved);
  button("just here for coffee").focus();
  await user.keyboard("{Enter}");
  expect(screen.queryByRole("dialog")).toBeNull();
});
