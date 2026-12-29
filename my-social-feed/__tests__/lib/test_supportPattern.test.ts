import api from "@/lib/api";
import {
  cleanForSupport,
  forgetSupportPattern,
  loadSupportPattern,
  mightShowSupport,
} from "@/lib/supportPattern";
// Made from the backend's own answers (app/safety/support.py is_on_theme),
// with the pattern it served then: this checks the page reads it the same way.
import fixture from "../fixtures/supportPattern.json";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn() } }));
const mockedGet = api.get as jest.Mock;

beforeEach(() => {
  forgetSupportPattern();
  mockedGet.mockReset();
});

describe("supportPattern", () => {
  it("counts every search as 'might' until the pattern loads, and after a failure", async () => {
    mockedGet.mockRejectedValue(new Error("offline"));
    expect(mightShowSupport("climbing gyms")).toBe(true); // also starts a load
    await loadSupportPattern();
    expect(mightShowSupport("climbing gyms")).toBe(true);
  });

  it("gives the backend's answer for every case it was checked against", async () => {
    mockedGet.mockResolvedValue({ data: { pattern: fixture.pattern, flags: fixture.flags } });
    await loadSupportPattern();
    // Plain ASCII words: exactly the backend's answer. Anything else stays private.
    const ascii = (q: string) => !/[^\x00-\x7f]/.test(cleanForSupport(q));
    const differ = fixture.cases.filter(({ q, on_theme }) =>
      mightShowSupport(q) !== (ascii(q) ? on_theme : true));
    expect(differ).toEqual([]);
    expect(fixture.cases.filter(({ q }) => ascii(q)).length).toBeGreaterThan(90);
    expect(fixture.cases.some((c) => c.on_theme)).toBe(true);
    expect(fixture.cases.some((c) => !c.on_theme)).toBe(true);
  });

  it("counts an old copy as not loaded and fetches a fresh one", async () => {
    jest.useFakeTimers();
    try {
      mockedGet.mockResolvedValue({ data: { pattern: "nomatch", flags: "i" } });
      await loadSupportPattern();
      expect(mightShowSupport("climbing gyms")).toBe(false);
      jest.advanceTimersByTime(15 * 60 * 1000 + 1);
      expect(mightShowSupport("climbing gyms")).toBe(true);
      await loadSupportPattern();
      expect(mockedGet).toHaveBeenCalledTimes(2);
      expect(mightShowSupport("climbing gyms")).toBe(false);
    } finally {
      jest.useRealTimers();
    }
  });

  it("asking again after a failed load starts a new one", async () => {
    mockedGet.mockRejectedValueOnce(new Error("offline"));
    await loadSupportPattern();
    mockedGet.mockResolvedValue({ data: { pattern: "nomatch", flags: "i" } });
    expect(mightShowSupport("climbing gyms")).toBe(true); // still private this time
    await loadSupportPattern();
    expect(mockedGet).toHaveBeenCalledTimes(2);
    expect(mightShowSupport("climbing gyms")).toBe(false);
  });

  it("counts a malformed pattern as none", async () => {
    for (const data of [{}, { pattern: "", flags: "i" }, { pattern: "x", flags: "gi" }, { flags: "i" }]) {
      forgetSupportPattern();
      mockedGet.mockResolvedValue({ data });
      expect(await loadSupportPattern()).toBeNull();
      expect(mightShowSupport("climbing gyms")).toBe(true);
    }
  });

  it("keeps words private when the typed text has letters outside ASCII", async () => {
    mockedGet.mockResolvedValue({ data: { pattern: "nomatch", flags: "i" } });
    await loadSupportPattern();
    expect(mightShowSupport("ｃｌｉｍｂｉｎｇ")).toBe(true); // full-width, ASCII after cleaning
    expect(mightShowSupport("climbing 🧗")).toBe(true); // emoji, gone after cleaning
    expect(mightShowSupport("climbing")).toBe(false);
  });

  it("loads once, and retries after a failure", async () => {
    mockedGet.mockRejectedValueOnce(new Error("offline"));
    await loadSupportPattern();
    mockedGet.mockResolvedValue({ data: { pattern: "x", flags: "i" } });
    await loadSupportPattern();
    await loadSupportPattern();
    expect(mockedGet).toHaveBeenCalledTimes(2);
  });

  it("cleans words as the backend does", () => {
    expect(cleanForSupport("  Don’t   WANT—to\tlive!! ")).toBe("don't want to live");
    expect(cleanForSupport("Ｓｕｉｃｉｄｅ")).toBe("suicide");
  });
});
