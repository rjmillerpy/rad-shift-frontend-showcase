import { act, renderHook, waitFor } from "@testing-library/react";
import api from "@/lib/api";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn(), put: jest.fn() } }));
const mockedApi = api as jest.Mocked<typeof api>;
import { RANDOM_SIGN_KEY, SIGNS, SIGN_KEY, randomSignFor } from "@/app/astrology/signs";
import { useMySign } from "@/app/astrology/useMySign";

const NAMES = SIGNS.map((s) => s.name) as string[];

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
});

describe("useMySign signed out", () => {
  it("picks a random sign once and keeps it on the device", async () => {
    const first = renderHook(() => useMySign());
    await waitFor(() => expect(first.result.current.mine).not.toBeNull());
    const { sign, chosen } = first.result.current.mine!;
    expect(chosen).toBe(false);
    expect(NAMES).toContain(sign);
    expect(localStorage.getItem(RANDOM_SIGN_KEY)).toBe(sign);

    const again = renderHook(() => useMySign());
    await waitFor(() => expect(again.result.current.mine?.sign).toBe(sign));
  });

  it("remembers a chosen sign on the device only, and can go back to random", async () => {
    const { result } = renderHook(() => useMySign());
    await waitFor(() => expect(result.current.mine).not.toBeNull());
    await act(async () => { await result.current.choose("Gemini"); });
    expect(result.current.mine).toEqual({ sign: "Gemini", chosen: true });
    expect(localStorage.getItem(SIGN_KEY)).toBe("Gemini");
    expect(mockedApi.put).not.toHaveBeenCalled();

    await act(async () => { await result.current.choose(null); });
    expect(result.current.mine?.chosen).toBe(false);
    expect(localStorage.getItem(SIGN_KEY)).toBeNull();
  });

  it("starts from a sign chosen earlier on this device", async () => {
    localStorage.setItem(SIGN_KEY, "Taurus");
    const { result } = renderHook(() => useMySign());
    await waitFor(() => expect(result.current.mine).toEqual({ sign: "Taurus", chosen: true }));
  });
});

describe("useMySign signed in", () => {
  beforeEach(() => localStorage.setItem("token", "t"));

  it("uses the sign on the profile", async () => {
    mockedApi.get.mockResolvedValue({ data: { username: "sam", zodiac_sign: "Scorpio" } });
    const { result } = renderHook(() => useMySign());
    await waitFor(() => expect(result.current.mine).toEqual({ sign: "Scorpio", chosen: true }));
    expect(result.current.signedIn).toBe(true);
  });

  it("without one, uses the random sign everyone else sees on their posts", async () => {
    mockedApi.get.mockResolvedValue({ data: { username: "sam", zodiac_sign: null } });
    const { result } = renderHook(() => useMySign());
    await waitFor(() => expect(result.current.mine).toEqual({ sign: randomSignFor("sam"), chosen: false }));
  });

  it("saves a choice, and clearing it, to the profile: the sign only", async () => {
    mockedApi.get.mockResolvedValue({ data: { username: "sam", zodiac_sign: null } });
    mockedApi.put.mockResolvedValue({ data: { message: "Profile updated" } });
    const { result } = renderHook(() => useMySign());
    await waitFor(() => expect(result.current.mine).not.toBeNull());

    await act(async () => { await result.current.choose("Aries"); });
    await act(async () => { await result.current.choose(null); });

    expect(mockedApi.put.mock.calls).toEqual([
      ["/profile/me", { zodiac_sign: "Aries" }],
      ["/profile/me", { zodiac_sign: null }],
    ]);
    expect(result.current.mine).toEqual({ sign: randomSignFor("sam"), chosen: false });
  });

  it("says so when the profile can't be saved, and still shows the choice", async () => {
    mockedApi.get.mockResolvedValue({ data: { username: "sam", zodiac_sign: null } });
    mockedApi.put.mockRejectedValue(new Error("offline"));
    const { result } = renderHook(() => useMySign());
    await waitFor(() => expect(result.current.mine).not.toBeNull());
    await act(async () => { await result.current.choose("Leo"); });
    expect(result.current.mine).toEqual({ sign: "Leo", chosen: true });
    expect(result.current.saveError).toMatch(/remembered on this device/);
  });

  it("falls back to the device when the profile can't be read", async () => {
    localStorage.setItem(SIGN_KEY, "Cancer");
    mockedApi.get.mockRejectedValue(new Error("offline"));
    const { result } = renderHook(() => useMySign());
    await waitFor(() => expect(result.current.mine).toEqual({ sign: "Cancer", chosen: true }));
  });
});
