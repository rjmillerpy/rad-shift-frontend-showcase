/** Uploading or removing a profile banner. */
import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import BannerEditor from "@/app/profile/customize/BannerEditor";
import api from "@/lib/api";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { post: jest.fn(), delete: jest.fn() } }));
const mockApi = api as unknown as { post: jest.Mock; delete: jest.Mock };

const image = () => new File(["x"], "banner.png", { type: "image/png" });

beforeEach(() => jest.clearAllMocks());

test("uploads the chosen image and reports the new banner", async () => {
  mockApi.post.mockResolvedValue({ data: { url: "https://img.example/b.png" } });
  const onChange = jest.fn();
  render(<BannerEditor bannerUrl={null} onChange={onChange} />);
  await act(async () => { fireEvent.change(screen.getByLabelText(/Add a banner/), { target: { files: [image()] } }); });
  expect(mockApi.post).toHaveBeenCalledWith("/profile/me/upload-banner", expect.any(FormData), expect.anything());
  expect(onChange).toHaveBeenCalledWith("https://img.example/b.png");
  expect(screen.getByRole("status")).toHaveTextContent("Banner saved.");
});

test("shows the server's reason when an upload is refused", async () => {
  mockApi.post.mockRejectedValue({ response: { data: { detail: "File is not a readable image" } } });
  const onChange = jest.fn();
  render(<BannerEditor bannerUrl={null} onChange={onChange} />);
  await act(async () => { fireEvent.change(screen.getByLabelText(/Add a banner/), { target: { files: [image()] } }); });
  expect(onChange).not.toHaveBeenCalled();
  expect(screen.getByRole("status")).toHaveTextContent("File is not a readable image");
});

test("no file chosen, nothing sent", async () => {
  render(<BannerEditor bannerUrl={null} onChange={jest.fn()} />);
  await act(async () => { fireEvent.change(screen.getByLabelText(/Add a banner/), { target: { files: [] } }); });
  expect(mockApi.post).not.toHaveBeenCalled();
});

test("removes the current banner", async () => {
  mockApi.delete.mockResolvedValue({ data: {} });
  const onChange = jest.fn();
  render(<BannerEditor bannerUrl="https://img.example/b.png" onChange={onChange} />);
  expect(screen.getByLabelText(/Replace banner/)).toBeInTheDocument();
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Remove banner" })); });
  expect(mockApi.delete).toHaveBeenCalledWith("/profile/me/banner");
  expect(onChange).toHaveBeenCalledWith(null);
});

test("a failed removal keeps the banner and says so", async () => {
  mockApi.delete.mockRejectedValue(new Error("offline"));
  const onChange = jest.fn();
  render(<BannerEditor bannerUrl="https://img.example/b.png" onChange={onChange} />);
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Remove banner" })); });
  expect(onChange).not.toHaveBeenCalled();
  expect(screen.getByRole("status")).toHaveTextContent("Couldn't remove the banner");
});
