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
    render(<OverviewBubble bubble={makeBubble()} dimIfZoomed={false} onClick={jest.fn()} />);
    const button = screen.getByRole("button", { name: "Technology" });
    expect(button).toHaveAttribute("title", "Technology");
  });

  it("calls onClick when clicked", () => {
    const onClick = jest.fn();
    render(<OverviewBubble bubble={makeBubble()} dimIfZoomed={false} onClick={onClick} />);
    fireEvent.click(screen.getByTitle("Technology"));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["80px bubble", { x: 200, y: 150, size: 80, isFeed: false }, "93%"],
    ["90px feed-sized bubble", { x: 45, y: 45, size: 90, isFeed: true }, "100%"],
    ["odd size", { x: 100, y: 100, size: 75, isFeed: false }, "90.5%"],
  ])("centres a %s in a reserved cell with bounded drift", (_name, geometry, expectedSize) => {
    render(<OverviewBubble bubble={makeBubble(geometry)} dimIfZoomed={false} onClick={jest.fn()} />);
    const button = screen.getByTitle("Technology");
    const slot = button.parentElement!;

    expect(slot).toHaveClass("bubble-slot");
    expect(button).toHaveClass("bubble-topic");
    expect(slot.style.getPropertyValue("--topic-size")).toBe(expectedSize);
    expect(slot.style.getPropertyValue("--topic-color")).toBe("#e74c3c");

    const dx = parseFloat(slot.style.getPropertyValue("--drift-x"));
    const dy = parseFloat(slot.style.getPropertyValue("--drift-y"));
    expect(dx).toBeCloseTo(Math.sin(geometry.x / 64) * 3);
    expect(dy).toBeCloseTo(Math.sin(geometry.y / 58) * 4);
    expect(Math.abs(dx)).toBeLessThanOrEqual(3);
    expect(Math.abs(dy)).toBeLessThanOrEqual(4);

    expect(css).toMatch(/\.bubble-slot\s*\{[^}]*place-items:\s*center/);
    expect(css).toMatch(/\.bubble-topic\s*\{[^}]*width:\s*var\(--topic-size\)/);
  });

  it.each([
    ["disabled while zoomed", true],
    ["enabled in the overview", false],
  ])("is %s", (_name, dimIfZoomed) => {
    const onClick = jest.fn();
    render(<OverviewBubble bubble={makeBubble()} dimIfZoomed={dimIfZoomed} onClick={onClick} />);
    const button = screen.getByTitle("Technology");

    if (dimIfZoomed) expect(button).toBeDisabled();
    else expect(button).toBeEnabled();

    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(dimIfZoomed ? 0 : 1);
  });

  it.each([
    ["feed bubble", true, "100%"],
    ["general bubble", false, "93%"],
  ])("styles a %s distinctly", (_name, isFeed, expectedSize) => {
    render(<OverviewBubble bubble={makeBubble({ isFeed })} dimIfZoomed={false} onClick={jest.fn()} />);
    const button = screen.getByTitle("Technology");

    expect(button).toHaveClass("bubble-topic");
    expect(button).toHaveAttribute("data-feed", String(isFeed));
    expect(button.parentElement!.style.getPropertyValue("--topic-size")).toBe(expectedSize);
    expect(css).toMatch(/\.bubble-topic\s*\{[^}]*border:\s*1px solid/);
    expect(css).toMatch(/\.bubble-topic\[data-feed="true"\]\s*\{[^}]*border-width:\s*2px/);
  });

  it("uses CSS hover feedback and respects reduced motion", () => {
    render(<OverviewBubble bubble={makeBubble()} dimIfZoomed={false} onClick={jest.fn()} />);
    const button = screen.getByTitle("Technology");

    expect(button).toHaveClass("bubble-topic");
    fireEvent.mouseEnter(button);
    expect(button.style.transform).toBe("");
    fireEvent.mouseLeave(button);
    expect(button.style.transform).toBe("");

    expect(css).toMatch(
      /@media\s*\(hover:\s*hover\)\s*\{\s*\.bubble-topic:hover\s*\{[^}]*filter:\s*brightness\(1\.12\)/,
    );
    expect(css).toMatch(
      /@media\s*\(prefers-reduced-motion:\s*no-preference\)[\s\S]*?\.bubble-topic:hover\s*\{[^}]*scale:\s*1\.035/,
    );
    expect(css).toMatch(
      /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[^{}]*\.bubble-topic[^{}]*\{[^}]*translate:\s*none/,
    );
  });
});
