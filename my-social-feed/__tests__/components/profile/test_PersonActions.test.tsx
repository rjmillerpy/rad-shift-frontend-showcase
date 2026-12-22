/** Message and block buttons on someone else's profile. */
import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import PersonActions from "@/components/profile/PersonActions";
import api from "@/lib/api";
import { fullText } from "../../../test-utils/fullText";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), delete: jest.fn() } }));
const mockApi = api as unknown as { get: jest.Mock; post: jest.Mock; delete: jest.Mock };

beforeEach(() => {
  jest.resetAllMocks();
  mockApi.post.mockResolvedValue({});
  mockApi.delete.mockResolvedValue({});
});

test("message link, and blocking asks first", async () => {
  mockApi.get.mockResolvedValue({ data: { blocks: [] } });
  await act(async () => { render(<PersonActions username="ann" />); });
  expect(screen.getByRole("link", { name: "Message" })).toHaveAttribute("href", "/messages?to=ann");
  fireEvent.click(screen.getByRole("button", { name: "Block" }));
  expect(mockApi.post).not.toHaveBeenCalled();
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Yes, block" })); });
  expect(mockApi.post).toHaveBeenCalledWith("/blocks/ann");
  expect(screen.getByText(fullText("You blocked ann."))).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Message" })).not.toBeInTheDocument();
});

test("unblock", async () => {
  mockApi.get.mockResolvedValue({ data: { blocks: [{ username: "ann" }] } });
  await act(async () => { render(<PersonActions username="ann" />); });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Unblock" })); });
  expect(mockApi.delete).toHaveBeenCalledWith("/blocks/ann");
  expect(screen.getByRole("button", { name: "Block" })).toBeInTheDocument();
});
