/** Picking, ordering and saving Top Friends from the people you follow. */
import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import TopFriendsEditor, { MAX_TOP_FRIENDS } from "@/app/profile/customize/TopFriendsEditor";
import api from "@/lib/api";
import { fullText } from "../../../../test-utils/fullText";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn(), put: jest.fn() } }));
const mockApi = api as unknown as { get: jest.Mock; put: jest.Mock };

const person = (username: string) => ({ username, profile_picture_url: null });

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockApi.get.mockResolvedValue({ data: { users: [person("bob"), person("carol")], has_more: false } });
});
afterEach(() => jest.useRealTimers());

async function renderEditor(friends = [person("dave")], onSaved = jest.fn()) {
  render(<TopFriendsEditor friends={friends} onSaved={onSaved} />);
  await act(async () => { jest.runOnlyPendingTimers(); });
  return onSaved;
}

const chosenNames = () =>
  within(screen.getByRole("list", { name: "Your Top Friends" })).getAllByRole("listitem").map((li) => li.textContent?.split("↑")[0]);

test("searches the people you follow as you type", async () => {
  await renderEditor();
  expect(mockApi.get).toHaveBeenCalledWith("/follow/me/following", { params: { q: "" } });
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "ca" } });
  await act(async () => { jest.runOnlyPendingTimers(); });
  expect(mockApi.get).toHaveBeenLastCalledWith("/follow/me/following", { params: { q: "ca" } });
});

test("add, reorder, remove and save in that order", async () => {
  mockApi.put.mockResolvedValue({ data: { top_friends: [person("bob"), person("dave")] } });
  const onSaved = await renderEditor();
  fireEvent.click(screen.getByRole("button", { name: "Add bob" }));
  expect(screen.queryByRole("button", { name: "Add bob" })).toBeNull();
  expect(screen.getByText(fullText("✓ bob (added)"))).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Move bob up" }));
  expect(chosenNames()).toEqual(["bob", "dave"]);
  fireEvent.click(screen.getByRole("button", { name: "Add carol" }));
  fireEvent.click(screen.getByRole("button", { name: "Remove carol" }));
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Save Top Friends" })); });
  expect(mockApi.put).toHaveBeenCalledWith("/profile/me/top-friends", { usernames: ["bob", "dave"] });
  expect(onSaved).toHaveBeenCalledWith([person("bob"), person("dave")]);
  expect(screen.getByRole("status")).toHaveTextContent("Top Friends saved.");
});

test("the ends of the list can't move further", async () => {
  await renderEditor([person("a"), person("b")]);
  expect(screen.getByRole("button", { name: "Move a up" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Move b down" })).toBeDisabled();
});

test("stops at eight", async () => {
  await renderEditor(Array.from({ length: MAX_TOP_FRIENDS }, (_, i) => person(`f${i}`)));
  expect(screen.getByRole("button", { name: "Add bob" })).toBeDisabled();
  expect(screen.getByText(`Top Friends (${MAX_TOP_FRIENDS}/${MAX_TOP_FRIENDS})`)).toBeInTheDocument();
});

test("shows why the server refused the list", async () => {
  mockApi.put.mockRejectedValue({ response: { data: { detail: "Top Friends must be people you follow: dave" } } });
  const onSaved = await renderEditor();
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Save Top Friends" })); });
  expect(onSaved).not.toHaveBeenCalled();
  expect(screen.getByRole("status")).toHaveTextContent("people you follow: dave");
});

test("says when nobody matches, or there are more to find", async () => {
  mockApi.get.mockResolvedValue({ data: { users: [], has_more: false } });
  await renderEditor([]);
  expect(screen.getByText("You don't follow anyone yet.")).toBeInTheDocument();
  expect(screen.getByText(/None yet/)).toBeInTheDocument();
  mockApi.get.mockResolvedValue({ data: { users: [person("bob")], has_more: true } });
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "b" } });
  await act(async () => { jest.runOnlyPendingTimers(); });
  expect(screen.getByText(/type more of the name/)).toBeInTheDocument();
});

test("a failed search says so", async () => {
  mockApi.get.mockRejectedValue(new Error("offline"));
  await renderEditor();
  expect(screen.getByRole("status")).toHaveTextContent("Couldn't load the people you follow.");
});
