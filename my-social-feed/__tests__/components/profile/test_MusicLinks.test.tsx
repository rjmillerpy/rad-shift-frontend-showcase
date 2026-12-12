/** Music chips and the profile song player: only allowlisted players are framed. */
import React from "react";
import { render, screen } from "@testing-library/react";
import MusicLinks, { isAllowedPlayer, MusicPlayer, PLAYER_SANDBOX } from "@/components/profile/MusicLinks";
import type { MusicLink } from "@/types/music";

const SONG: MusicLink = { service: "spotify", service_name: "Spotify", kind: "track", url: "https://open.spotify.com/track/x",
  embed_url: "https://open.spotify.com/embed/track/x", embed_height: 152 };
const CHIP: MusicLink = { service: "bandcamp", service_name: "Bandcamp", kind: "album", url: "https://a.bandcamp.com/album/b",
  embed_url: null, embed_height: 0 };

test("the song plays in the service's player, sandboxed", () => {
  render(<MusicLinks links={[CHIP]} song={SONG} username="ann" />);
  const frame = screen.getByTitle("ann's profile song on Spotify");
  expect(frame).toHaveAttribute("src", SONG.embed_url);
  expect(frame).toHaveAttribute("sandbox", PLAYER_SANDBOX);
  expect(frame).toHaveAttribute("loading", "lazy");
  expect(frame.style.height).toBe("152px");
});

test("chips open the service in a new tab without the referrer", () => {
  render(<MusicLinks links={[CHIP]} song={null} username="ann" />);
  const chip = screen.getByRole("link", { name: /Bandcamp · Album/ });
  expect(chip).toHaveAttribute("href", CHIP.url);
  expect(chip).toHaveAttribute("rel", "noopener noreferrer nofollow ugc");
  expect(chip).toHaveAttribute("target", "_blank");
});

test.each([
  "https://evil.example/embed",
  "javascript:alert(1)",
  "https://open.spotify.com.evil.example/embed/track/x",
  "https://open.spotify.com/track/x",
])("never frames %s", (url) => {
  expect(isAllowedPlayer(url)).toBe(false);
  const { container } = render(<MusicPlayer link={{ ...SONG, embed_url: url }} title="t" />);
  expect(container.querySelector("iframe")).toBeNull();
});

test("a huge height is capped", () => {
  render(<MusicPlayer link={{ ...SONG, embed_height: 99999 }} title="t" />);
  expect(screen.getByTitle("t").style.height).toBe("500px");
});

test("nothing to show: nothing rendered", () => {
  const { container } = render(<MusicLinks links={[]} song={null} username="ann" />);
  expect(container).toBeEmptyDOMElement();
});
