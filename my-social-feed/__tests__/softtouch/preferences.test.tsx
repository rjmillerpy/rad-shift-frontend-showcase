import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { SoftTouchProvider, useSoftTouch } from "@/lib/softtouch/useSoftTouch";
import { SOFT_TOUCH_SCRIPT } from "@/lib/softtouch/bootstrap";

jest.mock("@/lib/softtouch/textures", () => ({
  installTextures: () => () => undefined,
}));

let mockPathname = "/";
jest.mock("next/navigation", () => ({ usePathname: () => mockPathname }));

const originalMatchMedia = window.matchMedia;

function mockScheme(light: boolean) {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: jest.fn().mockImplementation((query: string) => ({
      matches: light && query.includes("prefers-color-scheme"),
      media: query,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    })),
  });
}

function Consumer() {
  const { material, theme, mood, setMaterial, setTheme } = useSoftTouch();

  return (
    <>
      <output>{`${material}/${theme}/${mood}`}</output>
      <button onClick={() => setMaterial("leather")}>Leather</button>
      <button onClick={() => setTheme("lilac")}>Lilac</button>
    </>
  );
}

function mount() {
  return render(
    <SoftTouchProvider>
      <Consumer />
    </SoftTouchProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  mockScheme(false);
});

afterEach(() => {
  localStorage.clear();
  jest.restoreAllMocks();

  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: originalMatchMedia,
  });

  const root = document.documentElement;
  delete root.dataset.material;
  delete root.dataset.theme;
  delete root.dataset.mood;
});

describe("SoftTouchProvider", () => {
  it("hydrates stored choices and writes new choices", () => {
    localStorage.setItem("rs.material", "felt");
    localStorage.setItem("rs.theme", "teal");
    mount();

    expect(screen.getByText("felt/teal/dark")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Leather"));
    fireEvent.click(screen.getByText("Lilac"));

    expect(screen.getByText("leather/lilac/light")).toBeInTheDocument();
    expect(localStorage.getItem("rs.material")).toBe("leather");
    expect(localStorage.getItem("rs.theme")).toBe("lilac");

    // The page switches material once the new stylesheet has arrived.
    act(() => {
      document.querySelector('link[data-softtouch-pending="leather"]')?.dispatchEvent(new Event("load"));
    });

    const root = document.documentElement;
    expect(root).toHaveAttribute("data-material", "leather");
    expect(root).toHaveAttribute("data-theme", "lilac");
    expect(root).toHaveAttribute("data-mood", "light");
  });

  it("falls back for obsolete preferences", () => {
    mockScheme(true);
    localStorage.setItem("rs.material", "slate");
    localStorage.setItem("rs.theme", "retired");
    mount();
    expect(screen.getByText("marble/white/light")).toBeInTheDocument();
  });

  it("does not store the default look", () => {
    mockScheme(true);
    mount();
    expect(screen.getByText("marble/white/light")).toBeInTheDocument();
    expect(localStorage.getItem("rs.theme")).toBeNull();
  });

  it("supports storage being unavailable", () => {
    jest.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("Storage disabled");
    });
    jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("Storage disabled");
    });

    mount();
    fireEvent.click(screen.getByText("Lilac"));

    expect(screen.getByText("marble/lilac/light")).toBeInTheDocument();
    expect(document.documentElement.dataset.theme).toBe("lilac");
  });

  it("synchronizes changes received from another tab", () => {
    mount();
    localStorage.setItem("rs.theme", "tomato");

    fireEvent(window, new StorageEvent("storage", {
      key: "rs.theme",
      newValue: "tomato",
    }));

    expect(screen.getByText("marble/tomato/dark")).toBeInTheDocument();
  });
});

describe("pre-paint bootstrap", () => {
  function bootstrap() {
    const run = new Function("window", "document", "localStorage", SOFT_TOUCH_SCRIPT);
    run(window, document, localStorage);
  }

  it("applies a stored choice before React mounts", () => {
    localStorage.setItem("rs.material", "glass");
    localStorage.setItem("rs.theme", "oat");

    bootstrap();

    expect(document.documentElement.dataset).toMatchObject({
      material: "glass",
      theme: "oat",
      mood: "light",
    });
  });

  it("starts a new visitor on white, whatever the device prefers", () => {
    mockScheme(false);
    bootstrap();
    expect(document.documentElement.dataset.theme).toBe("white");
  });

  it("rejects unknown ids before first paint", () => {
    mockScheme(true);
    localStorage.setItem("rs.theme", "constructor");
    localStorage.setItem("rs.material", "missing");
    bootstrap();

    expect(document.documentElement.dataset).toMatchObject({
      material: "marble",
      theme: "white",
      mood: "light",
    });
  });
});

describe("the look saved on the account", () => {
  const fetchMock = jest.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  function answer(body: object) {
    fetchMock.mockResolvedValueOnce({ ok: true, json: async () => body });
  }

  it("is not asked for when signed out", () => {
    mount();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("wins over this device's copy when signed in", async () => {
    localStorage.setItem("token", "t");
    localStorage.setItem("rs.material", "felt");
    localStorage.setItem("rs.theme", "teal");
    answer({ material: "walnut", theme: "oat" });
    mount();

    await waitFor(() => expect(screen.getByText("walnut/oat/light")).toBeInTheDocument());
    expect(localStorage.getItem("rs.material")).toBe("walnut");
    expect(localStorage.getItem("rs.theme")).toBe("oat");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/profile\/me\/appearance-settings$/);
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe("Bearer t");
  });

  it("adopts this device's choice when the account has none yet", async () => {
    localStorage.setItem("token", "t");
    localStorage.setItem("rs.material", "felt");
    answer({ material: null, theme: null });
    fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({}) });
    mount();

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    const [, put] = fetchMock.mock.calls[1];
    expect(put.method).toBe("PUT");
    expect(JSON.parse(put.body)).toEqual({ material: "felt" });
    expect(screen.getByText(/^felt\//)).toBeInTheDocument();
  });

  it("saves each new choice to the account", async () => {
    localStorage.setItem("token", "t");
    answer({ material: null, theme: null });
    mount();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({}) });

    fireEvent.click(screen.getByText("Leather"));
    fireEvent.click(screen.getByText("Lilac"));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
    const puts = fetchMock.mock.calls.slice(1).map(([, init]) => JSON.parse(init.body));
    expect(puts).toEqual([{ material: "leather" }, { theme: "lilac" }]);
  });

  it("still arrives when the person changes page before the answer", async () => {
    localStorage.setItem("token", "t");
    let reply: (value: unknown) => void = () => {};
    fetchMock.mockReturnValueOnce(new Promise((resolve) => { reply = resolve; }));
    const view = mount();
    mockPathname = "/lame";
    view.rerender(<SoftTouchProvider><Consumer /></SoftTouchProvider>);
    mockPathname = "/";
    await act(async () => reply({ ok: true, json: async () => ({ material: "walnut", theme: "oat" }) }));

    expect(screen.getByText("walnut/oat/light")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not undo a choice made while the answer was on its way", async () => {
    localStorage.setItem("token", "t");
    let reply: (value: unknown) => void = () => {};
    fetchMock.mockReturnValueOnce(new Promise((resolve) => { reply = resolve; }));
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({}) });
    mount();
    fireEvent.click(screen.getByText("Lilac"));
    await act(async () => reply({ ok: true, json: async () => ({ material: "walnut", theme: "oat" }) }));

    expect(screen.getByText("walnut/lilac/light")).toBeInTheDocument();
    expect(localStorage.getItem("rs.theme")).toBe("lilac");
  });

  it("is dropped when the person signs out before it arrives", async () => {
    localStorage.setItem("token", "t");
    let reply: (value: unknown) => void = () => {};
    fetchMock.mockReturnValueOnce(new Promise((resolve) => { reply = resolve; }));
    mount();
    localStorage.removeItem("token");
    await act(async () => reply({ ok: true, json: async () => ({ material: "walnut", theme: "oat" }) }));

    expect(localStorage.getItem("rs.material")).toBeNull();
    expect(screen.queryByText(/^walnut/)).not.toBeInTheDocument();
  });

  it("keeps working on this device when the account cannot be reached", async () => {
    localStorage.setItem("token", "t");
    localStorage.setItem("rs.material", "felt");
    fetchMock.mockRejectedValue(new Error("offline"));
    mount();
    fireEvent.click(screen.getByText("Lilac"));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(screen.getByText("felt/lilac/light")).toBeInTheDocument();
    expect(localStorage.getItem("rs.theme")).toBe("lilac");
  });
});
