"use client";

import { useId, useLayoutEffect, useRef } from "react";
import {
  CORNERS,
  makeShape,
  planFasteners,
  type Box,
  type Shape,
} from "@/lib/softtouch/fasteners";

const obstacleSelector = [
  "button", "a", "input", "textarea", "select", ".avatar", ".emblem",
  ".icon-cap", ".groupbadge", ".well", ".land", ".holes", ".home-indicator",
  "svg", "img", ".led", ".count", ".mark", ".label", ".warning", ".note",
  ".own", ".reaction-face", "[data-fastener-obstacle]",
].join(",");

const hardwareSelector = ".depth,.fx,.fx-seat,[hidden],.sr";

function readShape(element: Element): Shape | null {
  const rect = element.getBoundingClientRect();
  const style = getComputedStyle(element);

  return makeShape(
    rect.width,
    rect.height,
    [
      style.borderTopLeftRadius || "0px",
      style.borderTopRightRadius || "0px",
      style.borderBottomRightRadius || "0px",
      style.borderBottomLeftRadius || "0px",
    ],
    style.clipPath || "none",
  );
}

function obstaclesFor(host: HTMLElement, origin: DOMRect): Box[] {
  const boxes: Box[] = [];

  function add(rect: DOMRect) {
    if (rect.width < 1 || rect.height < 1) return;
    boxes.push({
      l: rect.left - origin.left,
      t: rect.top - origin.top,
      r: rect.right - origin.left,
      b: rect.bottom - origin.top,
    });
  }

  for (const element of host.querySelectorAll(obstacleSelector)) {
    if (!element.closest(hardwareSelector)) {
      add(element.getBoundingClientRect());
    }
  }

  const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
  const range = document.createRange();

  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (
      !node.nodeValue?.trim() ||
      node.parentElement?.closest(`${hardwareSelector},svg`)
    ) continue;

    range.selectNodeContents(node);
    if (typeof range.getClientRects === "function") {
      for (const rect of range.getClientRects()) add(rect);
    }
  }

  return boxes;
}

function pixelToken(style: CSSStyleDeclaration, property: string): number {
  const value = style.getPropertyValue(property).trim();
  return /^(?:\d+(?:\.\d*)?|\.\d+)px$/.test(value)
    ? Number.parseFloat(value)
    : Number.NaN;
}

function place(host: HTMLElement, forcedColors: boolean): void {
  const pins = Array.from(host.querySelectorAll<HTMLElement>(":scope > .fx"));

  for (const pin of pins) pin.removeAttribute("data-fit");

  for (const seat of host.querySelectorAll(":scope > .fx-seat")) {
    seat.removeAttribute("data-fit");
  }

  if (
    forcedColors ||
    pins.length !== 4 ||
    !host.isConnected ||
    host.closest("[hidden]") ||
    host.parentElement?.closest("[data-fasteners]") ||
    !host.getClientRects().length
  ) return;

  const skin = host.querySelector<HTMLElement>(":scope > .depth > .skin");
  if (!skin) return;

  const shape = readShape(skin);
  if (!shape) return;

  const origin = skin.getBoundingClientRect();
  const hostRect = host.getBoundingClientRect();

  // Non-translation transforms change the CSS pixel coordinate system.
  // Suppress hardware when its geometry cannot be certified.
  if (
    host.offsetWidth &&
    Math.abs(hostRect.width - host.offsetWidth) > 1
  ) return;

  if (
    host.offsetHeight &&
    Math.abs(hostRect.height - host.offsetHeight) > 1
  ) return;

  const styles = pins.map((pin) => getComputedStyle(pin));
  const style = styles[0];
  const size = pixelToken(style, "--fx-size");
  const inset = pixelToken(style, "--fx-inset");
  const pad = pixelToken(style, "--fx-sink-pad");

  for (const computed of styles) {
    const head = computed.getPropertyValue("--fx-head").trim();
    const contact = computed.getPropertyValue("--fx-contact").trim();

    if (
      computed.display === "none" ||
      !head || head === "none" ||
      !contact || contact === "none" ||
      pixelToken(computed, "--fx-size") !== size ||
      pixelToken(computed, "--fx-inset") !== inset ||
      pixelToken(computed, "--fx-sink-pad") !== pad
    ) return;
  }

  const housing = host.matches(".housing");
  const rail = host.matches(".rail");
  const screen = host.closest(".screen");

  let outer;

  if (screen && host.matches(".bar,.rail,.tabbar,.chat-top,.chat-compose,.modes-head")) {
    const outerShape = readShape(screen);
    if (!outerShape) return;

    const rect = screen.getBoundingClientRect();
    outer = {
      shape: outerShape,
      x: origin.left - rect.left,
      y: origin.top - rect.top,
    };
  }

  const placements = planFasteners({
    shape,
    hardware: { size, inset, pad },
    housing,
    rail,
    four: host.matches(".housing,.post,.widget,.question,.shared,.rail,.modes-head"),
    obstacles: obstaclesFor(host, origin),
    outer,
  });

  const dx = origin.left - hostRect.left - host.clientLeft;
  const dy = origin.top - hostRect.top - host.clientTop;

  for (const placement of placements) {
    const pin = pins.find((item) => item.dataset.corner === placement.corner);
    if (!pin) continue;

    const x = placement.x + dx;
    const y = placement.y + dy;

    pin.style.setProperty("--fx-x", `${x}px`);
    pin.style.setProperty("--fx-y", `${y}px`);

    const sink = getComputedStyle(pin).getPropertyValue("--fx-sink").trim();
    const seat = host.querySelector<HTMLElement>(
      `:scope > .fx-seat[data-corner="${placement.corner}"]`,
    );

    if (seat && sink && sink !== "none") {
      seat.style.setProperty("--fx-sink", sink);
      seat.style.setProperty("--seat-x", `${x - pad}px`);
      seat.style.setProperty("--seat-y", `${y - pad}px`);
      seat.style.setProperty("--seat-size", `${size + 2 * pad}px`);
      seat.setAttribute("data-fit", "");
    }

    pin.setAttribute("data-fit", "");
  }
}

export function useFasteners() {
  const first = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const host = first.current?.parentElement;
    if (!host) return;

    const contrast = window.matchMedia?.("(forced-colors: active)");
    let disposed = false;

    const update = () => {
      if (!disposed) place(host, Boolean(contrast?.matches));
    };

    const resize = typeof ResizeObserver === "undefined"
      ? undefined
      : new ResizeObserver(update);

    resize?.observe(host);

    const rootObserver = new MutationObserver(update);
    rootObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-material", "data-theme", "data-mood"],
    });

    const contentObserver = new MutationObserver((records) => {
      if (records.some(({ target }) => {
        const element = target instanceof Element ? target : target.parentElement;
        return !element?.closest(".fx,.fx-seat,.depth");
      })) update();
    });

    contentObserver.observe(host, {
      childList: true,
      characterData: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "hidden", "style", "aria-expanded"],
    });

    window.addEventListener("resize", update);
    window.addEventListener("pageshow", update);
    contrast?.addEventListener?.("change", update);
    document.fonts?.addEventListener?.("loadingdone", update);
    void document.fonts?.ready.then(update);

    update();

    return () => {
      disposed = true;
      resize?.disconnect();
      rootObserver.disconnect();
      contentObserver.disconnect();
      window.removeEventListener("resize", update);
      window.removeEventListener("pageshow", update);
      contrast?.removeEventListener?.("change", update);
      document.fonts?.removeEventListener?.("loadingdone", update);
    };
  }, []);

  return first;
}

export function Fasteners() {
  const first = useFasteners();
  const id = useId();
  const seed = Array.from(id).reduce(
    (sum, character) => sum + character.charCodeAt(0),
    0,
  ) % 3;

  const offsets = { tl: 0, tr: 1, bl: 1, br: 2 };

  return (
    <>
      {CORNERS.map((corner) => (
        <span
          key={`seat-${corner}`}
          className="fx-seat"
          data-corner={corner}
          aria-hidden="true"
        />
      ))}
      {CORNERS.map((corner, index) => (
        <span
          key={corner}
          ref={index === 0 ? first : undefined}
          className={`fx fx-${corner}`}
          data-corner={corner}
          data-variant={1 + (seed + offsets[corner]) % 3}
          aria-hidden="true"
        />
      ))}
    </>
  );
}
