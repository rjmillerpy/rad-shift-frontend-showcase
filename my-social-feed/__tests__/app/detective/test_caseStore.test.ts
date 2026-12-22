import { buildCase } from "@/app/detective/caseFile";
import { CASE_KEY, accuse, loadCase, saveCase, todaysCase, verdictLine } from "@/app/detective/caseStore";
import type { Post } from "@/types/post";

const post = (id: number, username: string) => ({ id, username, text: `post ${id}` }) as Post;
const FEED = [post(1, "a"), post(2, "b"), post(3, "c"), post(4, "a"), post(5, "b")];
const DAY = "2026-12-04";

beforeEach(() => localStorage.clear());
afterEach(() => jest.restoreAllMocks());

describe("todaysCase", () => {
  it("draws a case, saves it, and keeps it even when the feed changes", () => {
    const first = todaysCase(FEED, DAY)!;
    expect(first.case).toEqual(buildCase(FEED, DAY));
    expect(todaysCase([post(9, "x"), post(8, "y"), post(7, "z")], DAY)).toEqual(first);
  });

  it("draws afresh on another day, and is null with no case to draw", () => {
    todaysCase(FEED, DAY);
    expect(loadCase("2026-12-05")).toBeNull();
    expect(todaysCase([post(1, "a")], "2026-12-05")).toBeNull();
  });

  it("ignores garbled storage, and works when storage is blocked", () => {
    localStorage.setItem(CASE_KEY, "{not json");
    expect(loadCase(DAY)).toBeNull();
    jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(todaysCase(FEED, DAY)?.case.mystery).toBeDefined();
  });
});

describe("accuse", () => {
  it("clears the innocent, closes on the culprit, then stops changing; saved each time", () => {
    const start = todaysCase(FEED, DAY)!;
    const wrong = start.case.suspects.find((s) => s !== start.case.culprit)!;
    const after = accuse(start, wrong);

    expect(after.cleared).toEqual([wrong]);
    expect(verdictLine(after)).toBe(`not @${wrong}. keep looking.`);
    expect(accuse(after, wrong)).toBe(after);

    const closed = accuse(after, start.case.culprit);
    expect(closed.solved).toBe(true);
    expect(loadCase(DAY)).toEqual(closed);
    expect(accuse(closed, wrong)).toBe(closed);
    expect(verdictLine(closed)).toBe(`case closed: it was @${start.case.culprit}.`);
  });

  it("ignores a name that isn't a suspect", () => {
    const start = todaysCase(FEED, DAY)!;
    expect(accuse(start, "nobody")).toBe(start);
    expect(verdictLine(start)).toBe("who wrote it?");
  });

  it("preserves mixed-case usernames in both verdicts", () => {
    const start = todaysCase([
      post(1, "AliceSmith"),
      post(2, "BobJones"),
      post(3, "CarolLee"),
      post(4, "AliceSmith"),
      post(5, "BobJones"),
    ], DAY)!;

    const wrong = start.case.suspects.find((s) => s !== start.case.culprit)!;
    const after = accuse(start, wrong);

    expect(wrong).toMatch(/[A-Z]/);
    expect(verdictLine(after)).toBe(`not @${wrong}. keep looking.`);

    const closed = accuse(after, start.case.culprit);

    expect(start.case.culprit).toMatch(/[A-Z]/);
    expect(verdictLine(closed)).toBe(`case closed: it was @${start.case.culprit}.`);
  });

  it("saves what it is given", () => {
    const start = todaysCase(FEED, DAY)!;
    saveCase({ ...start, solved: true });
    expect(loadCase(DAY)?.solved).toBe(true);
  });
});
