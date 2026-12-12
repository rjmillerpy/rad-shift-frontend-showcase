/** The stories button on a profile. */
import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import StoryRing from "@/components/stories/StoryRing";
import api from "@/lib/api";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }));
const mockApi = api as unknown as { get: jest.Mock; post: jest.Mock };

test("hidden with no stories", () => {
  const { container } = render(<StoryRing username="ann" count={0} seen={false} />);
  expect(container).toBeEmptyDOMElement();
});

test("says whether there's something new, and opens the viewer", async () => {
  mockApi.get.mockResolvedValue({ data: { stories: [] } });
  render(<StoryRing username="ann" count={2} seen={false} />);
  const ring = screen.getByRole("button", { name: "View ann's stories, 2 stories, new" });
  await act(async () => { fireEvent.click(ring); });
  expect(screen.getByRole("dialog", { name: "ann's stories" })).toBeInTheDocument();
});

test("all seen", () => {
  render(<StoryRing username="ann" count={1} seen />);
  expect(screen.getByRole("button", { name: "View ann's stories, 1 story, all seen" })).toBeInTheDocument();
});
