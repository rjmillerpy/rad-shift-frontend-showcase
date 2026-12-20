import { swapMaterialSheet } from "@/lib/softtouch/materialSheet";
import { SOFT_TOUCH_SCRIPT } from "@/lib/softtouch/bootstrap";
import { STORAGE_KEYS } from "@/lib/softtouch/materials";

function activeLink(): HTMLLinkElement {
  const link = document.querySelector<HTMLLinkElement>("#softtouch-material");
  if (!link) throw new Error("Expected an active stylesheet");
  return link;
}

function pendingLink(): HTMLLinkElement {
  const link = document.querySelector<HTMLLinkElement>(
    "link[data-softtouch-pending]",
  );
  if (!link) throw new Error("Expected a pending stylesheet");
  return link;
}

function bootstrap() {
  const run = new Function(SOFT_TOUCH_SCRIPT);
  run();
}

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, "", "/");
  document.querySelectorAll(
    "#softtouch-material,link[data-softtouch-pending]",
  ).forEach((element) => element.remove());

  delete document.documentElement.dataset.material;
  delete document.documentElement.dataset.theme;
  delete document.documentElement.dataset.mood;
});

afterEach(() => {
  document.querySelectorAll(
    "#softtouch-material,link[data-softtouch-pending]",
  ).forEach((element) => element.remove());
  window.history.replaceState(null, "", "/");
});

describe("Soft Touch material loading", () => {
  it("loads the saved material through one render-blocking stylesheet", () => {
    localStorage.setItem(STORAGE_KEYS.material, "felt");
    bootstrap();

    expect(activeLink()).toHaveAttribute("rel", "stylesheet");
    expect(activeLink()).toHaveAttribute("blocking", "render");
    expect(activeLink()).toHaveAttribute("href", "/softtouch/materials/felt.css");
    expect(document.documentElement).toHaveAttribute("data-material", "felt");

    bootstrap();
    expect(document.querySelectorAll("#softtouch-material")).toHaveLength(1);
  });

  it("keeps the old stylesheet and material until the candidate loads", () => {
    bootstrap();
    const old = activeLink();
    const commit = jest.fn();

    swapMaterialSheet("leather", commit);
    const candidate = pendingLink();

    expect(activeLink()).toBe(old);
    expect(old.isConnected).toBe(true);
    expect(document.documentElement).toHaveAttribute("data-material", "marble");
    expect(commit).not.toHaveBeenCalled();

    candidate.dispatchEvent(new Event("load"));

    expect(activeLink()).toBe(candidate);
    expect(old.isConnected).toBe(false);
    expect(document.documentElement).toHaveAttribute("data-material", "leather");
    expect(commit).toHaveBeenCalledTimes(1);
    expect(document.querySelectorAll("link[data-softtouch-pending]"))
      .toHaveLength(0);
  });

  it("ignores superseded loads", () => {
    bootstrap();

    swapMaterialSheet("rubber");
    const stale = pendingLink();

    swapMaterialSheet("carbon");
    const latest = pendingLink();

    expect(stale.isConnected).toBe(false);

    stale.dispatchEvent(new Event("load"));
    expect(document.documentElement).toHaveAttribute("data-material", "marble");

    latest.dispatchEvent(new Event("load"));
    expect(activeLink()).toBe(latest);
    expect(document.documentElement).toHaveAttribute("data-material", "carbon");
  });

  it("retains the previous stylesheet after a load error", () => {
    bootstrap();
    const old = activeLink();
    const failure = jest.fn();

    swapMaterialSheet("glass", undefined, failure);
    pendingLink().dispatchEvent(new Event("error"));

    expect(activeLink()).toBe(old);
    expect(document.documentElement).toHaveAttribute("data-material", "marble");
    expect(failure).toHaveBeenCalledTimes(1);
  });

  it("cancels a pending change when returning to the current material", () => {
    bootstrap();
    const old = activeLink();

    swapMaterialSheet("ceramic");
    const candidate = pendingLink();
    swapMaterialSheet("marble");

    candidate.dispatchEvent(new Event("load"));

    expect(activeLink()).toBe(old);
    expect(candidate.isConnected).toBe(false);
  });

  it("validates stored values before constructing a stylesheet URL", () => {
    localStorage.setItem(STORAGE_KEYS.material, "../../other");
    bootstrap();

    expect(activeLink()).toHaveAttribute("href", "/softtouch/materials/marble.css");
  });

  it("uses gallery query values before paint without changing storage", () => {
    localStorage.setItem(STORAGE_KEYS.material, "paper");
    localStorage.setItem(STORAGE_KEYS.theme, "graphite");

    window.history.replaceState(
      null,
      "",
      "/design?material=obsidian&theme=lilac",
    );

    bootstrap();

    expect(activeLink()).toHaveAttribute(
      "href",
      "/softtouch/materials/obsidian.css",
    );
    expect(document.documentElement).toHaveAttribute("data-theme", "lilac");
    expect(document.documentElement).toHaveAttribute("data-mood", "light");
    expect(localStorage.getItem(STORAGE_KEYS.material)).toBe("paper");
    expect(localStorage.getItem(STORAGE_KEYS.theme)).toBe("graphite");
  });

  it("ignores preview parameters outside the design route", () => {
    window.history.replaceState(
      null,
      "",
      "/profile?material=obsidian&theme=lilac",
    );

    bootstrap();

    expect(activeLink()).toHaveAttribute("href", "/softtouch/materials/marble.css");
    expect(document.documentElement.dataset.theme).not.toBe("lilac");
  });
});
