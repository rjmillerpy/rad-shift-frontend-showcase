import { render, fireEvent } from "@testing-library/react";
import PageViewTracker from "@/components/PageViewTracker";
import { flushPageViews } from "@/lib/pageViews";

let mockPath = "/ledger";
jest.mock("next/navigation", () => ({ usePathname: () => mockPath }));

// The browser boundary: what actually leaves the page.
const sendBeacon = jest.fn((_url: string, _data: string) => true);
beforeAll(() => { Object.defineProperty(navigator, "sendBeacon", { value: sendBeacon, configurable: true }); });
beforeEach(() => { flushPageViews(); sendBeacon.mockClear(); mockPath = "/ledger"; });

const sentPaths = () => sendBeacon.mock.calls.flatMap((call) => JSON.parse(call[1] as string).paths);

function hideTab() {
  Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
  fireEvent(document, new Event("visibilitychange"));
}

describe("PageViewTracker", () => {
  it("counts a view for each route, sent when the tab is hidden", () => {
    const { rerender } = render(<PageViewTracker />);
    mockPath = "/agora";
    rerender(<PageViewTracker />);
    hideTab();
    expect(sentPaths()).toEqual(["/ledger", "/agora"]);
  });

  it("sends what's queued when the page unloads, as leaving the site doesn't hide the tab", () => {
    render(<PageViewTracker />);
    fireEvent(window, new Event("pagehide"));
    expect(sentPaths()).toEqual(["/ledger"]);
  });

  it("stops listening once unmounted", () => {
    const { unmount } = render(<PageViewTracker />);
    hideTab();
    sendBeacon.mockClear();
    unmount();
    hideTab();
    fireEvent(window, new Event("pagehide"));
    expect(sendBeacon).not.toHaveBeenCalled();
  });
});
