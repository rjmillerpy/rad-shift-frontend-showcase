import React from "react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { render, screen, fireEvent } from "@testing-library/react";
import OverviewBubble from "@/app/bubbles/OverviewBubble";
import type { Bubble } from "@/app/bubbles/types";

const css = readFileSync(
  join(__dirname, "../../../src/app/bubbles/bubbles.css"),
  "utf8",
);

const floatingCss = readFileSync(
  join(__dirname, "../../../src/app/bubbles/floating-posts.css"),
  "utf8",
);

const makeBubble = (overrides: Partial<Bubble> = {}): Bubble => ({
  label: "Technology",
  color: "#e74c3c",
  isFeed: false,
  x: 200,
  y: 150,
  vx: 0.2,
  vy: 0.1,
  size: 80,
  ...overrides,
});

describe("OverviewBubble", () => {
  it("renders the topic label as a titled button", () => {
    render(
      <OverviewBubble
        bubble={makeBubble()}
        dimIfZoomed={false}
        onClick={jest.fn()}
      />,
    );

    const button = screen.getByRole("button", { name: "Technology" });
    expect(button).toHaveAttribute("title", "Technology");
  });

  it("calls onClick when clicked", () => {
    const onClick = jest.fn();

    render(
      <OverviewBubble
        bubble={makeBubble()}
        dimIfZoomed={false}
        onClick={onClick}
      />,
    );

    fireEvent.click(screen.getByTitle("Technology"));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it.each([
    { name: "80px bubble", x: 200, y: 150, size: 80, isFeed: false },
    { name: "90px feed bubble", x: 45, y: 45, size: 90, isFeed: true },
    { name: "odd size", x: 100, y: 100, size: 75, isFeed: false },
  ])("fills the simulated circle for $name", ({
    x, y, size, isFeed,
  }) => {
    const register = jest.fn();

    render(
      <OverviewBubble
        id={12}
        bubble={makeBubble({ x, y, size, isFeed })}
        dimIfZoomed={false}
        register={register}
        onClick={jest.fn()}
      />,
    );

    const button = screen.getByTitle("Technology");
    const slot = button.parentElement!;

    expect(slot).toHaveClass("bubble-slot", "floating-topic");
    expect(button).toHaveClass("bubble-topic");
    expect(slot.style.getPropertyValue("--topic-size")).toBe("100%");
    expect(slot.style.getPropertyValue("--topic-color")).toBe("#e74c3c");

    expect(register).toHaveBeenCalledWith(12, slot);

    // The simulation owns the parent transform. A second translation
    // on the button would separate visual and collision geometry.
    expect(slot.style.getPropertyValue("--drift-x")).toBe("");
    expect(slot.style.getPropertyValue("--drift-y")).toBe("");

    expect(floatingCss).toMatch(
      /\.floating-topic\s*\{[^}]*width:\s*var\(--bubble-diameter/,
    );

    expect(floatingCss).toMatch(
      /\.floating-topic\s*\{[^}]*height:\s*var\(--bubble-diameter/,
    );

    expect(floatingCss).toMatch(
      /\.floating-topic \.bubble-topic\s*\{[^}]*width:\s*100%/,
    );

    expect(floatingCss).toMatch(
      /\.floating-topic \.bubble-topic\s*\{[^}]*height:\s*100%/,
    );

    expect(floatingCss).toMatch(
      /\.floating-topic \.bubble-topic\s*\{[^}]*translate:\s*none/,
    );
  });

  it.each([
    ["disabled while zoomed", true],
    ["enabled in the overview", false],
  ] as const)("is %s", (_name, dimIfZoomed) => {
    const onClick = jest.fn();

    render(
      <OverviewBubble
        bubble={makeBubble()}
        dimIfZoomed={dimIfZoomed}
        onClick={onClick}
      />,
    );

    const button = screen.getByTitle("Technology");

    if (dimIfZoomed) expect(button).toBeDisabled();
    else expect(button).toBeEnabled();

    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(dimIfZoomed ? 0 : 1);
  });

  it.each([
    ["feed bubble", true],
    ["general bubble", false],
  ] as const)("styles a %s distinctly", (_name, isFeed) => {
    render(
      <OverviewBubble
        bubble={makeBubble({ isFeed })}
        dimIfZoomed={false}
        onClick={jest.fn()}
      />,
    );

    const button = screen.getByTitle("Technology");

    expect(button).toHaveClass("bubble-topic");
    expect(button).toHaveAttribute("data-feed", String(isFeed));
    expect(button.parentElement!.style.getPropertyValue("--topic-size"))
      .toBe("100%");

    expect(css).toMatch(/\.bubble-topic\s*\{[^}]*border:\s*1px solid/);

    expect(css).toMatch(
      /\.bubble-topic\[data-feed="true"\]\s*\{[^}]*border-width:\s*2px/,
    );
  });

  it("keeps photography on one line with its full accessible name", () => {
    render(
      <OverviewBubble
        bubble={makeBubble({ label: "photography" })}
        dimIfZoomed={false}
        onClick={jest.fn()}
      />,
    );

    const button = screen.getByRole("button", { name: "photography" });

    expect(button).toHaveAttribute("title", "photography");
    expect(button).toHaveTextContent("photography");

    expect(floatingCss).toMatch(
      /\.floating-topic \.bubble-topic > span\s*\{[^}]*white-space:\s*nowrap/,
    );

    expect(floatingCss).toMatch(
      /\.floating-topic \.bubble-topic > span\s*\{[^}]*word-break:\s*normal/,
    );
  });

  it("keeps the label at 11px or more and wraps it when it can't fit on one line", () => {
    const { rerender } = render(
      <OverviewBubble
        bubble={makeBubble()}
        dimIfZoomed={false}
        onClick={jest.fn()}
      />,
    );

    const button = screen.getByTitle("Technology");
    const label = button.querySelector("span")!;

    Object.defineProperty(button, "clientWidth", {
      configurable: true,
      value: 74,
    });

    Object.defineProperty(label, "scrollWidth", {
      configurable: true,
      get: () => Math.ceil(parseFloat(label.style.fontSize || "11") * 7),
    });

    rerender(
      <OverviewBubble
        bubble={makeBubble({ label: "photography" })}
        dimIfZoomed={false}
        onClick={jest.fn()}
      />,
    );

    expect(parseFloat(label.style.fontSize)).toBe(11);
    expect(label.dataset.wrap).toBe("true");
    expect(button).toHaveAccessibleName("photography");
  });

  it("shrinks a label that fits at 11px without wrapping it", () => {
    const { rerender } = render(
      <OverviewBubble
        bubble={makeBubble()}
        dimIfZoomed={false}
        onClick={jest.fn()}
      />,
    );

    const button = screen.getByTitle("Technology");
    const label = button.querySelector("span")!;

    Object.defineProperty(button, "clientWidth", {
      configurable: true,
      value: 100,
    });

    Object.defineProperty(label, "scrollWidth", {
      configurable: true,
      get: () => Math.ceil(parseFloat(label.style.fontSize || "12") * 8),
    });

    rerender(
      <OverviewBubble
        bubble={makeBubble({ label: "photography" })}
        dimIfZoomed={false}
        onClick={jest.fn()}
      />,
    );

    const size = parseFloat(label.style.fontSize);
    expect(size).toBeGreaterThanOrEqual(11);
    expect(size).toBeLessThan(12);
    expect(label.dataset.wrap).toBeUndefined();
    expect(label.scrollWidth).toBeLessThanOrEqual(88);
  });

  it("holds the simulated circle during hover and focus", () => {
    const hold = jest.fn();

    render(
      <OverviewBubble
        id={7}
        bubble={makeBubble()}
        dimIfZoomed={false}
        hold={hold}
        onClick={jest.fn()}
      />,
    );

    const button = screen.getByTitle("Technology");

    fireEvent.mouseEnter(button);
    expect(hold).toHaveBeenLastCalledWith(7, true);

    fireEvent.mouseLeave(button);
    expect(hold).toHaveBeenLastCalledWith(7, false);

    fireEvent.focus(button);
    expect(hold).toHaveBeenLastCalledWith(7, true);

    fireEvent.blur(button);
    expect(hold).toHaveBeenLastCalledWith(7, false);
  });

  it("uses hover feedback without growing beyond the collision circle", () => {
    render(
      <OverviewBubble
        bubble={makeBubble()}
        dimIfZoomed={false}
        onClick={jest.fn()}
      />,
    );

    const button = screen.getByTitle("Technology");

    fireEvent.mouseEnter(button);
    expect(button.style.transform).toBe("");

    fireEvent.mouseLeave(button);
    expect(button.style.transform).toBe("");

    expect(floatingCss).toMatch(
      /\.floating-topic \.bubble-topic:hover[^{}]*\{[^}]*scale:\s*1\s*;/,
    );

    expect(floatingCss).toMatch(
      /\.floating-topic \.bubble-topic:hover[^{}]*\{[^}]*filter:\s*brightness/,
    );

    expect(floatingCss).toMatch(
      /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*?translate:\s*none/,
    );
  });
});
