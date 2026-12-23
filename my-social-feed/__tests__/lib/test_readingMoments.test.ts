import { flushMoments, trackMoment } from "@/lib/readingMoments";

const sendBeacon = jest.fn((_url: string, _data: string) => true);
beforeAll(() => { Object.defineProperty(navigator, "sendBeacon", { value: sendBeacon, configurable: true }); });
beforeEach(() => { jest.useFakeTimers(); flushMoments(); sendBeacon.mockClear(); });
afterEach(() => jest.useRealTimers());

const sent = () => sendBeacon.mock.calls.map((call) => JSON.parse(call[1] as string).moments);

describe("readingMoments", () => {
  it("sends moments with the page's feed mode after a pause, to the moments endpoint", () => {
    window.history.pushState({}, "", "/chronicle");
    trackMoment("stop_reached");
    window.history.pushState({}, "", "/blog/some-post");
    trackMoment("read_opened");
    expect(sendBeacon).not.toHaveBeenCalled();
    jest.advanceTimersByTime(10_000);
    expect(sent()).toEqual([[
      { moment: "stop_reached", mode: "chronicle" },
      { moment: "read_opened", mode: null },
    ]]);
    expect(sendBeacon.mock.calls[0][0]).toMatch(/\/analytics\/moments$/);
  });

  it("never sends more than 25 per beacon", () => {
    for (let i = 0; i < 30; i++) trackMoment("stop_more");
    flushMoments();
    expect(sent().map((b) => b.length)).toEqual([25, 5]);
  });
});
