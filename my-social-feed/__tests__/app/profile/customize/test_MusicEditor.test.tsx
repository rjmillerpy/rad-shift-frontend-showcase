/** Adding music links, picking a profile song, saving. */
import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import MusicEditor from "@/app/profile/customize/MusicEditor";
import api from "@/lib/api";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn() } }));
const mockApi = api as unknown as { get: jest.Mock; post: jest.Mock; put: jest.Mock };

const SC = { service: "soundcloud", service_name: "SoundCloud", kind: "profile", url: "https://soundcloud.com/a", embed_url: null, embed_height: 0 };
const SONG = { service: "deezer", service_name: "Deezer", kind: "track", url: "https://www.deezer.com/track/1",
  embed_url: "https://widget.deezer.com/widget/auto/track/1", embed_height: 150 };

beforeEach(() => {
  jest.resetAllMocks();
  mockApi.get.mockResolvedValue({ data: { links: [], song: null } });
});

async function setup(onSaved = jest.fn()) {
  await act(async () => { render(<MusicEditor onSaved={onSaved} />); });
  return onSaved;
}

test("add a link, pick a song, save", async () => {
  const onSaved = await setup();
  mockApi.post.mockResolvedValueOnce({ data: SC }).mockResolvedValueOnce({ data: SONG });
  fireEvent.change(screen.getByLabelText("Music link"), { target: { value: "soundcloud.com/a" } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Add link" })); });
  expect(screen.getByText(/SoundCloud · profile/)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(/Profile song/), { target: { value: SONG.url } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Use as song" })); });
  expect(screen.getByTitle("Your profile song on Deezer")).toBeInTheDocument();
  mockApi.put.mockResolvedValue({ data: { links: [SC], song: SONG } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Save music" })); });
  expect(mockApi.put).toHaveBeenCalledWith("/profile/me/music", { links: [SC.url], song: SONG.url });
  expect(onSaved).toHaveBeenCalledWith([SC], SONG);
  expect(screen.getByRole("status")).toHaveTextContent("Music saved.");
});

test("an unknown link says which services work", async () => {
  await setup();
  mockApi.post.mockRejectedValue(new Error("422"));
  fireEvent.change(screen.getByLabelText("Music link"), { target: { value: "https://evil.example" } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Add link" })); });
  expect(screen.getByRole("status")).toHaveTextContent(/Spotify, Apple Music, YouTube Music, SoundCloud/);
});

test("a link without a player can't be the song", async () => {
  await setup();
  mockApi.post.mockResolvedValue({ data: SC });
  fireEvent.change(screen.getByLabelText(/Profile song/), { target: { value: SC.url } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Use as song" })); });
  expect(screen.queryByTitle(/profile song/)).toBeNull();
  expect(screen.getByRole("status")).toHaveTextContent("SoundCloud has no player we can show");
});

test("remove a link", async () => {
  mockApi.get.mockResolvedValue({ data: { links: [SC], song: null } });
  await setup();
  fireEvent.click(screen.getByRole("button", { name: "Remove SoundCloud profile link" }));
  expect(screen.queryByText(/SoundCloud · profile/)).toBeNull();
});
