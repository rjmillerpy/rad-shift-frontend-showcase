/** Posting a story. */
import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import StoryComposer from "@/components/stories/StoryComposer";
import api from "@/lib/api";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }));
const mockApi = api as unknown as { get: jest.Mock; post: jest.Mock };

beforeEach(() => jest.clearAllMocks());

test("posts text on the chosen background", async () => {
  mockApi.post.mockResolvedValue({ data: {} });
  render(<StoryComposer username="ann" />);
  expect(screen.getByRole("button", { name: "Post story" })).toBeDisabled();
  fireEvent.change(screen.getByLabelText("What's happening?"), { target: { value: " hello " } });
  fireEvent.click(screen.getByLabelText("forest"));
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Post story" })); });
  const form: FormData = mockApi.post.mock.calls[0][1];
  expect(mockApi.post.mock.calls[0][0]).toBe("/stories");
  expect([form.get("text"), form.get("background")]).toEqual(["hello", "forest"]);
  expect(screen.getByRole("status")).toHaveTextContent("It's up for 24 hours.");
  expect(screen.getByLabelText("What's happening?")).toHaveValue("");
});

test("a picture alone is enough", async () => {
  mockApi.post.mockResolvedValue({ data: {} });
  render(<StoryComposer username="ann" />);
  const file = new File(["x"], "pic.png", { type: "image/png" });
  fireEvent.change(screen.getByLabelText("Picture (optional)"), { target: { files: [file] } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Post story" })); });
  expect((mockApi.post.mock.calls[0][1] as FormData).get("image")).toBe(file);
});

test("shows the server's reason when it refuses", async () => {
  mockApi.post.mockRejectedValue({ isAxiosError: true, response: { data: { detail: "You can post up to 20 stories a day" } } });
  render(<StoryComposer username="ann" />);
  fireEvent.change(screen.getByLabelText("What's happening?"), { target: { value: "again" } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Post story" })); });
  expect(screen.getByRole("status")).toHaveTextContent(/20 stories a day|Couldn't post/);
});
