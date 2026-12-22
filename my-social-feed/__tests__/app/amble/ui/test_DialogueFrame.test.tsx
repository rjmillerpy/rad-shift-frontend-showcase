/** @jest-environment jsdom */

import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import api from "@/lib/api";
import DialogueFrame from "@/app/amble/ui/DialogueFrame";
import {
  DIALOGUE_CLOSE_EVENT,
  DIALOGUE_OPEN_EVENT,
  INTERACT_EVENT,
  MODE_OPEN_EVENT,
} from "@/app/amble/data/constants";
import type { EntityAnchor } from "@/app/amble/data/schema";
import { registerHandler } from "@/app/amble/systems/handlers";
import { TOWN } from "@/app/amble/data/town";
import { serveStubContent } from "../_serveStubContent";
import { todaysCase } from "@/app/detective/caseStore";
import { localDay } from "@/components/feedMode/seeded";
import { _resetReaderFeedForTests } from "@/app/amble/systems/feedSlots";
import type { Post } from "@/types/post";
import { moreAction } from "../../../../test-utils/postToolbar";

jest.mock("@/lib/api");

jest.mock("next/navigation", () => ({
  ...jest.requireActual("next/navigation"),
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
}));

jest.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ token: window.localStorage.getItem("token") }),
}));

const CORPUS = Object.entries(TOWN.stubPosts);
const WANDERER = TOWN.stubPosts.wanderer.map((post) => `@${post.author}`);
const LAST = WANDERER[WANDERER.length - 1];
const [SINGLE_ID, [SINGLE]] = CORPUS.find(([, posts]) => posts.length === 1)!;
const [OTHER_ID, [OTHER]] = CORPUS.find(([id]) => id !== "wanderer")!;

const LATENCY_MS = 120;

const anchor = (
  id: string,
  type: EntityAnchor["type"] = "npc",
): EntityAnchor => ({
  id,
  type,
  position: { tileX: 0, tileY: 0 },
});

const interact = (entity: EntityAnchor) =>
  act(() => {
    window.dispatchEvent(new CustomEvent(INTERACT_EVENT, { detail: { entity } }));
  });

const advance = (ms: number = LATENCY_MS) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });

const press = (key: string) => {
  const target = document.activeElement ?? document.body;
  return fireEvent.keyDown(target, { key });
};

const open = async (entity: EntityAnchor) => {
  interact(entity);
  await advance();
};

const speaker = () => screen.getByTestId("amble-dialogue-speaker").textContent;
const hint = () => screen.getByTestId("amble-dialogue-hint").textContent;

describe("DialogueFrame", () => {
  const onOpen = jest.fn();
  const onClose = jest.fn();

  beforeEach(() => {
    jest.useFakeTimers();
    localStorage.clear();
    localStorage.setItem("token", "reader");
    _resetReaderFeedForTests();
    jest.mocked(api.get).mockReset();
    serveStubContent();
    onOpen.mockClear();
    onClose.mockClear();
    window.addEventListener(DIALOGUE_OPEN_EVENT, onOpen);
    window.addEventListener(DIALOGUE_CLOSE_EVENT, onClose);
  });

  afterEach(() => {
    window.removeEventListener(DIALOGUE_OPEN_EVENT, onOpen);
    window.removeEventListener(DIALOGUE_CLOSE_EVENT, onClose);
    _resetReaderFeedForTests();
    localStorage.clear();
    jest.useRealTimers();
  });

  it("stays hidden until an interact event names an entity", () => {
    render(<DialogueFrame />);

    act(() => {
      window.dispatchEvent(new CustomEvent(INTERACT_EVENT));
      window.dispatchEvent(new CustomEvent(INTERACT_EVENT, { detail: {} }));
    });

    expect(screen.queryByTestId("amble-dialogue-frame")).not.toBeInTheDocument();
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("opens in a loading state and announces it, then shows the content", async () => {
    render(<DialogueFrame />);
    interact(anchor(SINGLE_ID, "object"));

    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("amble-dialogue-loading")).toHaveTextContent("Loading…");
    expect(hint()).toBe("Enter / Esc to close");

    await advance();

    expect(screen.queryByTestId("amble-dialogue-loading")).not.toBeInTheDocument();
    expect(speaker()).toBe(`@${SINGLE.author}`);
    expect(screen.getByTestId("amble-dialogue-post-text")).toHaveTextContent(SINGLE.text);
    expect(screen.getByTestId("amble-dialogue-post-timestamp")).toHaveTextContent("2023");

    const like = moreAction("Like");

    expect(like).toHaveAttribute("data-testid", "amble-engagement-like");
    expect(like).toHaveTextContent(/^like$/); // a zero count isn't shown
    expect(like).toHaveAttribute("aria-pressed", "false");

    expect(hint()).toBe("Enter / Esc to close");
  });

  it("shows a handler's line for an entity with a specific handler", async () => {
    render(<DialogueFrame />);
    await open(anchor("train-station", "building"));

    expect(speaker()).toBe("Station Attendant");
    expect(screen.getByTestId("amble-dialogue-text")).toHaveTextContent("Line's not running yet");
    expect(hint()).toBe("Enter / Esc to close");
  });

  it.each([
    ["npc", "…", "They give a small wave and keep to themselves today."],
    ["sign", "Sign", "The board is empty — nothing new posted yet."],
    ["building", "You look inside", "It's quiet today. Nobody's around."],
    ["object", "You look closer", "Nothing much to see right now."],
  ] as const)("shows the %s empty state when the entity has no content", async (type, who, text) => {
    render(<DialogueFrame />);
    await open(anchor(`nothing-bound-${type}`, type));

    expect(speaker()).toBe(who);
    expect(screen.getByTestId("amble-dialogue-empty")).toHaveTextContent(text);
    expect(screen.queryByTestId("amble-engagement-bar")).not.toBeInTheDocument();
  });

  it("shows the error state when resolving the interaction throws", async () => {
    registerHandler("broken-entity", () => {
      throw new Error("handler blew up");
    });

    render(<DialogueFrame />);
    await open(anchor("broken-entity"));

    const error = screen.getByTestId("amble-dialogue-error");

    expect(error).toHaveAttribute("role", "alert");
    expect(error).toHaveTextContent("Lost the signal");
    expect(error).toHaveTextContent("Couldn't load this part of town.");
    expect(error).not.toHaveTextContent("handler blew up");
    expect(within(error).getByRole("button", { name: "Retry" })).toBeEnabled();
    expect(screen.queryByTestId("amble-dialogue-empty")).not.toBeInTheDocument();

    press("Enter");

    expect(screen.queryByTestId("amble-dialogue-frame")).not.toBeInTheDocument();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("retries the failed interaction and displays the recovered content", async () => {
    const handler = jest.fn()
      .mockImplementationOnce(() => {
        throw new Error("temporary failure");
      })
      .mockReturnValue({ speaker: "Neighbour", text: "Back again." });

    registerHandler("retry-entity", handler);

    render(<DialogueFrame />);
    await open(anchor("retry-entity"));

    expect(screen.getByRole("alert")).toHaveTextContent("Couldn't load this part of town.");
    expect(handler).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await advance();

    expect(handler).toHaveBeenCalledTimes(2);
    expect(handler).toHaveBeenLastCalledWith(anchor("retry-entity"));
    expect(screen.queryByTestId("amble-dialogue-error")).not.toBeInTheDocument();
    expect(speaker()).toBe("Neighbour");
    expect(screen.getByTestId("amble-dialogue-text")).toHaveTextContent("Back again.");
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("advances with Space while there is a next cursor, and not after", async () => {
    render(<DialogueFrame />);
    await open(anchor("wanderer"));

    expect(speaker()).toBe(WANDERER[0]);
    expect(hint()).toBe("Space for nextEnter / Esc to close");
    expect(screen.getByRole("region", { name: "Reading area" })).toHaveFocus();

    press(" ");

    expect(screen.getByTestId("amble-dialogue-loading")).toBeInTheDocument();

    await advance();

    expect(speaker()).toBe(WANDERER[1]);

    for (const author of WANDERER.slice(2)) {
      press(" ");
      await advance();
      expect(speaker()).toBe(author);
    }

    expect(hint()).toBe("Enter / Esc to close");

    press(" ");

    expect(screen.queryByTestId("amble-dialogue-loading")).not.toBeInTheDocument();

    await advance();

    expect(speaker()).toBe(LAST);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it.each(["Enter", "Escape"])("closes on %s and announces it", async (closeKey) => {
    render(<DialogueFrame />);
    await open(anchor("wanderer"));

    press("a");

    expect(screen.getByTestId("amble-dialogue-frame")).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();

    press(closeKey);

    expect(screen.queryByTestId("amble-dialogue-frame")).not.toBeInTheDocument();
    expect(onClose).toHaveBeenCalledTimes(1);

    press(closeKey);

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("stays closed when closed mid-load, even after the content arrives", async () => {
    render(<DialogueFrame />);
    interact(anchor("wanderer"));

    expect(screen.getByTestId("amble-dialogue-loading")).toBeInTheDocument();

    press("Escape");

    expect(screen.queryByTestId("amble-dialogue-frame")).not.toBeInTheDocument();

    await advance();

    expect(screen.queryByTestId("amble-dialogue-frame")).not.toBeInTheDocument();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("remembers the cursor per entity so re-interacting shows the next post", async () => {
    render(<DialogueFrame />);
    await open(anchor("wanderer"));

    expect(speaker()).toBe(WANDERER[0]);
    press("Enter");

    await open(anchor(OTHER_ID, "sign"));

    expect(screen.getByTestId("amble-dialogue-post-text")).toHaveTextContent(OTHER.text);
    press("Enter");

    for (const author of WANDERER.slice(1)) {
      await open(anchor("wanderer"));
      expect(speaker()).toBe(author);
      press("Enter");
    }

    await open(anchor("wanderer"));

    expect(speaker()).toBe(WANDERER[0]);
    expect(onOpen).toHaveBeenCalledTimes(WANDERER.length + 2);
    expect(onClose).toHaveBeenCalledTimes(WANDERER.length + 1);
  });

  it("drops a slow response for an entity the player has moved on from", async () => {
    render(<DialogueFrame />);
    interact(anchor(SINGLE_ID, "object"));

    await advance(50);

    interact(anchor("wanderer"));

    await advance(LATENCY_MS - 50);

    expect(screen.getByTestId("amble-dialogue-loading")).toBeInTheDocument();

    await advance(50);

    expect(speaker()).toBe(WANDERER[0]);
  });

  it("stops listening once unmounted", () => {
    const { unmount } = render(<DialogueFrame />);

    unmount();
    interact(anchor("wanderer"));
    press("Enter");

    expect(onOpen).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(jest.getTimerCount()).toBe(0);
  });

  it("covers a post with a content warning until the reader asks, and labels AI posts", async () => {
    (api.get as jest.Mock).mockResolvedValue({
      data: {
        entity_id: "warned-npc",
        posts: [{
          id: 77,
          author: "teller",
          text: "Hidden words",
          unix_timestamp: 1700000000,
          content_warning: "spiders",
          ai_label: "author",
          community_note: { id: 1, text: "Needs context.", source_url: null },
        }],
        next_cursor: null,
        empty: false,
      },
    });

    render(<DialogueFrame />);
    await open(anchor("warned-npc"));

    expect(screen.getByRole("note")).toHaveTextContent("content warning: spiders");
    expect(screen.queryByTestId("amble-dialogue-post-text")).not.toBeInTheDocument();
    expect(screen.queryByText("Hidden words")).not.toBeInTheDocument();
    expect(screen.queryByText(/Needs context\./)).not.toBeInTheDocument();
    expect(screen.getByText(/AI-generated/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Show post" }));

    expect(screen.getByTestId("amble-dialogue-post-text")).toHaveTextContent("Hidden words");
    expect(screen.getByText(/Needs context\./)).toBeInTheDocument();
  });

  describe("at a venue", () => {
    const [VENUE] = TOWN.venues;
    const onMode = jest.fn();

    beforeEach(() => {
      onMode.mockClear();
      window.addEventListener(MODE_OPEN_EVENT, onMode);
    });

    afterEach(() => {
      window.removeEventListener(MODE_OPEN_EVENT, onMode);
    });

    it("says the venue's line and offers its mode", async () => {
      render(<DialogueFrame />);
      await open(anchor(VENUE.entityId, "object"));

      expect(speaker()).toBe(VENUE.speaker);
      expect(screen.getByTestId("amble-dialogue-text")).toHaveTextContent(VENUE.line);
      expect(screen.getByTestId("amble-venue-enter")).toHaveTextContent(VENUE.action);
      expect(hint()).toBe(`Enter to ${VENUE.action.toLowerCase()} · Esc to leave`);
    });

    it("opens the mode on Enter, leaving the avatar still for the overlay", async () => {
      render(<DialogueFrame />);
      await open(anchor(VENUE.entityId, "object"));

      press("Enter");

      expect(onMode).toHaveBeenCalledTimes(1);
      expect((onMode.mock.calls[0][0] as CustomEvent).detail).toEqual({ mode: VENUE.mode });
      expect(screen.queryByTestId("amble-dialogue-frame")).not.toBeInTheDocument();
      expect(onClose).not.toHaveBeenCalled();
    });

    it("opens the mode from the button too, and Escape just leaves", async () => {
      render(<DialogueFrame />);
      await open(anchor(VENUE.entityId, "object"));

      fireEvent.click(screen.getByTestId("amble-venue-enter"));

      expect(onMode).toHaveBeenCalledTimes(1);

      await open(anchor(VENUE.entityId, "object"));

      press("Escape");

      expect(onMode).toHaveBeenCalledTimes(1);
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  const DETECTIVE = TOWN.detective;

  (DETECTIVE ? describe : describe.skip)("with today's case", () => {
    const feedPost = (id: number, username: string): Post => ({
      id,
      username,
      text: `said ${id}`,
      unix_timestamp: 1,
      likes: 0,
      reposts: 0,
      shares: 0,
      saves: 0,
      laughs: 0,
      saved_by_me: false,
    });

    beforeEach(() => {
      const posts = [
        feedPost(1, "a"),
        feedPost(2, "b"),
        feedPost(3, "c"),
        feedPost(4, "a"),
        feedPost(5, "b"),
        feedPost(6, "c"),
      ];

      todaysCase(posts, localDay(new Date()));
      jest.mocked(api.get).mockResolvedValue({ data: { posts } });
    });

    it("lets a townsperson stand in for a suspect, and takes an accusation", async () => {
      const state = todaysCase([], localDay(new Date()))!;
      const witness = DETECTIVE!.witnesses[0].entityId;
      const suspect = state.case.suspects[0];

      render(<DialogueFrame />);
      await open(anchor(witness, "npc"));

      expect(speaker()).toBe(`@${suspect}, a suspect in ${state.case.title}`);
      expect(screen.getByTestId("amble-case-verdict")).toHaveTextContent("who wrote it?");

      fireEvent.click(screen.getByTestId("amble-accuse"));

      expect(screen.getByTestId("amble-case-verdict")).toHaveTextContent(
        suspect === state.case.culprit
          ? `case closed: it was @${suspect}.`
          : `not @${suspect}. keep looking.`,
      );

      expect(screen.getByTestId("amble-accuse")).toBeDisabled();
    });

    it("briefs the reader at the desk", async () => {
      const state = todaysCase([], localDay(new Date()))!;

      render(<DialogueFrame />);
      await open(anchor(DETECTIVE!.deskId, "object"));

      const brief = screen.getByTestId("amble-venue-brief");

      expect(brief).toHaveTextContent(state.case.title.toLowerCase()) // the case title is site-made, so lower case;
      expect(brief).toHaveTextContent(
        `@${state.case.suspects[0]} is ${DETECTIVE!.witnesses[0].where}.`,
      );

      expect(screen.getByTestId("amble-venue-enter")).toHaveTextContent("Detective");
    });
  });

  const SLOT = Object.entries(TOWN.feedSlots)[0];

  (SLOT ? describe : describe.skip)("at a feed slot", () => {
    beforeEach(() => {
      _resetReaderFeedForTests();
      jest.mocked(api.get).mockReset();
    });

    it("shows the reader's own post for that place in the feed", async () => {
      const [id, place] = SLOT!;

      const posts = Array.from({ length: place + 1 }, (_, i) => ({
        id: i + 1,
        username: `p${i}`,
        text: `feed post ${i}`,
        unix_timestamp: 1,
      }));

      jest.mocked(api.get).mockResolvedValue({ data: { posts } });

      render(<DialogueFrame />);
      await open(anchor(id, "object"));

      expect(screen.getByTestId("amble-dialogue-post-text"))
        .toHaveTextContent(`feed post ${place}`);
    });

    it("shows a blank wall past the end of the feed", async () => {
      jest.mocked(api.get).mockResolvedValue({ data: { posts: [] } });

      render(<DialogueFrame />);
      await open(anchor(SLOT![0], "object"));

      expect(screen.getByTestId("amble-dialogue-empty"))
        .toHaveTextContent("Nothing scratched here yet.");
    });
  });
});
