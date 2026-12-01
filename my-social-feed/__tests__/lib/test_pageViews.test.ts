import { flushPageViews, trackPageView } from "@/lib/pageViews";

const sendBeacon = jest.fn((_url: string, _data: string) => true);
beforeAll(() => { Object.defineProperty(navigator, "sendBeacon", { value: sendBeacon, configurable: true }); });
beforeEach(() => { jest.useFakeTimers(); sendBeacon.mockClear(); flushPageViews(); sendBeacon.mockClear(); });
afterEach(() => jest.useRealTimers());

const sentBatches = () => sendBeacon.mock.calls.map((call) => JSON.parse(call[1] as string).paths);

describe("pageViews", () => {
  it("sends queued views together after a pause, as text JSON to the beacon endpoint", () => {
    trackPageView("/ledger");
    trackPageView("/agora");
    expect(sendBeacon).not.toHaveBeenCalled();
    jest.advanceTimersByTime(10_000);
    expect(sentBatches()).toEqual([["/ledger", "/agora"]]);
    expect(sendBeacon.mock.calls[0][0]).toMatch(/\/analytics\/page-views$/);
  });

  it("sends at once when a full batch is queued, never more than 25 per beacon", () => {
    for (let i = 0; i < 30; i++) trackPageView(`/p${i}`);
    flushPageViews();
    expect(sentBatches().map((b) => b.length)).toEqual([25, 5]);
  });

  it("flushing with nothing queued sends nothing", () => {
    flushPageViews();
    expect(sendBeacon).not.toHaveBeenCalled();
  });
});
