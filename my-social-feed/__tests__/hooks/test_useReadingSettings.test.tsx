import { act, renderHook, waitFor } from "@testing-library/react";
import {
  ReadingSettingsProvider,
  useReadingSettings,
} from "@/hooks/useReadingSettings";
import { useAuth } from "@/hooks/useAuth";
import { freshToken } from "@/lib/session";
import { API_URL } from "@/lib/config";

jest.mock("@/hooks/useAuth", () => ({
  useAuth: jest.fn(),
}));

jest.mock("@/lib/session", () => ({
  freshToken: jest.fn(),
  accountOf: (token: string) => token,
}));

const auth = useAuth as jest.Mock;
const refresh = freshToken as jest.Mock;
const request = jest.fn();
const originalFetch = global.fetch;

const endpoint = `${API_URL}/profile/me/reading-settings`;

function response(body: unknown, ok = true) {
  return {
    ok,
    json: async () => body,
  };
}

function signedIn() {
  auth.mockReturnValue({ token: "reader" });
  refresh.mockResolvedValue("reader");
}

beforeEach(() => {
  localStorage.clear();
  request.mockReset();
  refresh.mockReset();
  auth.mockReturnValue({ token: null });
  global.fetch = request as typeof fetch;
});

afterAll(() => {
  global.fetch = originalFetch;
});

describe("useReadingSettings", () => {
  it("has safe defaults without a provider", () => {
    const { result } = renderHook(() => useReadingSettings());

    expect(result.current.stopAfter).toBe(20);
    expect(result.current.readingView).toBe(false);
    expect(result.current.loaded).toBe(false);

    expect(() => {
      result.current.setStopAfter(15);
      result.current.setReadingView(true);
    }).not.toThrow();

    expect(request).not.toHaveBeenCalled();
  });

  it("loads defaults for a signed-out visitor", async () => {
    const { result } = renderHook(() => useReadingSettings(), {
      wrapper: ReadingSettingsProvider,
    });

    await waitFor(() => expect(result.current.loaded).toBe(true));

    expect(result.current.stopAfter).toBe(20);
    expect(result.current.readingView).toBe(false);
    expect(request).not.toHaveBeenCalled();
  });

  it("persists signed-out choices locally across visits", async () => {
    const first = renderHook(() => useReadingSettings(), {
      wrapper: ReadingSettingsProvider,
    });

    await waitFor(() => expect(first.result.current.loaded).toBe(true));

    act(() => {
      first.result.current.setStopAfter(0);
      first.result.current.setReadingView(true);
    });

    expect(first.result.current.stopAfter).toBe(0);
    expect(first.result.current.readingView).toBe(true);

    first.unmount();

    const second = renderHook(() => useReadingSettings(), {
      wrapper: ReadingSettingsProvider,
    });

    await waitFor(() => expect(second.result.current.loaded).toBe(true));

    expect(second.result.current.stopAfter).toBe(0);
    expect(second.result.current.readingView).toBe(true);
    expect(request).not.toHaveBeenCalled();
  });

  it("uses safe defaults for malformed local settings", async () => {
    localStorage.setItem("radshift.reading-settings.v1", "{bad json");

    const { result } = renderHook(() => useReadingSettings(), {
      wrapper: ReadingSettingsProvider,
    });

    await waitFor(() => expect(result.current.loaded).toBe(true));

    expect(result.current.stopAfter).toBe(20);
    expect(result.current.readingView).toBe(false);
  });

  it("loads account settings with a bearer token", async () => {
    signedIn();

    request.mockResolvedValueOnce(
      response({ stop_after: 30, reading_view: true }),
    );

    const { result } = renderHook(() => useReadingSettings(), {
      wrapper: ReadingSettingsProvider,
    });

    await waitFor(() => expect(result.current.loaded).toBe(true));

    expect(result.current.stopAfter).toBe(30);
    expect(result.current.readingView).toBe(true);

    expect(request).toHaveBeenCalledWith(
      endpoint,
      expect.objectContaining({
        headers: { Authorization: "Bearer reader" },
      }),
    );
  });

  it("optimistically PUTs only the field that changed", async () => {
    signedIn();

    request
      .mockResolvedValueOnce(
        response({ stop_after: 20, reading_view: false }),
      )
      .mockResolvedValueOnce(
        response({ stop_after: 15, reading_view: false }),
      )
      .mockResolvedValueOnce(
        response({ stop_after: 15, reading_view: true }),
      );

    const { result } = renderHook(() => useReadingSettings(), {
      wrapper: ReadingSettingsProvider,
    });

    await waitFor(() => expect(result.current.loaded).toBe(true));

    act(() => result.current.setStopAfter(15));

    expect(result.current.stopAfter).toBe(15);

    await waitFor(() => expect(request).toHaveBeenCalledTimes(2));

    expect(request).toHaveBeenNthCalledWith(2, endpoint, {
      method: "PUT",
      headers: {
        Authorization: "Bearer reader",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ stop_after: 15 }),
    });

    act(() => result.current.setReadingView(true));

    expect(result.current.readingView).toBe(true);

    await waitFor(() => expect(request).toHaveBeenCalledTimes(3));

    expect(request).toHaveBeenNthCalledWith(
      3,
      endpoint,
      expect.objectContaining({
        method: "PUT",
        body: JSON.stringify({ reading_view: true }),
      }),
    );
  });

  it("reverts a rejected preference update", async () => {
    signedIn();

    request
      .mockResolvedValueOnce(
        response({ stop_after: 30, reading_view: false }),
      )
      .mockResolvedValueOnce(response({}, false));

    const { result } = renderHook(() => useReadingSettings(), {
      wrapper: ReadingSettingsProvider,
    });

    await waitFor(() => expect(result.current.loaded).toBe(true));

    act(() => result.current.setStopAfter(15));

    expect(result.current.stopAfter).toBe(15);

    await waitFor(() => expect(result.current.stopAfter).toBe(30));

    expect(result.current.readingView).toBe(false);
  });

  it("reverts a network failure without reverting another field", async () => {
    signedIn();

    request
      .mockResolvedValueOnce(
        response({ stop_after: 20, reading_view: false }),
      )
      .mockResolvedValueOnce(
        response({ stop_after: 30, reading_view: false }),
      )
      .mockRejectedValueOnce(new Error("offline"));

    const { result } = renderHook(() => useReadingSettings(), {
      wrapper: ReadingSettingsProvider,
    });

    await waitFor(() => expect(result.current.loaded).toBe(true));

    act(() => {
      result.current.setStopAfter(30);
      result.current.setReadingView(true);
    });

    expect(result.current.readingView).toBe(true);

    await waitFor(() => expect(result.current.readingView).toBe(false));

    expect(result.current.stopAfter).toBe(30);
  });

  it("keeps the newest selection when an older write fails", async () => {
    signedIn();

    request
      .mockResolvedValueOnce(
        response({ stop_after: 20, reading_view: false }),
      )
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(
        response({ stop_after: 30, reading_view: false }),
      );

    const { result } = renderHook(() => useReadingSettings(), {
      wrapper: ReadingSettingsProvider,
    });

    await waitFor(() => expect(result.current.loaded).toBe(true));

    act(() => {
      result.current.setStopAfter(15);
      result.current.setStopAfter(30);
    });

    await waitFor(() => expect(request).toHaveBeenCalledTimes(3));

    expect(result.current.stopAfter).toBe(30);
  });

  it("finishes loading with defaults if the account request fails", async () => {
    signedIn();
    request.mockRejectedValueOnce(new Error("offline"));

    const { result } = renderHook(() => useReadingSettings(), {
      wrapper: ReadingSettingsProvider,
    });

    await waitFor(() => expect(result.current.loaded).toBe(true));

    expect(result.current.stopAfter).toBe(20);
    expect(result.current.readingView).toBe(false);
  });
});
