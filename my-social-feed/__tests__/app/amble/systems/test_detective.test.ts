/** @jest-environment jsdom */

import api from "@/lib/api";
import {
  caseForTown,
  deskBrief,
  statementText,
  suspectAt,
} from "@/app/amble/systems/detective";
import { _resetReaderFeedForTests } from "@/app/amble/systems/feedSlots";
import { API_TIMEOUT_MS } from "@/app/amble/data/constants";
import { todaysCase } from "@/app/detective/caseStore";
import type { TownDetective } from "@/app/amble/data/townTypes";
import type { Post } from "@/types/post";

jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: { get: jest.fn() },
}));

const mockedApi = api as jest.Mocked<typeof api>;

const DAY = "2026-12-04";

const post = (id: number, username: string): Post => ({
  id,
  username,
  text: `post ${id}`,
  unix_timestamp: 1_700_000_000 + id,
  likes: 0,
  reposts: 0,
  saves: 0,
  shares: 0,
  laughs: 0,
  liked_by_me: false,
  reposted_by_me: false,
  saved_by_me: false,
});

const FEED = [
  post(1, "a"),
  post(2, "b"),
  post(3, "c"),
  post(4, "a"),
];

const TOWN_DETECTIVE: TownDetective = {
  deskId: "desk",
  witnesses: [
    { entityId: "w1", where: "at one" },
    { entityId: "w2", where: "at two" },
    { entityId: "w3", where: "at three" },
  ],
};

const config = {
  params: { offset: 0, limit: 30 },
  timeout: API_TIMEOUT_MS,
  seenAccount: "reader",
};

beforeEach(() => {
  mockedApi.get.mockReset();
  _resetReaderFeedForTests();
  localStorage.clear();
  localStorage.setItem("token", "reader");
});

afterEach(() => {
  _resetReaderFeedForTests();
  localStorage.clear();
});

describe("caseForTown", () => {
  it("draws today's case from the reader's feed once, then keeps it", async () => {
    mockedApi.get.mockResolvedValue({ data: { posts: FEED } });

    const first = await caseForTown(DAY);

    expect(first).not.toBeNull();
    expect(mockedApi.get).toHaveBeenCalledWith("/posts/algo", config);
    expect(await caseForTown(DAY)).toEqual(first);
    expect(mockedApi.get).toHaveBeenCalledTimes(1);
  });

  it("uses the case the Detective tab already drew", async () => {
    const drawn = todaysCase(FEED, DAY);

    expect(drawn).not.toBeNull();
    mockedApi.get.mockResolvedValue({ data: { posts: FEED } });

    expect(await caseForTown(DAY)).toEqual(drawn);
    expect(mockedApi.get).toHaveBeenCalledTimes(1);
    expect(mockedApi.get).toHaveBeenCalledWith("/posts/algo", config);
  });

  it("is null when the feed is too quiet", async () => {
    mockedApi.get.mockResolvedValue({
      data: { posts: [post(1, "a")] },
    });

    expect(await caseForTown(DAY)).toBeNull();
  });

  it("rebinds saved evidence and statements to current safety metadata", async () => {
    const drawn = todaysCase(FEED, DAY)!;

    const current = FEED.map((row) => ({
      ...row,
      text: `Current ${row.id}`,
      content_warning: "Spoilers",
      ai_label: "moderator" as const,
      community_note: {
        id: row.id,
        text: `Context ${row.id}`,
        source_url: null,
      },
    }));

    mockedApi.get.mockResolvedValue({ data: { posts: current } });

    const state = await caseForTown(DAY);

    expect(state).not.toBeNull();
    expect(state!.case.suspects).toEqual(drawn.case.suspects);
    expect(state!.case.mystery).toEqual(
      current.find((row) => row.id === drawn.case.mystery.id),
    );

    for (const rows of Object.values(state!.case.statements)) {
      for (const row of rows) {
        expect(row).toEqual(current.find((item) => item.id === row.id));
      }
    }
  });

  it("rejects saved evidence absent from the current reader's feed", async () => {
    const drawn = todaysCase(FEED, DAY)!;

    mockedApi.get.mockResolvedValue({
      data: {
        posts: FEED.filter((row) => row.id !== drawn.case.mystery.id),
      },
    });

    await expect(caseForTown(DAY))
      .rejects.toThrow("The saved case is unavailable for this reader.");
  });

  it("rejects saved evidence whose author changed", async () => {
    const drawn = todaysCase(FEED, DAY)!;

    mockedApi.get.mockResolvedValue({
      data: {
        posts: FEED.map((row) => row.id === drawn.case.mystery.id
          ? { ...row, username: "another-person" }
          : row),
      },
    });

    await expect(caseForTown(DAY))
      .rejects.toThrow("The saved case is unavailable for this reader.");
  });
});

describe("suspectAt and deskBrief", () => {
  it("puts each suspect at a witness, in order, and says where", () => {
    const state = todaysCase(FEED, DAY)!;

    expect(["w1", "w2", "w3"].map((id) =>
      suspectAt(TOWN_DETECTIVE, state, id),
    )).toEqual(state.case.suspects);

    expect(suspectAt(TOWN_DETECTIVE, state, "someone-else")).toBeNull();

    const brief = deskBrief(TOWN_DETECTIVE, state);

    expect(brief[0]).toBe(`${state.case.title.toLowerCase()}, case no. ${state.case.number}.`);
    expect(brief[1]).toEqual({ evidence: state.case.mystery });

    expect(brief.slice(2, 5)).toEqual(
      state.case.suspects.map((s, i) =>
        `@${s} is ${TOWN_DETECTIVE.witnesses[i].where}.`,
      ),
    );

    expect(brief[5]).toBe("who wrote it?");
  });

  it("lowercases a saved site's case title without changing usernames or evidence", () => {
    const state = todaysCase([
      post(1, "BookWorm"),
      post(2, "NightOwl"),
      post(3, "ReaderABC"),
    ], DAY)!;

    const mystery = {
      ...state.case.mystery,
      text: "My Favourite Book",
    };

    const saved = {
      ...state,
      case: {
        ...state.case,
        title: "The Case of the Missing Teaspoon",
        number: 123,
        mystery,
      },
    };

    const brief = deskBrief(TOWN_DETECTIVE, saved);

    expect(brief[0]).toBe("the case of the missing teaspoon, case no. 123.");
    expect(brief[1]).toEqual({ evidence: mystery });
    expect(brief.slice(2, 5)).toEqual(
      saved.case.suspects.map((suspect, index) =>
        `@${suspect} is ${TOWN_DETECTIVE.witnesses[index].where}.`,
      ),
    );
    expect(saved.case.title).toBe("The Case of the Missing Teaspoon");
    expect(saved.case.mystery.text).toBe("My Favourite Book");
  });

  it("keeps cleared and solved usernames in their original case", () => {
    const state = todaysCase([
      post(1, "BookWorm"),
      post(2, "NightOwl"),
      post(3, "ReaderABC"),
    ], DAY)!;

    const innocent = state.case.suspects.find((name) => name !== state.case.culprit)!;

    expect(deskBrief(TOWN_DETECTIVE, { ...state, cleared: [innocent] })[5])
      .toBe(`not @${innocent}. keep looking.`);

    expect(deskBrief(TOWN_DETECTIVE, { ...state, solved: true })[5])
      .toBe(`case closed: it was @${state.case.culprit}.`);
  });

  it("preserves safety metadata and keeps evidence out of plain-text brief entries", () => {
    const state = todaysCase(FEED, DAY)!;

    const mystery: Post = {
      ...state.case.mystery,
      text: "Evidence behind the warning",
      content_warning: "TV Spoilers",
      ai_label: "author",
      community_note: { id: 1, text: "Needs context.", source_url: null },
    };

    const brief = deskBrief(TOWN_DETECTIVE, {
      ...state,
      case: { ...state.case, mystery },
    });

    expect(brief[1]).toEqual({ evidence: mystery });

    for (const entry of brief) {
      if (typeof entry === "string") {
        expect(entry).not.toContain(mystery.text);
        expect(entry).not.toContain("Needs context.");
      }
    }
  });

  it("says there's no case on a quiet day", () => {
    expect(deskBrief(TOWN_DETECTIVE, null)).toEqual([
      "no case today: it takes three people posting.",
    ]);
  });

  it("tags an AI-labelled statement without changing the author's words", () => {
    expect(statementText({ text: "Hello There", ai_label: "author" }))
      .toBe("[AI-generated] Hello There");

    expect(statementText({ text: "Hello There", ai_label: null }))
      .toBe("Hello There");
  });
});
