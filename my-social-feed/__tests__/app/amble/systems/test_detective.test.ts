import api from "@/lib/api";
import { caseForTown, deskBrief, statementText, suspectAt } from "@/app/amble/systems/detective";
import { todaysCase } from "@/app/detective/caseStore";
import type { TownDetective } from "@/app/amble/data/townTypes";
import type { Post } from "@/types/post";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn() } }));
const mockedApi = api as jest.Mocked<typeof api>;

const DAY = "2026-12-04";
const post = (id: number, username: string) => ({ id, username, text: `post ${id}` }) as Post;
const FEED = [post(1, "a"), post(2, "b"), post(3, "c"), post(4, "a")];
const TOWN_DETECTIVE: TownDetective = {
  deskId: "desk",
  witnesses: [{ entityId: "w1", where: "at one" }, { entityId: "w2", where: "at two" }, { entityId: "w3", where: "at three" }],
};

beforeEach(() => { jest.clearAllMocks(); localStorage.clear(); });

describe("caseForTown", () => {
  it("draws today's case from the reader's feed once, then keeps it", async () => {
    mockedApi.get.mockResolvedValue({ data: { posts: FEED } });
    const first = await caseForTown(DAY);
    expect(mockedApi.get).toHaveBeenCalledWith("/posts/algo", { params: { offset: 0, limit: 30 } });
    expect(await caseForTown(DAY)).toEqual(first);
    expect(mockedApi.get).toHaveBeenCalledTimes(1);
  });

  it("uses the case the Detective tab already drew", async () => {
    const drawn = todaysCase(FEED, DAY);
    expect(await caseForTown(DAY)).toEqual(drawn);
    expect(mockedApi.get).not.toHaveBeenCalled();
  });

  it("is null when the feed is too quiet", async () => {
    mockedApi.get.mockResolvedValue({ data: { posts: [post(1, "a")] } });
    expect(await caseForTown(DAY)).toBeNull();
  });
});

describe("suspectAt and deskBrief", () => {
  it("puts each suspect at a witness, in order, and says where", () => {
    const state = todaysCase(FEED, DAY)!;
    expect(["w1", "w2", "w3"].map((id) => suspectAt(TOWN_DETECTIVE, state, id))).toEqual(state.case.suspects);
    expect(suspectAt(TOWN_DETECTIVE, state, "someone-else")).toBeNull();
    const brief = deskBrief(TOWN_DETECTIVE, state);
    expect(brief[0]).toBe(`${state.case.title}, case no. ${state.case.number}.`);
    expect(brief[1]).toBe(`The evidence: "${state.case.mystery.text}"`);
    expect(brief.slice(2, 5)).toEqual(state.case.suspects.map((s, i) => `@${s} is ${TOWN_DETECTIVE.witnesses[i].where}.`));
    expect(brief[5]).toBe("Who wrote it?");
  });

  it("says there's no case on a quiet day", () => {
    expect(deskBrief(TOWN_DETECTIVE, null)).toEqual(["No case today: it takes three people posting."]);
  });

  it("tags an AI-labelled statement", () => {
    expect(statementText({ text: "hi", ai_label: "author" })).toBe("[AI-generated] hi");
    expect(statementText({ text: "hi", ai_label: null })).toBe("hi");
  });
});
