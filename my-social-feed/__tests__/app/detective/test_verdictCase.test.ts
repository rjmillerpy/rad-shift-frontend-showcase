import { verdictLine, type CaseState } from "@/app/detective/caseStore";
import type { Post } from "@/types/post";

const mystery: Post = {
  id: 1,
  username: "BookWorm",
  text: "My Favourite Book",
  unix_timestamp: 1700000000,
  likes: 0,
  reposts: 0,
  shares: 0,
  saves: 0,
  laughs: 0,
};

const state: CaseState = {
  day: "2026-12-21",
  cleared: [],
  solved: false,
  case: {
    title: "The Case of the Lost Glove",
    number: 123,
    mystery,
    culprit: "BookWorm",
    suspects: ["BookWorm", "NightOwl", "ReaderABC"],
    statements: {
      BookWorm: [],
      NightOwl: [],
      ReaderABC: [],
    },
  },
};

describe("verdictLine case", () => {
  it("uses lower-case site copy for a new case", () => {
    expect(verdictLine(state)).toBe("who wrote it?");
  });

  it("preserves the case of a cleared username", () => {
    expect(verdictLine({ ...state, cleared: ["NightOwl"] }))
      .toBe("not @NightOwl. keep looking.");
  });

  it("preserves both usernames when two suspects are cleared", () => {
    expect(verdictLine({ ...state, cleared: ["NightOwl", "ReaderABC"] }))
      .toBe("not @NightOwl or @ReaderABC. keep looking.");
  });

  it("preserves the culprit's username in the closed verdict", () => {
    expect(verdictLine({ ...state, solved: true }))
      .toBe("case closed: it was @BookWorm.");
  });
});
