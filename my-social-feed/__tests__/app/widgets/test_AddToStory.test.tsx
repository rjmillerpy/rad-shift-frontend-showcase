/** Putting a store widget in your story. */
import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import AddToStory from "@/app/widgets/[id]/AddToStory";
import api from "@/lib/api";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { post: jest.fn() } }));
const mockApi = api as unknown as { post: jest.Mock };

test("posts the widget as a story", async () => {
  mockApi.post.mockResolvedValue({ data: {} });
  render(<AddToStory widgetId={57} accent="#08f" />);
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Add to your story" })); });
  expect((mockApi.post.mock.calls[0][1] as FormData).get("widget_id")).toBe("57");
  expect(screen.getByRole("status")).toHaveTextContent("Added to your story for 24 hours.");
  expect(screen.getByRole("button")).toBeDisabled();
});

test("a refusal can be tried again", async () => {
  mockApi.post.mockRejectedValue(new Error("no"));
  render(<AddToStory widgetId={57} accent="#08f" />);
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Add to your story" })); });
  expect(screen.getByRole("status")).toHaveTextContent("Couldn't add it to your story.");
  expect(screen.getByRole("button")).toBeEnabled();
});
